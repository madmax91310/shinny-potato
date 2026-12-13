import copy
import datetime as dt
import json
import unittest
from unittest.mock import patch
from collect_lifestrategy import IncompleteCompositionTable, collect_one, parse_sources, french_date
from data_automation import UTC

class LifeStrategySources(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 10, 13, tzinfo=UTC)
        self.identity = {'identifier': [{'name':'ISIN','value':'IE00BMVB5P51'}, {'name':'PortId','value':'9494'}],
                         'additionalProperty':[{'name':'Currency','value':'EUR'}],
                         'feesAndCommissionsSpecification':'0.25%', 'url':'https://www.fr.vanguard/example'}
        self.text = """Fiche d'information | 31 août 2026
Vanguard LifeStrategy® 60% Equity UCITS ETF (EUR) Accumulating IE00BMVB5P51
Encours total (million) 1 200 € | Encours classe d'actifs (million) 966 € au 31 août 2026
Le Montant des frais courants (MFC)† 0,25 %
Deutsche Börse
EUR V60A V60A.DE
Allocation aux fonds Vanguard sous-jacents
 Vanguard Example Equity UCITS ETF   60,0%
 Vanguard Example Bond UCITS ETF     40,0%
Total 100%
"""
        self.api = {'data': {'funds': [{'profile': {'portId':'9494','fundCurrency':'EUR',
            'identifiers':[{'altId':'ISIN','altIdValue':'IE00BMVB5P51'}]},
            'performanceDetails':{'items':{'quarterlyReturns':{'totalReturns':{'items':[
                {'returnPeriod':'1YR','percent':5,'effectiveDate':'2025-12-31'},
                {'returnPeriod':'1YR','percent':6,'effectiveDate':'2026-08-31'}]}}}}}]}}
    def parse(self, identity=None, text=None, api=None, allocation_date='31 août 2026', label='Action'):
        html = f'''<script id="financial-product-json-ld">{json.dumps(identity or self.identity)}</script>
<a href="https://fund-docs.vanguard.com/LifeStrategy_60_Equity_UCITS_ETF_EUR_Accumulating_9494_FR_INT_FR.pdf">Factsheet</a>
<europe-core-asset-allocations>Au {allocation_date}<table>
<tr><td>{label}</td><td>60,00 %</td></tr><tr><td>Obligation</td><td>40,00 %</td></tr>
</table></europe-core-asset-allocations>'''
        with patch('collect_lifestrategy.pdf_text', return_value=text or self.text):
            return parse_sources(html, b'%PDF-synthetic-regression', api or self.api, (60,'9494','IE00BMVB5P51'),self.now)
    def test_plural_equity_label_keeps_exact_weights(self):
        self.assertEqual(self.parse(label='Actions')['assetAllocation'], self.parse()['assetAllocation'])
        with self.assertRaisesRegex(ValueError, 'Unknown Vanguard'):
            self.parse(label='Actions et dérivés')

    def test_exact_share_not_fund_total(self):
        r=self.parse();self.assertEqual(r['aum']['amount'],966e6)
        self.assertEqual(r['aum']['asOf'],'2026-08-31');self.assertIn('arrondi',r['aum']['precisionNote'])
        self.assertEqual(r['assetAllocation']['rows'][0]['name'],'Actions')
        self.assertNotIn('sectors',r);self.assertNotIn('countries',r)
        self.assertEqual(r['fieldQualification']['countries']['status'], 'not-published')
        self.assertEqual(r['fieldQualification']['countries']['checkedAt'], '2026-10-13')
    def test_official_abbreviated_allocation_date(self):
        self.assertEqual(self.parse(allocation_date='30 sept. 2026')['assetAllocation']['asOf'], '2026-09-30')
        self.assertEqual(french_date('Au 30\u00a0SEPT.\u00a02026', self.now), '2026-09-30')
        for value in ['30 unknown 2026', '31 sept. 2026', '30 nov. 2026']:
            with self.subTest(value=value), self.assertRaises(ValueError): french_date(value, self.now)
    def test_new_country_payload_requires_whole_fund_qualification(self):
        api=copy.deepcopy(self.api)
        api['data']['funds'][0]['marketAllocation']=[{'countryName':'United States','fundMktPercent':100}]
        result=self.parse(api=api)
        self.assertEqual(result['fieldQualification']['countries']['status'],'unqualified')
        self.assertEqual(result['fieldQualification']['countries']['evidence']['marketAllocationRows'],1)
        self.assertNotIn('countries',result)
    def test_absent_share_assets_rejected(self):
        with self.assertRaises(ValueError):self.parse(text=self.text.replace("Encours classe d'actifs",'Other assets'))
    def test_wrong_isin_rejected(self):
        identity=copy.deepcopy(self.identity);identity['identifier'][0]['value']='IE00BMVB5Q68'
        with self.assertRaises(ValueError):self.parse(identity=identity)
    def test_stale_or_future_allocation_rejected(self):
        for date in ['31 mai 2026','31 octobre 2026']:
            with self.subTest(date=date),self.assertRaises(ValueError):self.parse(allocation_date=date)
    def test_missing_table_is_retryable_but_wrong_weights_are_not(self):
        empty = self.text.replace('60,0%', 'à déterminer').replace('40,0%', 'à déterminer')
        with self.assertRaisesRegex(IncompleteCompositionTable, 'underlying-fund factsheet'):
            self.parse(text=empty)
        with self.assertRaises(ValueError) as wrong:
            self.parse(text=self.text.replace('40,0%', '20,0%'))
        self.assertNotIsInstance(wrong.exception, IncompleteCompositionTable)

    def test_live_retry_uses_a_second_complete_source_tuple(self):
        valid = self.parse()
        plan = (60, '9494', 'IE00BMVB5P51')
        link = 'https://fund-docs.vanguard.com/test_9494_FR_INT_FR.pdf'
        twice = IncompleteCompositionTable('Vanguard website asset allocation: empty')
        with patch('collect_lifestrategy.download') as download, \
                patch('collect_lifestrategy.fetch_api', side_effect=[{'first': True}, self.api]), \
                patch('collect_lifestrategy.parse_sources', side_effect=[twice, valid]) as parse, \
                patch('collect_lifestrategy.fetch_query', side_effect=ValueError('exact book unavailable')), \
                patch('collect_lifestrategy.time.sleep') as sleep:
            download.side_effect = [f'<a href="{link}">first</a>'.encode(), b'doc1',
                                    f'<a href="{link}">second</a>'.encode(), b'doc2']
            r = collect_one(plan, self.now)
        self.assertEqual(download.call_count, 4)
        self.assertEqual(parse.call_args_list[1].args[:3], (f'<a href="{link}">second</a>', b'doc2', self.api))
        self.assertEqual([a['status'] for a in r['compositionAttempts']], ['failed', 'validated'])
        self.assertEqual(r['holdings']['asOf'], '2026-08-31')
        sleep.assert_called_once_with(2)

    def test_regressed_share_does_not_block_recording_other_shares(self):
        import copy
        import pathlib
        import sys
        import tempfile
        import collect_lifestrategy as collector

        first, second = collector.CONFIG[:2]
        def record(isin, stamp):
            return {
                'isin': isin, 'checkedAt': stamp, 'fieldQualification': {},
                **{field: {'asOf': stamp} for field in ('aum', 'holdings', 'assetAllocation')},
            }

        prior = {config[2]: record(config[2], '2026-10-31') for config in (first, second)}
        candidates = copy.deepcopy(prior)
        candidates[first[2]]['holdings']['asOf'] = '2026-09-30'
        candidates[second[2]]['checkedAt'] = '2026-11-25'
        with tempfile.TemporaryDirectory() as dirname:
            root = pathlib.Path(dirname)
            path = root / 'src/data/lifestrategy.json'
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps(prior))
            report_path = root / 'report.json'
            with patch.object(collector, 'ROOT', root), patch.object(collector, 'CONFIG', [first, second]), \
                    patch.object(collector, 'collect_one', side_effect=lambda config, *_: candidates[config[2]]), \
                    patch.object(sys, 'argv', ['collector', '--apply', '--output', str(report_path)]):
                with self.assertRaises(SystemExit) as error:
                    collector.main()
            self.assertEqual(error.exception.code, 1)
            outcome = json.loads(report_path.read_text())
            stored = json.loads(path.read_text())
        self.assertEqual(outcome['records'], [candidates[second[2]]])
        self.assertEqual(outcome['failed'], [{
            'isin': first[2], 'field': 'holdings',
            'error': 'LifeStrategy observation date regressed: 2026-09-30 precedes 2026-10-31',
        }])
        self.assertEqual(stored[first[2]], prior[first[2]])
        self.assertEqual(stored[second[2]], candidates[second[2]])

    def test_truncated_underlying_holdings_rejected(self):
        with self.assertRaises(ValueError):self.parse(text=self.text.replace('40,0%','20,0%'))
    def test_pdf_page_fee_disagreement_rejected(self):
        with self.assertRaises(ValueError):self.parse(text=self.text.replace('0,25 %','0,35 %'))
    def test_listing_currency_not_inferred_from_fund(self):
        with self.assertRaises(ValueError):self.parse(text=self.text.replace('EUR V60A V60A.DE','USD V60A V60A.DE'))
    def test_api_other_share_rejected(self):
        api=copy.deepcopy(self.api);api['data']['funds'][0]['profile']['fundCurrency']='USD'
        with self.assertRaises(ValueError):self.parse(api=api)

if __name__=='__main__':unittest.main()

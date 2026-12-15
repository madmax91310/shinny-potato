"""Real issuer tables: fund/index scope, bond identities and widget renewal."""
import copy
import datetime as dt
import json
import pathlib
import unittest
from unittest.mock import patch
from data_automation import UTC
from collect_bnp_etf import parse as bnp
from collect_etf_holdings import parse_holdings
from collect_vaneck_allocations import discover, parse as sectors
from collect_vaneck_etf import parse_document, complement

ROOT = pathlib.Path(__file__).resolve().parents[1]
FIX = ROOT / 'scripts/fixtures/official-documents'
NOW = dt.datetime(2026, 10, 7, tzinfo=UTC)
CONFIG = json.loads((ROOT/'scripts/additional-etf-sources.json').read_text())['instruments']


class FieldCompletion(unittest.TestCase):
    def test_country_footer_collision(self):
        from collect_vaneck_etf import aligned_country
        from types import SimpleNamespace
        for value in ('0,17', '3,19'):
            xml = f"""<doc><page>
              <word xMin="89" yMin="691" yMax="701">pays</word>
              <word xMin="11" yMin="812.36" yMax="818.90">Pour</word>
              <word xMin="11" yMin="811.51" yMax="819.14">Singapour</word>
              <word xMin="164" yMin="811.51" yMax="819.14">{value}%</word>
            </page></doc>"""
            with patch('subprocess.run', return_value=SimpleNamespace(stdout=xml.encode())):
                self.assertEqual(aligned_country(b'pdf', value.replace(',', '.')), 'Singapour')
                with self.assertRaises(ValueError):
                    aligned_country(b'pdf', '6.00')

    def test_vaneck_disconnected_transport_tries_only_sanctioned_same_document(self):
        import http.client
        from collect_vaneck_etf import download_document
        primary='https://www.vaneck.com/ucits/library/fact-sheets/smh-fact-sheet.pdf'
        fallback='https://www.vaneck.com/uk/en/library/fact-sheets/smh-fact-sheet.pdf'
        share={'sourceUrl':primary,'fallbackUrls':[fallback]}
        attempted=[]
        def fetch(url):
            attempted.append(url)
            if url==primary:raise http.client.RemoteDisconnected('closed')
            return b'%PDF-qualified'
        self.assertEqual(download_document(share,fetch),(b'%PDF-qualified',fallback))
        self.assertEqual(attempted,[primary,fallback])
        with self.assertRaisesRegex(ValueError,'wrong identity'):
            download_document(share,lambda url: (_ for _ in ()).throw(ValueError('wrong identity')))
        with self.assertRaises(ValueError):
            download_document({**share,'fallbackUrls':['https://other.test/smh-fact-sheet.pdf']},fetch)

    def test_vaneck_explicit_french_document_preserves_identity_and_fallback_guards(self):
        from collect_vaneck_etf import download_document
        primary='https://www.vaneck.com/fr/fr/library/fact-sheets/dfns-fact-sheet.pdf'
        fallback='https://www.vaneck.com/uk/en/library/fact-sheets/dfns-fact-sheet.pdf'
        attempted=[]
        def fetch(url):
            attempted.append(url)
            return b'%PDF-exact-share'
        self.assertEqual(download_document({'sourceUrl':primary,'fallbackUrls':[fallback]},fetch),(b'%PDF-exact-share',primary))
        self.assertEqual(attempted,[primary])
        for wrong in [primary.replace('/fr/fr/','/fr/de/'),primary+'?redirect=other',primary.replace('www.vaneck.com','elsewhere.test')]:
            with self.assertRaises(ValueError):download_document({'sourceUrl':wrong},fetch)
        with self.assertRaisesRegex(ValueError,'identity'):
            download_document({'sourceUrl':primary,'fallbackUrls':[fallback]},lambda url: (_ for _ in ()).throw(ValueError('wrong identity')))

    def test_vaneck_french_amounts_and_page_break_keep_the_same_weights(self):
        from unittest.mock import patch
        from collect_vaneck_etf import parse_document
        share = next(item for item in CONFIG if item['isin'] == 'IE000YYE6WK5')
        now = dt.datetime(2026, 11, 23, tzinfo=UTC)
        top = 'Les 10 principales participations\n' + ''.join(f'{name}    6,00%\n' for name in
            ('ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON', 'ZETA', 'ETA', 'THETA', 'IOTA', 'KAPPA'))
        pages = {
            None: 'Communication publicitaire\nDétails du fonds    31 octobre 2026\nDevise de base    USD\n'
                  'Actif net    USD 6736,3M\nFrais courants réels    0,55%\nDomicile    Irlande\n'
                  'Structure du produit    Physique (réplication\n    complète)\n'
                  'Traitement des revenus    Réinvestissement\nIE000YYE6WK5\n' + top,
            (0,185): 'Répartition par pays\nÉtats-Unis    47,97%\nFrance    45,70%\n'
                     'Pour tout terme technique inconnu\n\fAutre/Espèces    6,33%\n',
            (190,410): top,
        }
        with patch('collect_vaneck_etf.pdf_text', side_effect=lambda body, crop=None:pages[crop]):
            result = parse_document(b'%PDF-fixture', share, now)
            self.assertEqual(result['aum']['asOf'], '2026-10-31')
            self.assertAlmostEqual(result['aum']['amount'], 6_736_300_000)
            self.assertEqual(result['characteristics']['distribution'], 'Accumulating')
            self.assertEqual(result['characteristics']['replicationMethod'], 'Physical (Full replication)')
            self.assertEqual(result['countries']['rows'], [
                {'name':'United States','weightPct':47.97}, {'name':'France','weightPct':45.70},
                {'name':'Other/Cash','weightPct':6.33}])
            self.assertEqual(len(result['holdings']['rows']), 10)
            self.assertNotIn('complete', result['holdings'])
            original = pages[(0,185)]
            for value in ('3,19', '0,17'):
                pages[(0,185)] = original.replace('France    45,70%', 'France    42,51%\nPour    ' + value + '%')
                with patch('collect_vaneck_etf.aligned_country', return_value='Singapour'):
                    if value == '3,19':
                        result = parse_document(b'%PDF-fixture', share, now)
                        self.assertEqual(result['countries']['rows'][2], {'name':'Singapore','weightPct':3.19})
                with patch('collect_vaneck_etf.aligned_country', side_effect=ValueError('Ambiguous VanEck country row')), self.assertRaisesRegex(ValueError, 'VanEck country'):
                    parse_document(b'%PDF-fixture', share, now)
            pages[(0,185)] = original.replace('France', 'Singapour')
            self.assertEqual(parse_document(b'%PDF-fixture', share, now)['countries']['rows'][1]['name'], 'Singapore')
            pages[(0,185)] = original.replace('Autre/Espèces    6,33%', '')
            with self.assertRaisesRegex(ValueError, 'Truncated official composition'):
                parse_document(b'%PDF-fixture', share, now)
        other = {**share, 'isin':'IE00BQQP9F84'}
        with patch('collect_vaneck_etf.pdf_text', return_value=pages[None]), self.assertRaisesRegex(ValueError, 'identity'):
            parse_document(b'%PDF-fixture', other, now)

    def test_older_vaneck_document_never_redates_newer_financial_values(self):
        from apply_etf_collection import merge_collection
        isin='IE000YYE6WK5'
        url='https://www.vaneck.com/fr/fr/library/fact-sheets/dfns-fact-sheet.pdf'
        old={'currency':'USD','productId':isin,'sourceUrl':url,
             'aum':{'amount':1000000000,'currency':'USD','scope':'fund','asOf':'2026-10-30','checkedAt':'2026-10-31'},
             'countries':{'asOf':'2026-10-30','checkedAt':'2026-10-31','basis':'fund','rows':[{'name':'United States','weightPct':100}]}}
        incoming={'isin':isin,'currency':'USD','productId':isin,'sourceUrl':url,'terPct':0.55,'index':'Exact defence index','distribution':'Capitalisant',
                  'aum':{'amount':999900000,'currency':'USD','scope':'fund','asOf':'2026-09-30'},
                  'countries':{'asOf':'2026-09-30','basis':'fund','rows':[{'name':'United States','weightPct':90},{'name':'France','weightPct':10}]}}
        merged=merge_collection({'checkedAt':'2026-11-02','shares':[incoming]},{isin:old},{})[isin]
        self.assertEqual(merged['aum'],old['aum'])
        self.assertEqual(merged['countries'],old['countries'])

    def test_vaneck_characteristic_proofs_do_not_certify_configured_references(self):
        from apply_etf_collection import merge_collection
        isin='IE000YYE6WK5'
        url='https://www.vaneck.com/fr/en/library/fact-sheets/dfns-fact-sheet.pdf'
        old={'currency':'USD','productId':isin,'sourceUrl':url,
             'characteristics':{'terPct':0.55,'index':'Previously qualified index','distribution':'Accumulating','checkedAt':'2026-10-01'}}
        incoming={'isin':isin,'currency':'USD','productId':isin,'sourceUrl':url,'index':'Unobserved configured index',
                  'characteristics':{'terPct':0.55,'distribution':'Accumulating','domicile':'Ireland','replicationMethod':'Physical (Full replication)',
                                     'asOf':'2026-09-30','sourceUrl':url,'sha256':'a'*64}}
        merged=merge_collection({'checkedAt':'2026-11-02','shares':[incoming]},{isin:old},{})[isin]
        self.assertEqual(merged['characteristics']['index'],'Previously qualified index')
        self.assertEqual(merged['characteristicChecks']['index']['checkedAt'],'2026-10-01')
        for field in ['terPct','distribution','domicile','replicationMethod']:
            self.assertEqual(merged['characteristicChecks'][field]['checkedAt'],'2026-11-02')
            self.assertEqual(merged['characteristicChecks'][field]['asOf'],'2026-09-30')

    def test_poll_date_does_not_block_missing_fields_from_a_dated_document(self):
        from apply_etf_collection import merge_collection
        isin='IE000YYE6WK5';url='https://www.vaneck.com/fr/en/library/fact-sheets/dfns-fact-sheet.pdf'
        old={'currency':'USD','productId':isin,'sourceUrl':url,'characteristics':{'terPct':0.55,'index':'Reference index','distribution':None,'checkedAt':'2026-11-01'}}
        incoming={'isin':isin,'currency':'USD','productId':isin,'sourceUrl':url,'characteristics':{'terPct':0.55,'distribution':'Accumulating','domicile':'Ireland','replicationMethod':'Physical (Full replication)','asOf':'2026-09-30','sourceUrl':url,'sha256':'a'*64}}
        merged=merge_collection({'checkedAt':'2026-11-02','shares':[incoming]},{isin:old},{})[isin]
        for field in ['distribution','domicile','replicationMethod']:
            self.assertEqual(merged['characteristics'][field],incoming['characteristics'][field])
            self.assertEqual(merged['characteristicChecks'][field]['asOf'],'2026-09-30')
        self.assertEqual(merged['characteristicChecks']['index']['checkedAt'],'2026-11-01')

    def test_unchanged_document_never_regresses_a_known_characteristic_date(self):
        from apply_etf_collection import merge_collection
        isin='IE000YYE6WK5';url='https://www.vaneck.com/fr/en/library/fact-sheets/dfns-fact-sheet.pdf'
        old={'currency':'USD','productId':isin,'sourceUrl':url,'characteristics':{'terPct':0.55,'index':'Reference index','distribution':'Accumulating','checkedAt':'2026-10-31','asOf':'2026-10-30'}}
        incoming={'isin':isin,'currency':'USD','productId':isin,'sourceUrl':url,'characteristics':{'terPct':0.55,'distribution':'Accumulating','asOf':'2026-09-30','sourceUrl':url,'sha256':'a'*64}}
        merged=merge_collection({'checkedAt':'2026-11-02','shares':[incoming]},{isin:old},{})[isin]
        self.assertEqual(merged['characteristics'],old['characteristics'])
        self.assertEqual(merged['characteristicChecks']['terPct']['asOf'],'2026-10-30')
        self.assertEqual(merged['characteristicChecks']['terPct']['sourceAsOf'],'2026-09-30')

    def test_existing_equity_listing_rows_may_share_an_isin(self):
        columns={'asOfDate':20261006,'issueName':['APPLE NASDAQ','APPLE XETRA','USD CASH'],
            'holdingPercent':[60,39.9,0.1],'isin':['US0378331005','US0378331005',''],
            'countryOfRisk':['United States','United States','-'],'assetClass':['Equity','Equity','Cash']}
        body={'productId':1,'currencyCode':'USD','componentsByNameMap':{'holdings':{
            'containersByNameMap':{'all':{'dataPointsByNameMap':{k:{'value':v}for k,v in columns.items()}}}}}}
        holdings,_=parse_holdings(body,{'productId':1,'currency':'USD'},NOW)
        self.assertEqual(len(holdings['rows']),2)
        self.assertEqual(holdings['rows'][0]['weightPct'],60)

    def test_bnp_portfolio_and_benchmark_remain_distinct(self):
        for isin, filename, basis, first in [
            ('FR0011550185','bnp-easy-sp500','index',8.09),
            ('FR0011550193','bnp-easy-stoxx','index',4.18),
            ('IE000QDFFK00','bnp-easy-ii-nasdaq','fund',8.52)]:
            share=next(s for s in CONFIG if s['isin']==isin)
            result=bnp((FIX/(filename+'.txt')).read_text(),share,NOW,'2026-08-31')
            self.assertEqual(result['holdings']['basis'],basis)
            self.assertEqual(result['sectors']['basis'],basis)
            self.assertEqual(result['holdings']['rows'][0]['weightPct'],first)
            self.assertEqual('countries' in result,isin=='FR0011550193')

    def test_bnp_pdf_requires_the_observation_date_resolved_from_catalogue(self):
        now = NOW.replace(month=11, day=22)
        for isin, filename in [
            ('FR0011550185', 'bnp-easy-sp500'),
            ('FR0011550193', 'bnp-easy-stoxx'),
            ('IE000QDFFK00', 'bnp-easy-ii-nasdaq'),
        ]:
            with self.subTest(isin=isin):
                share = next(s for s in CONFIG if s['isin'] == isin)
                text = (FIX / (filename + '-october-2026.txt')).read_text()
                result = bnp(text, share, now, '2026-10-30')
                self.assertEqual(result['holdings']['asOf'], '2026-10-30')
                with self.assertRaisesRegex(ValueError, 'observation date'):
                    bnp(text, share, now, '2026-10-31')

    def test_bad_bnp_exposures_preserve_independent_fields_and_signal_failure(self):
        share=next(s for s in CONFIG if s['isin']=='IE000QDFFK00')
        text=(FIX/'bnp-easy-ii-nasdaq.txt').read_text().replace('58.52','18.52')
        result=bnp(text,share,NOW,'2026-08-31')
        self.assertIn('performance',result);self.assertIn('aum',result)
        self.assertNotIn('sectors',result);self.assertTrue(result['collectionErrors'])

    def test_bond_positions_are_individual_issues_and_weights_not_normalised(self):
        body=json.loads((FIX/'blackrock-em-bond-holdings.json').read_text())
        share={'productId':251824,'currency':'USD','holdingsAssetClass':'Fixed Income'}
        holdings,countries=parse_holdings(body,share,NOW)
        self.assertEqual(len(holdings['rows']),10)
        argentina=[r for r in holdings['rows'] if 'ARGENTINA' in r['name']]
        self.assertGreater(len(argentina),1)
        self.assertEqual(len({r['name'] for r in argentina}),len(argentina))
        self.assertEqual(holdings['rows'][0]['weightPct'],1.15515)
        self.assertAlmostEqual(sum(r['weightPct'] for r in countries['rows']),100,places=3)

    def test_unidentified_bond_pool_requires_coupon_and_maturity(self):
        body=json.loads((FIX/'blackrock-em-bond-holdings.json').read_text())
        points=body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
        n=len(points['isin']['value']);points['isin']['value'][0]=None
        points['couponRate']={'value':[2.0]*n};points['maturityDate']={'value':[20510701]*n}
        share={'productId':251824,'currency':'USD','holdingsAssetClass':'Fixed Income'}
        h,_=parse_holdings(body,share,NOW)
        self.assertNotIn('isin',h['rows'][0]);self.assertEqual(h['rows'][0]['maturityDate'],'2051-07-01')
        points['maturityDate']['value'][0]=None
        with self.assertRaises(ValueError):parse_holdings(body,share,NOW)

    def test_vaneck_widget_identity_dates_complete_weights_and_index_exclusion(self):
        share=next(s for s in CONFIG if s.get('ticker') == 'TDIV')
        body=json.loads((FIX/'vaneck-tdiv-sectors.json').read_text())
        r=sectors(json.dumps(body).encode(),share,'official-api',NOW)
        self.assertEqual(r['basis'],'fund');self.assertEqual(r['asOf'],'2026-09-30')
        for defect in ['ticker','date','weight']:
            bad=copy.deepcopy(body)
            if defect=='ticker':bad['data']['Ticker']='OTHER'
            if defect=='date':bad['data']['Holdings'][0]['AsOfDate']='09/29/26'
            if defect=='weight':bad['data']['Holdings'].pop(0)
            with self.subTest(defect=defect),self.assertRaises(ValueError):
                sectors(json.dumps(bad).encode(),share,'official-api',NOW)
        body['data']['Title']='Index Sector Weightings (%)'
        self.assertIsNone(sectors(json.dumps(body).encode(),share,'official-api',NOW))

    def test_discovery_renews_widget_ids_and_excludes_index_section(self):
        share=next(s for s in CONFIG if s.get('ticker') == 'TDIV')
        def page(block):return f'''<span data-value="NL0011683594"></span>
            <ve-fundticker>TDIV</ve-fundticker><ve-country>uk</ve-country><ve-language>en</ve-language>
            <section id="portfolio"><ve-holdingsweightingschartblock data-blockid="{block}" data-pageid="123"></ve-holdingsweightingschartblock></section>
            <section id="index"><ve-holdingsweightingschartblock data-blockid="999" data-pageid="123"></ve-holdingsweightingschartblock></section>'''.encode()
        self.assertIn('blockid=456',discover(page(456),share)[0])
        self.assertIn('blockid=789',discover(page(789),share)[0])
        self.assertEqual(len(discover(page(456),share)),1)
        with self.assertRaises(ValueError):discover(page(456).replace(b'NL0011683594',b'NL0009690239'),share)

    def test_vaneck_calendar_integer_returns_and_dutch_tax_convention(self):
        for code,isin,year,value in [('tdiv','NL0011683594','2024',16.0),('tret','NL0009690239','2023',9.0)]:
            share=next(s for s in CONFIG if s['isin']==isin)
            def text(body,crop=None):
                if crop and crop[0]!=0:return ''  # Right crop omits the heading; use the qualified full table.
                suffix='facts' if crop is None else 'country'
                return (FIX/f'vaneck-{code}-{suffix}.txt').read_text()
            with patch('collect_vaneck_etf.pdf_text',side_effect=text):result=parse_document(b'fixture',share,NOW)
            self.assertEqual(result['performance']['years'][year],value)
            self.assertIn('gross of Dutch withholding tax',result['performance']['method'])
            if code=='tdiv':self.assertNotIn('2016',result['performance']['years'])

    def test_vaneck_accepts_first_single_completed_calendar(self):
        share=next(s for s in CONFIG if s['isin']=='IE0007Y8Y157')
        now=NOW.replace(year=2027)
        text='30 September 2027\n'+share['isin']+'\nBase Currency USD\nNet Assets USD 10M\nTotal Expense Ratio 0.55%\nInception Date 21 May 2025\nTop 10 Holdings\n'
        text+=''.join(f'Company {chr(65+i)}  5.00%\n' for i in range(10))
        text+='SUBTOTAL\nPast Performance as of 31 December 2026\nFund Data  2026\nVanEck Quantum Computing UCITS ETF  12\nPast performance does not'
        with patch('collect_vaneck_etf.pdf_text',return_value=text):
            r=parse_document(b'test-first-calendar',share,now)
        self.assertEqual(r['performance']['years'],{'2026':12})
        for bad in (text.replace('Fund Data  2026','Fund Data  2027'),text.replace('ETF  12','ETF  NaN')):
            with patch('collect_vaneck_etf.pdf_text',return_value=bad),self.assertRaises(ValueError):
                parse_document(b'test-invalid-calendar',share,now)

    def test_failed_vaneck_complement_does_not_discard_pdf_fields(self):
        share=next(s for s in CONFIG if s.get('ticker') == 'TDIV')
        def fail(url):raise TimeoutError('unavailable')
        result=complement({'aum':{'amount':42},'unavailable':[]},share,NOW,fail)
        self.assertEqual(result['aum']['amount'],42);self.assertTrue(result['collectionErrors'])


if __name__=='__main__':unittest.main()

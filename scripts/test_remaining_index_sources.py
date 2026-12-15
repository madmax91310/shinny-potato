"""Exact index rows, return conventions, completed years and preserved good data."""
import copy
import hashlib
import datetime as dt
import json
from pathlib import Path
import unittest
from issuer_documents import pdf_text, document_date
from collect_remaining_indices import nikkei_sectors,nikkei_composition,nikkei_returns,stoxx_returns,benchmark_page_returns,metal_benchmark_returns,collect_one,invesco_us_index_returns
from collect_index_documents import msci_composition
from derive_index_returns import derive
from refresh_index_sources import merge_records
from data_automation import UTC
F=Path(__file__).parent/'fixtures/official-documents/remaining-indices'
CONFIG=json.loads((Path(__file__).parent/'index-automation.json').read_text())['indices']
NOW=dt.datetime(2026,10,6,tzinfo=UTC)
def cfg(id):return next(c for c in CONFIG if c['id']==id)
class RemainingIndexSources(unittest.TestCase):
    def test_document_clock_boundary_and_diagnostics(self):
        control = dt.datetime(2026, 12, 15, tzinfo=UTC)
        self.assertEqual(document_date('2026-10-01', control), '2026-10-01')
        with self.assertRaisesRegex(ValueError, 'stale: asOf=2026-09-30.*age=76 days, limit=75 days'):
            document_date('2026-09-30', control)
        with self.assertRaisesRegex(ValueError, 'future: asOf=2026-12-16'):
            document_date('2026-12-16', control)
        with self.assertRaisesRegex(ValueError, 'Missing official document date'):
            document_date('', control)

    def test_msci_non_pdf_keeps_both_diagnostics_and_last_good_record(self):
        from refresh_index_sources import collect_one as refresh
        body = b' <!DOCTYPE html><html>untrusted text</html>'
        result = refresh(cfg('em-standard'), NOW, lambda url: body)
        self.assertEqual({e['field'] for e in result['errors']}, {'composition', 'returns'})
        for error in result['errors']:
            self.assertIn('HTML', error['reason'])
            self.assertIn(hashlib.sha256(body).hexdigest(), error['reason'])
            self.assertNotIn('untrusted', error['reason'])
        old = {'em-standard': {'facts': {'asOf': '2026-09-30'}, 'returns': {'asOf': '2026-09-30'}}}
        self.assertEqual(merge_records(copy.deepcopy(old), [result])['em-standard'], old['em-standard'])

    def test_invesco_underlying_index_is_not_fund_or_cap_weighted_benchmark(self):
        text=(F/'invesco-rsp-index.txt').read_text();c=cfg('sp500-equal-weight')
        stamp,values=invesco_us_index_returns(text,c,NOW)
        self.assertEqual(stamp,'2026-06-30')
        self.assertEqual(dict(values)[2025],11.43)
        self.assertEqual(dict(values)[2020],12.83)
        self.assertEqual(dict(values)[2022],-11.45)
        self.assertNotIn(2026,dict(values))
        for a,b in [('SPXEWTR','SPXEW'),('46137V357','46137V358'),
                    ('Underlying index                11.43','ETF - NAV                       11.43'),
                    ('2025         2024','2026         2024'),
                    ('June 30, 2026','March 31, 2026'),('S&P 500 Index (USD)','S&P 500 Index (EUR)')]:
            with self.subTest(change=a),self.assertRaises(ValueError):
                invesco_us_index_returns(text.replace(a,b),c,NOW)
        for field,value in [('returnCurrency','EUR'),('returnVariant','NET')]:
            with self.assertRaises(ValueError):invesco_us_index_returns(text,{**c,field:value},NOW)

    def test_nikkei_exact_tables(self):
        c=cfg('nikkei225');t=(F/'nikkei.txt').read_text();p=(F/'nikkeiprice.txt').read_text()
        stamp,values=nikkei_returns(t,c,NOW)
        self.assertEqual(stamp,'2026-09-30');self.assertEqual(dict(values)[2025],28.65)
        self.assertNotIn(2026,dict(values));self.assertEqual(nikkei_composition(p,c,NOW)['constituents'],225)
        for a,b in [('Total Return Index','Price Return Index'),('2025','2026'),('FS-TR0-20260930','FS-TR0-20260130')]:
            with self.assertRaises(ValueError):nikkei_returns(t.replace(a,b),c,NOW)
        with self.assertRaises(ValueError):nikkei_returns(t,{**c,'returnCurrency':'USD'},NOW)
    def test_msci_historical_title_footer_does_not_create_a_country(self):
        t=(F/'msciselection.txt').read_text();c=cfg('msci-em-latin-america-selection')
        r=msci_composition(t,c,NOW);self.assertEqual(r['constituents'],41)
        self.assertEqual(len(r['countries']),5);self.assertAlmostEqual(sum(v for _,v in r['countries']),100,delta=.1)
        with self.assertRaises(ValueError):msci_composition(t,{**c,'documentName':'MSCI Latin America'},NOW)
    def test_ssga_and_topix_use_only_index_row(self):
        for id,file,value in [('sp-global-dividend-aristocrats','ssgaglobal.html',16.97),('sp-euro-dividend-aristocrats','ssgaeuro.html',19.47),('topix','topix.html',25.46)]:
            c=cfg(id);body=(F/file).read_bytes();stamp,values=benchmark_page_returns(body,c,NOW)
            self.assertEqual(dict(values)[2025],value)
            self.assertNotIn(2026,dict(values))
            for config in [{**c,'isin':'IE00OTHER001'},{**c,'returnCurrency':'EUR' if c['returnCurrency']!='EUR' else 'USD'},{**c,'returnVariant':'PRICE'}]:
                with self.assertRaises(ValueError):benchmark_page_returns(body,config,NOW)
        c=cfg('sp-global-dividend-aristocrats')
        with self.assertRaises(ValueError):benchmark_page_returns((F/'ssgaglobal.html').read_bytes(),{**c,'firstYear':2020},NOW)
    def stoxx_body(self):
        rows=[]
        for y in range(2019,2026):rows.append([int(dt.datetime(y,12,31,tzinfo=UTC).timestamp()*1000),100*1.1**(y-2019)])
        rows.append([int(dt.datetime(2026,10,5,tzinfo=UTC).timestamp()*1000),200])
        c=cfg('stoxx600')
        return ("window.index_isin = '"+c['isin']+"';<span id=\"overview-symbol\">"+c['symbol']+"</span>EUR (Net Return) window.chart_data = "+json.dumps(rows)+";").encode()
    def test_stoxx_net_identity_boundaries_and_freshness(self):
        body=self.stoxx_body();c=cfg('stoxx600');stamp,values=stoxx_returns(body,c,NOW)
        self.assertEqual(stamp,'2026-10-05');self.assertEqual(len(values),6);self.assertTrue(all(v==10 for _,v in values))
        # Dropdowns may mention other variants; the exact symbol/ISIN must still match.
        with self.assertRaises(ValueError):stoxx_returns(body+b'EUR (Price Return)',{**c,'returnVariant':'PRICE'},NOW)
        with self.assertRaises(ValueError):stoxx_returns(body.replace(b'EUR (Net Return)',b'EUR (Price Return)'),c,NOW)
        for field, value in [('returnVariant', 'PRICE'), ('returnVariant', 'GROSS'), ('returnCurrency', 'USD'), ('symbol', 'SXXP')]:
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):stoxx_returns(body,{**c,field:value},NOW)
        with self.assertRaises(ValueError):stoxx_returns(body,c,NOW+dt.timedelta(days=15))
        with self.assertRaises(ValueError):stoxx_returns(body,{**c,'isin':'WRONG'},NOW)
        # Removing a December boundary cannot silently produce a partial history.
        text=body.decode();array=json.loads(text.split('window.chart_data = ')[1][:-1]);del array[3]
        with self.assertRaises(ValueError):stoxx_returns((text.split('window.chart_data = ')[0]+'window.chart_data = '+json.dumps(array)+';').encode(),c,NOW)
    def test_eurostoxx_net_official_year_ends_and_future_refresh(self):
        fixture=json.loads((F.parent/'index-extensions/eurostoxx50-net.json').read_text())
        c=cfg('eurostoxx50');now=dt.datetime(2026,10,11,tzinfo=UTC)
        self.assertEqual((c['symbol'],c['isin'],c['returnVariant']),('SX5T','EU0009658152','NET'))
        rows=fixture['dailyYearEnds']+[fixture['latest']]
        prefix="window.index_isin = 'EU0009658152';<span id=\"overview-symbol\">SX5T</span>EUR (Net Return) window.chart_data = "
        body=(prefix+json.dumps(rows)+';').encode()
        stamp,values=stoxx_returns(body,c,now)
        self.assertEqual(values,fixture['returns']['values'])
        self.assertEqual(dict(values)[2025],21.2)
        for field,value in [('symbol','SX5E'),('isin','EU0009658145'),('returnVariant','PRICE'),('returnCurrency','USD')]:
            with self.subTest(field=field),self.assertRaises(ValueError):stoxx_returns(body,{**c,field:value},now)
        previous={'eurostoxx50':{'returns':fixture['returns']}}
        incoming={**fixture['returns'],'asOf':'2026-10-12'}
        merged=merge_records(previous,[{'id':'eurostoxx50','returns':incoming}])
        self.assertEqual(merged['eurostoxx50']['returns']['asOf'],'2026-10-12')
        with self.assertRaises(ValueError):merge_records(previous,[{'id':'eurostoxx50','returns':{**incoming,'variant':'PRICE'}}])
    def test_metals_use_benchmark_not_etc_returns(self):
        for metal,value in [('gold',65),('silver',149.06)]:
            c=cfg(metal+'-physical');t=(F/(metal+'.txt')).read_text()
            stamp,values=metal_benchmark_returns(t,c,NOW)
            self.assertEqual(stamp,'2026-08-31');self.assertEqual(dict(values)[2025],value)
            self.assertEqual(len(values),6)
            for a,b in [(c['isin'],'WRONG'),('Share Class Currency : USD','Share Class Currency : EUR'),('31-Aug-2026','31-Jan-2026'),('Benchmark (USD)','Benchmark (EUR)'),('2025','2026')]:
                with self.assertRaises(ValueError):metal_benchmark_returns(t.replace(a,b),c,NOW)
    def monthly(self):
        c=cfg('sp500-pea')
        return {'symbol':c['symbol'],'currency':'USD','field':'close','checkedAt':'2026-10-05','periodEnd':'2026-09',
                'points':[[f'{y}-12',100*1.1**(y-2019)] for y in range(2019,2026)]+[['2026-09',200]],
                'sourceUrls':['https://query2.finance.yahoo.com/v8/finance/chart/%5ESP500TR?a=1','https://query2.finance.yahoo.com/v8/finance/chart/%5ESP500TR?a=2']}
    def test_monthly_derivation_never_uses_proxy_or_unfinished_year(self):
        c=cfg('sp500-pea');r=self.monthly();v=derive(c,r,NOW,'hash')['returns']['values']
        self.assertEqual(len(v),6);self.assertTrue(all(value==10 for _,value in v))
        for key,value in [('symbol','SPY'),('currency','EUR'),('field','adjclose'),('checkedAt','2026-01-01'),('periodEnd','2026-10')]:
            with self.assertRaises(ValueError):derive(c,{**r,key:value},NOW,'hash')
        for points in [r['points'][1:],r['points']+[r['points'][-1]],[[k,0 if k=='2020-12' else v] for k,v in r['points']]]:
            with self.assertRaises(ValueError):derive(c,{**r,'points':points},NOW,'hash')
    def test_failed_source_preserves_previous_snapshot(self):
        previous={'nikkei225':{'returns':{'asOf':'2026-08-31','values':[[2025,28.65]],'currency':'JPY','variant':'TOTAL'}}}
        def fail(url):raise ValueError('Transport unavailable')
        observation=collect_one(cfg('nikkei225'),NOW,fetch=fail)
        self.assertEqual(len(observation['errors']),2)
        self.assertEqual(merge_records(previous,[observation]),previous)

NIKKEI_NOW = dt.datetime(2026, 11, 2, tzinfo=UTC)
NIKKEI_CONFIG = cfg('nikkei225')
NIKKEI_TEXT = (F / 'nikkeiprice-20261030.txt').read_text()
NIKKEI_PROOF = json.loads((F / 'nikkeiprice-20261030-proof.json').read_text())

def nikkei_sector_block(text=NIKKEI_TEXT):
    return text.split('Sector Weight', 1)[1].split('Vendor Code', 1)[0]

class NikkeiSectorColumns(unittest.TestCase):
    def test_actual_pdf_and_text_produce_the_same_seven_exact_weights(self):
        raw = (F / 'nikkeiprice-20261030.pdf').read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), NIKKEI_PROOF['sha256'])
        parsed = nikkei_composition(NIKKEI_TEXT, NIKKEI_CONFIG, NIKKEI_NOW)
        self.assertEqual(nikkei_composition(pdf_text(raw), NIKKEI_CONFIG, NIKKEI_NOW), parsed)
        self.assertEqual(parsed['asOf'], '2026-10-30')
        self.assertEqual(parsed['constituents'], 225)
        self.assertEqual(parsed['sectors'], NIKKEI_PROOF['sectors'])
        self.assertAlmostEqual(sum(weight for _, weight in parsed['sectors']), 100.02)
        self.assertEqual(parsed['sectorMethod'], 'Nikkei seven-sector classification')
        self.assertEqual(len(parsed['holdings']), 10)
        self.assertAlmostEqual(sum(weight for _, weight in parsed['holdings']), 46.66)

    def test_legacy_six_sector_classification_and_values_are_preserved(self):
        parsed = nikkei_composition((F / 'nikkeiprice.txt').read_text(), NIKKEI_CONFIG, NIKKEI_NOW)
        self.assertEqual(parsed['sectorMethod'], 'Nikkei six-sector classification')
        self.assertEqual([v for _, v in parsed['sectors']], [56.96, 19.66, 12.26, 6.84, 2.98, 1.30])

    def test_final_weight_without_a_right_hand_column_is_required(self):
        self.assertTrue(nikkei_sector_block().split('Transportation and Utilities             1.43')[0])
        self.assertEqual(nikkei_sectors(nikkei_sector_block(), 225)[-1],
                         {'name': 'Transportation and Utilities', 'weightPct': 1.43})
        with self.assertRaises(ValueError):
            nikkei_sectors(nikkei_sector_block().replace('Transportation and Utilities             1.43', ''), 225)

    def test_wrapped_label_cannot_be_replaced_by_a_count_or_unknown_sector(self):
        for before, after in [('Communications                                          Financials',
                               'Other                                                   Financials'),
                              ('Information and                         11.18',
                               'Information and                         225.00'),
                              ('Technology                              41.11',
                               'Technology                              49')]:
            self.assertIn(before, nikkei_sector_block())
            with self.subTest(change=after), self.assertRaises(ValueError):
                nikkei_sectors(nikkei_sector_block().replace(before, after), 225)

    def test_stock_count_column_does_not_supply_weights_and_must_reconcile(self):
        for value in [nikkei_sector_block().replace('Materials                                    49',
                                       'Materials                                    48'),
                      nikkei_sector_block().replace('Information and Communications               15',
                                       'Information and Communications               150')]:
            self.assertNotEqual(value, nikkei_sector_block())
            with self.assertRaises(ValueError): nikkei_sectors(value, 225)
        with self.assertRaises(ValueError): nikkei_sectors(nikkei_sector_block(), 224)

    def test_unknown_duplicate_or_missing_sector_is_not_silently_ignored(self):
        changes = [('Consumer Goods                          23.82', 'Other                                   23.82'),
                   ('Consumer Goods                          23.82', 'Technology                              23.82'),
                   ('Weight(%)', 'Column changed'),
                   ('Technology                              41.11', 'Technology                              1.11')]
        for before, after in changes:
            with self.subTest(change=after), self.assertRaises(ValueError):
                nikkei_sectors(nikkei_sector_block().replace(before, after), 225)

    def test_exact_index_identity_and_dates_remain_required(self):
        for changed in [NIKKEI_TEXT.replace('price-weighted equity index', 'different index'),
                        NIKKEI_TEXT.replace('FS-101-20261030', 'FS-101-20261103')]:
            with self.assertRaises(ValueError): nikkei_composition(changed, NIKKEI_CONFIG, NIKKEI_NOW)

    def test_failure_keeps_old_composition_and_independent_returns(self):
        previous = {'nikkei225': {'facts': nikkei_composition((F / 'nikkeiprice.txt').read_text(), NIKKEI_CONFIG, NIKKEI_NOW),
                                 'returns': {'asOf': '2026-09-30', 'currency': 'JPY',
                                             'variant': 'TOTAL', 'values': [[2025, 28.65]]}}}
        original = copy.deepcopy(previous)
        config = {**NIKKEI_CONFIG, 'returnSourceUrl': None}
        def offline(_): raise OSError('network unavailable')
        failed = collect_one(config, NIKKEI_NOW, offline)
        self.assertTrue(failed['errors'])
        self.assertEqual(merge_records(previous, [failed]), original)
        good = collect_one(config, NIKKEI_NOW, lambda _: (F / 'nikkeiprice-20261030.pdf').read_bytes())
        self.assertFalse(good['errors'])
        merged = merge_records(previous, [good])
        self.assertEqual(merged['nikkei225']['returns'], original['nikkei225']['returns'])
        self.assertEqual(merged['nikkei225']['facts']['sectors'], NIKKEI_PROOF['sectors'])
        self.assertEqual(previous, original)


if __name__=='__main__':unittest.main()

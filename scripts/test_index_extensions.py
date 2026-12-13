import copy
import datetime as dt
import json
import re
from pathlib import Path
import unittest
from unittest.mock import patch
import urllib.error
from collect_index_extensions import nasdaq_returns, amundi_composition, collect_amundi_composition
from collect_remaining_documents import collect_one as ubs_collect
from refresh_index_sources import merge_records
from refresh_index_sources import collect_one as refresh_index
from data_automation import UTC
F=Path(__file__).parent/'fixtures/official-documents/index-extensions'
CONFIG=json.loads((Path(__file__).parent/'index-automation.json').read_text())['indices']
NOW=dt.datetime(2026,10,6,tzinfo=UTC)
def cfg(id):return next(c for c in CONFIG if c['id']==id)
def collect_pdf_composition(config, now, fetch):
    # Keep the legacy PDF route covered for the other unchanged indices.
    return collect_amundi_composition({**config, 'compositionApiIndex': None}, now, fetch)

def amundi_facts(id):
    """Parse a frozen August 2026 observation compatible with the test clock."""
    c=cfg(id);fixture=json.loads((F/(id+'.json')).read_text())
    def extract(body,crop=None):
        return fixture['left'] if crop==(0,300) else fixture['right'] if crop==(300,300) else fixture['full']
    with patch('collect_index_extensions.pdf_text',side_effect=extract),patch('collect_amundi_index_exposure.pdf_text',side_effect=extract):
        return amundi_composition(b'%PDF-proof',c,NOW,'https://example.org/source')

class IndexExtensions(unittest.TestCase):
    def test_nasdaq_calendar_exact_total_usd_and_exclude_ytd(self):
        c=cfg('nasdaq-pea');t=(F/'nasdaq-total.txt').read_text()
        stamp,v=nasdaq_returns(t,c,NOW)
        self.assertEqual(stamp,'2026-09-30');self.assertEqual(dict(v)[2025],21.02)
        self.assertEqual(dict(v)[2023],55.13);self.assertNotIn(2026,dict(v))
        for a,b in [('Total Return Index (XNDX)','(NDX)'),('Currency:\nUSD','Currency:\nEUR'),('09/30/2026','01/30/2026'),('2025','2026'),('2026','2027'),('CALENDER YEAR','ROLLING YEAR')]:
            with self.assertRaises(ValueError):nasdaq_returns(t.replace(a,b),c,NOW)
        with self.assertRaises(ValueError):nasdaq_returns(t,{**c,'returnVariant':'NET'},NOW)
    def test_amundi_explicit_index_exposures_and_counts(self):
        for id,count in [('nasdaq-pea',102),('topix',1636),('sp500-pea',503),('sp500-equal-weight',503),('stoxx600',600),('eurostoxx50',50),('russell-2000',1953)]:
            c=cfg(id);f=json.loads((F/(id+'.json')).read_text())
            def extract(body,crop=None):return f['left'] if crop==(0,300) else f['right'] if crop==(300,300) else f['full']
            with patch('collect_index_extensions.pdf_text',side_effect=extract),patch('collect_amundi_index_exposure.pdf_text',side_effect=extract):
                r=amundi_composition(b'%PDF-proof',c,NOW,'https://example.org/source')
                self.assertEqual(r['constituents'],count);self.assertEqual(len(r['holdings']),10)
                self.assertAlmostEqual(sum(v for _,v in r['countries']),100,delta=.2)
                self.assertAlmostEqual(sum(v for _,v in r['sectors']),100,delta=.2)
                original = f['full']
                f['full'] = re.sub(c['compositionIdentityPattern'], 'Wrong index', original)
                with self.assertRaises(ValueError):amundi_composition(b'%PDF-proof',c,NOW,'https://example.org/source')
                f['full'] = original
                for key,a,b in [('full',c['compositionIsin'],'FR001OTHER01'),('full',c.get('compositionReplication','Synthétique'),'Wrong method'),('full',c['compositionIdentityPattern'].replace('\\',''),'Wrong index'),('full','31/08/2026','31/01/2026'),('left','États-Unis','')]:
                    if a not in f[key]:continue
                    previous=f[key];f[key]=previous.replace(a,b)
                    with self.assertRaises((ValueError,IndexError)):amundi_composition(b'%PDF-proof',c,NOW,'https://example.org/source')
                    f[key]=previous
    def test_current_russell_names_with_digits_retain_all_ten_positions(self):
        c=cfg('russell-2000');f=json.loads((F/'russell-2000-2026-09.json').read_text())
        def extract(body,crop=None):return f['left'] if crop==(0,300) else f['right'] if crop==(300,300) else f['full']
        with patch('collect_index_extensions.pdf_text',side_effect=extract),patch('collect_amundi_index_exposure.pdf_text',side_effect=extract):
            r=amundi_composition(b'%PDF-fixture',c,NOW,'https://www.amundietf.fr/source')
            self.assertEqual(r['asOf'],'2026-09-30');self.assertEqual(r['constituents'],1976)
            self.assertEqual(len(r['holdings']),10)
            self.assertIn(['10X GENOMICS INC-CLASS A',.35],r['holdings'])
            self.assertIn(['HUT 8 CORP',.32],r['holdings'])
            self.assertAlmostEqual(sum(w for _,w in r['holdings']),3.33)
            f['right']=f['right'].replace('10X GENOMICS INC-CLASS A','').replace('HUT 8 CORP','')
            with self.assertRaises(ValueError):amundi_composition(b'%PDF-fixture',c,NOW,'https://www.amundietf.fr/source')

    def test_month_fallback_and_never_relabel_old_document(self):
        c=cfg('topix')
        def fetch(url):
            if not url.endswith('20260831'):raise urllib.error.HTTPError(url,404,'not published',{},None)
            return b'%PDF'
        with patch('collect_index_extensions.amundi_composition',return_value={'asOf':'2026-08-31'}) as parse:
            self.assertEqual(collect_pdf_composition(c,NOW,fetch)['asOf'],'2026-08-31')
            self.assertIn('20260831',parse.call_args.args[-1])
        with patch('collect_index_extensions.amundi_composition',return_value={'asOf':'2026-07-31'}):
            with self.assertRaises(ValueError):collect_pdf_composition(c,NOW,fetch)
    def test_live_official_edition_uses_published_date_and_provenance(self):
        from collect_amundi_index_exposure import collect_one as exposure
        c=cfg('topix')
        for stamp in ['2026-09-30','2026-08-31']:
            calls=[]
            def fetch(url):
                calls.append(url)
                return b'%PDF-proof'
            def parse(body, config, now, url):
                return {'asOf':stamp,'source':{'url':url}}
            with patch('collect_index_extensions.amundi_composition',side_effect=parse):
                result=collect_pdf_composition(c,NOW,fetch)
            self.assertEqual(result['asOf'],stamp)
            self.assertEqual(len(calls),1)
            self.assertTrue(calls[0].endswith('/INSTITUTIONNEL/ETF'))
            self.assertEqual(result['source']['url'],calls[0])
            with patch('collect_amundi_index_exposure.parse_document',return_value={'holdings':{'asOf':stamp}}):
                self.assertEqual(exposure({'isin':c['compositionIsin']},NOW,fetch)['holdings']['asOf'],stamp)
    def test_live_invalid_content_fails_closed_without_dated_rescue(self):
        for stamp in ['2026-07-31','2026-10-01','2026-10-31','2027-09-30']:
            calls=[]
            def fetch(url):
                calls.append(url)
                return b'%PDF-proof'
            with patch('collect_index_extensions.amundi_composition',return_value={'asOf':stamp}):
                with self.assertRaises(ValueError):collect_pdf_composition(cfg('topix'),NOW,fetch)
            self.assertEqual(len(calls),1)
        with patch('collect_index_extensions.amundi_composition',side_effect=ValueError('wrong index')):
            with self.assertRaisesRegex(ValueError,'wrong index'):
                collect_pdf_composition(cfg('topix'),NOW,lambda url:b'%PDF-proof')
    def test_all_missing_editions_preserve_last_validated_observation(self):
        c={**cfg('topix'),'compositionApiIndex':None};calls=[]
        def fetch(url):
            calls.append(url)
            raise urllib.error.HTTPError(url,404,'not published',{},None)
        result=refresh_index(c,NOW,fetch)
        self.assertEqual(len([url for url in calls if 'amundietf.fr' in url]),3)
        self.assertNotIn('facts',result)
        self.assertIn('404',next(e['reason'] for e in result['errors'] if e['field']=='composition'))
        previous={'topix':{'facts':{'asOf':'2026-08-31','constituents':1636},'factsHistory':{'2026-08-31':{'asOf':'2026-08-31'}}}}
        before=copy.deepcopy(previous)
        self.assertEqual(merge_records(previous,[result]),before)
        self.assertEqual(previous,before)
    def test_invalid_observation_does_not_replace_good_composition(self):
        previous={'topix':{'facts':{'asOf':'2026-08-31','constituents':1636}}}
        self.assertEqual(merge_records(previous,[{'id':'topix','errors':[{'field':'composition'}]}]),previous)
    def test_ftse_returns_keep_their_source_when_amundi_composition_fails(self):
        c=cfg('russell-2000')
        returns='Data as at: 31 August 2026'
        with patch('collect_index_extensions.collect_amundi_composition',side_effect=ValueError('wrong index')),patch('refresh_index_sources.pdf_text',return_value=returns),patch('refresh_index_sources.ftse_returns',return_value=[[2025,12.81]]):
            r=refresh_index(c,NOW,lambda url:b'%PDF-proof')
        self.assertNotIn('facts',r)
        self.assertEqual(r['errors'][0]['field'],'composition')
        self.assertEqual(r['returns']['currency'],'USD')
        self.assertEqual(r['returns']['variant'],'TOTAL')
        self.assertEqual(r['returns']['source']['url'],c['returnSourceUrl'])
        with patch('collect_index_extensions.collect_amundi_composition',return_value=amundi_facts(c['id'])),patch('refresh_index_sources.pdf_text',side_effect=ValueError('bad return document')):
            r=refresh_index(c,NOW,lambda url:b'%PDF-proof')
        self.assertIn('facts',r)
        self.assertNotIn('returns',r)
        self.assertEqual(r['errors'][0]['field'],'returns')
    def test_derived_returns_and_composition_fail_independently(self):
        c=cfg('sp500-pea')
        with patch('derive_index_returns.collect_one',return_value={'id':c['id'],'errors':[{'field':'returns'}]}),patch('collect_index_extensions.collect_amundi_composition',return_value=amundi_facts(c['id'])) as composition:
            r=refresh_index(c,NOW)
            self.assertIn('facts',r)
            self.assertEqual(r['errors'],[{'field':'returns'}])
            composition.reset_mock()
            refresh_index({**c,'collectComposition':False},NOW)
            composition.assert_not_called()
    def test_ubs_canonical_host_fallback_keeps_source_and_failures_visible(self):
        c={'isin':'IE00BD4TXV59','parser':'ubs-document','currency':'USD'}
        def fetch(url,**kwargs):
            if 'https://swissfunddata.ch/' in url:raise TimeoutError('host unavailable')
            return b'%PDF-proof'
        with patch('collect_remaining_documents.download',side_effect=fetch),patch('collect_remaining_documents.pdf_text',return_value='text'),patch('collect_remaining_documents.ubs',side_effect=lambda t,s,n,h,**kwargs:s):
            r=ubs_collect(c,NOW);self.assertIn('www.swissfunddata.ch',r['sourceUrl'])
        with patch('collect_remaining_documents.download',side_effect=TimeoutError('host unavailable')):
            with self.assertRaisesRegex(ValueError,'host unavailable'):ubs_collect(c,NOW)
class AmundiNativeIndex(unittest.TestCase):
    now = dt.datetime(2026,11,15,tzinfo=UTC)

    def source(self, id):
        body=json.loads((Path(__file__).parent/'fixtures/amundi-native-index/2026-11-15.json').read_text())
        return {'products':[p for p in body['products'] if p['productId']==cfg(id)['compositionIsin']]}

    def test_exact_native_fields_and_ordinary_dispatch(self):
        from refresh_index_sources import validate_composition
        for id,count in [('stoxx600',600),('topix',1668)]:
            body=self.source(id)
            with patch('collect_amundi_etf.fetch_api',return_value=body) as api:
                result=collect_amundi_composition(cfg(id),self.now,lambda url:self.fail('PDF used'))
            validate_composition(result,cfg(id),self.now)
            self.assertEqual(result['constituents'],count)
            self.assertEqual(result['asOf'],'2026-11-11')
            self.assertEqual(len(result['holdings']),10)
            self.assertEqual(api.call_args.args[0]['productIds'],[cfg(id)['compositionIsin']])
            for field,key in [('countries','INDEX_COUNTRIES'),('sectors','INDEX_SECTORS'),('holdings','INDEX_TOP10')]:
                native=next(x for x in body['products'][0]['breakDowns'] if x['aggregationField']==key)
                expected=sorted([[r['aggregationName'],round(r['adjustedWeight']*100,6)] for r in native['breakDownData']])
                self.assertEqual(sorted(result[field]),expected)  # no normalization, raw weight is not adjustedWeight

    def test_replacement_for_unavailable_monthly_documents(self):
        from refresh_index_sources import validate_composition
        root = Path(__file__).parent
        configs = CONFIG + json.loads((root / 'index-company-sources.json').read_text())['additionalIndices']
        products = json.loads((root / 'fixtures/amundi-native-index/2026-12-13.json').read_text())['products']
        now = dt.datetime(2026, 12, 13, tzinfo=UTC)
        for id in ['sp500-equal-weight', 'cac40', 'dow-jones', 'dax', 'russell-2000', 'eurostoxx50', 'sp500-pea', 'nasdaq-pea']:
            config = next(c for c in configs if c['id'] == id)
            product = next(p for p in products if p['productId'] == config['compositionIsin'])
            with self.subTest(id=id), patch('collect_amundi_etf.fetch_api', return_value={'products':[product]}):
                result = collect_amundi_composition(config, now, lambda url: self.fail('PDF used'))
                validate_composition(result, config, now)
                self.assertEqual(result['asOf'], '2026-12-09')
                self.assertEqual(len(result['holdings']), 10)
                with self.assertRaisesRegex(ValueError, 'identity'):
                    collect_amundi_composition({**config, 'compositionApiIndex':'Other index'}, now)

    def test_wrong_identity_count_dates_and_partial_fields_rejected(self):
        from collect_index_extensions import amundi_api_composition
        mutations=[lambda p:p.update(productId='WRONG'),
            lambda p:p['characteristics'].update(ISIN='WRONG'),
            lambda p:p['characteristics'].update(BENCHMARK_NAME='Other index'),
            lambda p:p['characteristics'].update(FUND_REPLICATION_METHODOLOGY='Direct(Physical)'),
            lambda p:p['characteristics'].update(BENCHMARK_NUMBER_OF_COMPONENTS=True),
            lambda p:p['characteristics'].update(INDEX_BREAKDOWNS_AS_OF_DATE='2026-12-01'),
            lambda p:p['characteristics'].update(INDEX_BREAKDOWNS_AS_OF_DATE='2026-01-01'),
            lambda p:p['breakDowns'][0]['breakDownData'].pop(),
            lambda p:p['breakDowns'][0]['breakDownData'][0].update(adjustedWeight=None),
            lambda p:p.update(breakDowns=[])]
        for mutate in mutations:
            body=self.source('topix');mutate(body['products'][0])
            with self.assertRaises((ValueError,TypeError)):
                amundi_api_composition(cfg('topix'),self.now,lambda payload:body)

    def test_failure_preserves_previous_observation(self):
        with patch('collect_amundi_etf.fetch_api',side_effect=TimeoutError('source unavailable')):
            with self.assertRaises(TimeoutError):
                collect_amundi_composition(cfg('topix'),self.now,lambda url:self.fail('Silently rescued by PDF'))
            result=refresh_index(cfg('topix'),self.now,lambda url:(_ for _ in ()).throw(TimeoutError('offline')))
        previous={'topix':{'facts':{'asOf':'2026-10-31','constituents':1668},'factsHistory':{}}}
        self.assertNotIn('facts',result)
        self.assertEqual(merge_records(previous,[result]),previous)

if __name__=='__main__':unittest.main()


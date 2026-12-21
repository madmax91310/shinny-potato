import base64
import copy
import datetime as dt
import gzip
import json
from pathlib import Path
import unittest
from unittest.mock import patch
from unittest.mock import Mock
from data_automation import ResponseFormatError
from invesco_economic_index import collect,contracts,digest,parse_capture,qualify_metadata,qualify_subject

FIX=json.loads(gzip.decompress((Path(__file__).with_name('fixtures')/'invesco-economic-index/public-index-books.json.gz').read_bytes()))['books']
NOW=dt.datetime(2026,10,30,18,tzinfo=dt.timezone.utc)

class EconomicIndex(unittest.TestCase):
    def parse(self,isin,fixture=None):
        f=fixture or FIX[isin]
        return parse_capture(f['capture'],json.dumps(f['metadata']).encode(),isin,NOW)

    def test_actual_public_books_are_distinct_economic_index_references(self):
        for isin,n,stamp,total in [('FR0011550193',600,'2026-10-20',100.0016),('FR0011871110',101,'2026-10-29',100.0001)]:
            h=self.parse(isin)
            self.assertEqual((h['basis'],h['scope'],len(h['rows']),h['asOf']),('index','equity-index',n,stamp))
            self.assertAlmostEqual(sum(r['weightPct']for r in h['rows']),total)
            self.assertEqual(h['rows'],FIX[isin]['qualifiedRecord']['rows'])
            self.assertFalse(h['coverageProof']['normalizationApplied'])

    def test_stoxx_601_received_rows_remain_unqualified_without_truncation_claim(self):
        # Actual API bytes, with reconstructed page evidence for unit isolation.
        # This is not an attestation that a browser census was acquired today.
        path=Path(__file__).with_name('fixtures')/'invesco-economic-index/stoxx600-index-20261110.json'
        raw=path.read_bytes();payload=json.loads(raw)
        self.assertEqual(payload['effectiveDate'],'2026-10-30')
        self.assertEqual(len(payload['holdings']),601)
        self.assertEqual(len({r['isin'] for r in payload['holdings']}),601)
        self.assertAlmostEqual(sum(r['weight'] for r in payload['holdings']),99.9997)
        members={r['isin']:r for r in payload['holdings']}
        self.assertEqual(members['FI4000603337']['weight'],0.0868)
        self.assertEqual(members['FI4000603345']['weight'],0.0025)
        self.assertNotIn('FI0009005987',members)
        f=copy.deepcopy(FIX['FR0011550193']);capture=f['capture']
        capture.update(bodyBase64=base64.b64encode(raw).decode(),sourceSha256=digest(raw),publisherRowCount=601)
        capture['tableText']=capture['tableText'].replace('of 600','of 601').replace('20-Oct-26','30-Oct-26')
        capture['tableTextSha256']=digest(capture['tableText'])
        before=copy.deepcopy(capture)
        now=dt.datetime(2026,11,10,tzinfo=dt.timezone.utc)
        with self.assertRaisesRegex(ValueError,r'membership outside qualified contract: stoxx600, asOf=2026-10-30, received=601, publisher=601, expected=600\.\.600'):
            parse_capture(capture,json.dumps(f['metadata']).encode(),'FR0011550193',now)
        self.assertEqual(capture,before,'Rejected evidence must remain unmodified')
        # A genuinely missing row still has the existing truncation diagnostic.
        payload['holdings'].pop();truncated=json.dumps(payload).encode()
        capture.update(bodyBase64=base64.b64encode(truncated).decode(),sourceSha256=digest(truncated))
        with self.assertRaisesRegex(ValueError,'Truncated economic index'):
            parse_capture(capture,json.dumps(f['metadata']).encode(),'FR0011550193',now)

    def test_exact_metadata_rejects_neighbour_index_fund_or_share(self):
        for isin,f in FIX.items():
            _,index=contracts(isin)
            for path,value in [('replicationMethod','Physical'),('hedgedIndicator',True),('shareClassCurrency','GBP'),('shareClassFullName','Another fund')]:
                d=copy.deepcopy(f['metadata']);d[path]=value
                with self.subTest(isin=isin,path=path),self.assertRaises(ValueError):qualify_metadata(json.dumps(d),index,NOW)
            for key,value in [('benchmarkFullName','EURO STOXX 50'),('indexBloombergTicker','NDX'),('indexRic','.XNDX'),('baseCurrency','EUR'if index['currency']=='USD'else'USD')]:
                d=copy.deepcopy(f['metadata']);d['benchmarkRelationships'][0][key]=value
                with self.subTest(isin=isin,key=key),self.assertRaises(ValueError):qualify_metadata(json.dumps(d),index,NOW)

    def test_top_ten_fund_basket_and_incompatible_page_proof_refused(self):
        isin='FR0011550193'
        for key,value in [('publisherRowCount',10),('economicExposurePublished',False),('separateSubstituteBasketPublished',False),('sourceUrl','https://issuer.example/holdings/fund'),('pageTitle','Another share'),('pageUrl','https://issuer.example/')]:
            f=copy.deepcopy(FIX[isin]);f['capture'][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):self.parse(isin,f)
        f=copy.deepcopy(FIX[isin]);f['capture']['widget']['variationType']='fund'
        with self.assertRaises(ValueError):self.parse(isin,f)
        for mutate in [lambda d:d.update(numberOfHoldings=600),lambda d:d.update(holdings=d['holdings'][:10]),lambda d:d.update(effectiveDate='2026-10-31'),lambda d:d['holdings'].__setitem__(1,d['holdings'][0]),lambda d:d['holdings'][0].update(isin=None),lambda d:d['holdings'][0].update(weight=-1),lambda d:d['holdings'][0].update(weight=20)]:
            f=copy.deepcopy(FIX[isin]);payload=json.loads(base64.b64decode(f['capture']['bodyBase64']));mutate(payload)
            raw=json.dumps(payload).encode();f['capture'].update(bodyBase64=base64.b64encode(raw).decode(),sourceSha256=digest(raw))
            with self.assertRaises(ValueError):self.parse(isin,f)

    def test_target_benchmark_not_borrowed_from_another_etf(self):
        isin='FR0011871110';text=FIX[isin]['subjectText']
        with patch('invesco_economic_index.pdf_text',return_value=text):
            self.assertEqual(qualify_subject(isin,NOW,lambda _:b'pdf')[2],'2026-09-30')
        for bad in [text.replace(isin,'FR0013412269'),text.replace('100% NASDAQ 100 NOTIONAL NET TOTAL RETURN','100% NASDAQ 100'),text.replace('Synthétique','Physique')]:
            with patch('invesco_economic_index.pdf_text',return_value=bad),self.assertRaises(ValueError):qualify_subject(isin,NOW,lambda _:b'pdf')

    def test_failure_propagates_and_stale_subject_proof_never_admitted(self):
        isin='FR0011871110';f=FIX[isin];raw=b'pdf'
        with patch('invesco_economic_index.qualify_subject',return_value=(raw,contracts(isin)[0]['shareDocumentBase'],'2026-01-01',None)),self.assertRaisesRegex(ValueError,'stale'):
            collect({'isin':isin,'currency':'EUR'},NOW,lambda _:b'{}',f['capture'])
        with patch('invesco_economic_index.qualify_subject',side_effect=ConnectionError('Issuer unavailable')),self.assertRaises(ConnectionError):
            collect({'isin':isin,'currency':'EUR'},NOW)

MSCI=json.loads(gzip.decompress((Path(__file__).with_name('fixtures')/'invesco-economic-index/msci-index-books.json.gz').read_bytes()))['books']

class MsciEconomicIndex(unittest.TestCase):
    def test_real_september_table_date_and_original_weights(self):
        for isin,f in MSCI.items():
            h=parse_capture(f['capture'],json.dumps(f['metadata']).encode(),isin,NOW)
            self.assertEqual(h['asOf'],'2026-09-15')
            self.assertEqual(h['rows'],f['qualifiedRecord']['rows'])
            self.assertIn('15-Sept-26',f['capture']['tableText'])
            bad=copy.deepcopy(f['capture']);bad['tableText']=bad['tableText'].replace('15-Sept-26','16-Sept-26');bad['tableTextSha256']=digest(bad['tableText'])
            with self.assertRaises(ValueError):parse_capture(bad,json.dumps(f['metadata']).encode(),isin,NOW)

    def test_exact_subject_documents_and_rejection_of_changed_variants(self):
        for isin,f in MSCI.items():
            def extract(raw,rectangle=None):
                return f['subjectRightText'] if rectangle==(300,300) else f['subjectLeftText'] if rectangle==(0,300) else f['subjectText']
            with patch('invesco_economic_index.pdf_text',side_effect=extract),patch('collect_amundi_index_exposure.pdf_text',side_effect=extract):
                self.assertEqual(qualify_subject(isin,NOW,lambda _:b'pdf')[2],'2026-09-30')
            share,_=contracts(isin)
            for old,new in [(isin,'FR0013412269'),(share['shareBenchmarkLabel'],share['shareBenchmarkLabel']+' ESG'),(share['objectiveTokens'][0],'changed benchmark convention')]:
                if old not in f['subjectText']:continue
                def changed(raw,rectangle=None):return extract(raw,rectangle).replace(old,new)
                with self.subTest(isin=isin,old=old),patch('invesco_economic_index.pdf_text',side_effect=changed),patch('collect_amundi_index_exposure.pdf_text',side_effect=changed),self.assertRaises(ValueError):
                    qualify_subject(isin,NOW,lambda _:b'pdf')

    def test_index_acquisition_is_shared_within_the_source_cycle(self):
        from invesco_economic_index import acquire_index
        from concurrent.futures import ThreadPoolExecutor
        f=MSCI['FR001400U5Q4'];fetch=Mock(return_value=json.dumps(f['metadata']).encode())
        result=Mock(returncode=0,stdout=json.dumps(f['capture']))
        with patch('invesco_economic_index.subprocess.run',return_value=result)as browser:
            with ThreadPoolExecutor(max_workers=4)as pool:
                records=list(pool.map(lambda _:acquire_index('msci-world-net',NOW,fetch),range(4)))
            self.assertEqual(fetch.call_count,1);self.assertEqual(browser.call_count,1)
            self.assertTrue(all(r==records[0]for r in records))
            acquire_index('msci-world-net',NOW+dt.timedelta(seconds=1),fetch)
            self.assertEqual(fetch.call_count,2,'Another actual collection cycle must contact the source again')

    def test_one_source_failure_is_shared_but_other_index_and_next_cycle_recover(self):
        from invesco_economic_index import acquire_index
        from concurrent.futures import ThreadPoolExecutor
        fail=[True];calls={}
        world=contracts('FR001400U5Q4')[1]['metadataSourceUrl']
        def fetch(url):
            calls[url]=calls.get(url,0)+1
            if url==world and fail[0]:raise ConnectionError('One publisher source unavailable')
            f=MSCI['FR001400U5Q4']if url==world else MSCI['FR0013412038']
            return json.dumps(f['metadata']).encode()
        def attempt(_):
            try:acquire_index('msci-world-net',NOW,fetch)
            except ConnectionError:return 'retained, not refreshed'
        with patch('invesco_economic_index.subprocess.run',return_value=Mock(returncode=0,stdout=json.dumps(MSCI['FR0013412038']['capture']))):
            with ThreadPoolExecutor(max_workers=4)as pool:self.assertEqual(list(pool.map(attempt,range(4))),['retained, not refreshed']*4)
            self.assertEqual(calls[world],1)
            self.assertIsInstance(acquire_index('msci-europe-net',NOW,fetch),tuple)
            fail[0]=False
            with self.assertRaises(ConnectionError):acquire_index('msci-world-net',NOW,fetch)
            self.assertIsInstance(acquire_index('msci-world-net',NOW+dt.timedelta(seconds=1),fetch),tuple)
            self.assertEqual(calls[world],2)

    def test_currency_method_fails_closed_on_changed_document(self):
        from invesco_economic_index import currency_method
        with self.assertRaisesRegex(ValueError,'requires qualification'):
            currency_method('msci-world-net',NOW,lambda _:b'changed methodology')
        with self.assertRaises(ConnectionError):
            currency_method('msci-world-net',NOW,Mock(side_effect=ConnectionError('Official method unavailable')))


EXTRA=json.loads(gzip.decompress((Path(__file__).with_name('fixtures')/'invesco-economic-index/additional-reference-shares.json.gz').read_bytes()))['books']

class PhysicalFundReferences(unittest.TestCase):
    def test_actual_references_never_claim_physical_fund_assets(self):
        for isin,f in EXTRA.items():
            h=f['qualifiedRecord']
            self.assertEqual(h['basis'],'index');self.assertTrue(h['approximation'])
            self.assertTrue(h['coverageProof']['referenceOnlyForSubject'])
            parsed=parse_capture(f['capture'],json.dumps(f['metadata']).encode(),isin,NOW)
            self.assertEqual(parsed['rows'],h['rows'])

    def test_exact_ubs_benchmark_document_and_no_rescue_for_changed_index(self):
        isin='IE00BD4TXV59';f=EXTRA[isin]
        def extract(body,rectangle=None,raw=False):return f['subjectRawText'] if raw else f['subjectText']
        with patch('invesco_economic_index.pdf_text',side_effect=extract):
            self.assertEqual(qualify_subject(isin,NOW,lambda *a,**kw:b'pdf')[2],'2026-09-30')
        with patch('invesco_economic_index.pdf_text',return_value=f['subjectText'].replace('MSCI World Total Return Net','MSCI World Total Return Gross')),self.assertRaises(ValueError):
            qualify_subject(isin,NOW,lambda *a,**kw:b'pdf')

    def test_bnp_official_subject_proof_reaches_complete_index_producer(self):
        now = dt.datetime(2026, 11, 22, 18, tzinfo=dt.timezone.utc)
        fixtures = Path(__file__).with_name('fixtures') / 'official-documents'
        for isin, currency, case, product, country, reference, publication, doc_type in [
            ('FR0011550193', 'EUR', FIX, 'easy-stoxx', 'LUX', '2026-10-30', '2026-11-07', 'DOC_FACTSHEET'),
            ('IE000QDFFK00', 'USD', EXTRA, 'easy-ii-nasdaq', 'IRL', '2026-10-31', '2026-10-31', 'DOC_FACTSHEET_B2B'),
        ]:
            with self.subTest(isin=isin):
                subject, index = contracts(isin)
                catalogue_url = subject['shareOfficialCatalogueUrl']
                url = 'https://docfinder.bnpparibas-am.com/api/files/11111111-2222-3333-4444-555555555555/512'
                pdf = b'%PDF-BNP fixture'
                catalogue = json.dumps({
                    'fundshare_selection': {'isin': isin, 'currency': currency},
                    'reference_date': '2026-10-30',
                    'publications': {'ENG': {'documents': [dict(
                        country=country, language='ENG', format='pdf', doc_type=doc_type,
                        reference_date=reference, publication_date=publication, url=url)]}},
                }).encode()
                f = case[isin]
                fetch = {catalogue_url: catalogue, url: pdf,
                         index['metadataSourceUrl']: json.dumps(f['metadata']).encode()}.__getitem__
                text = (fixtures / f'bnp-{product}-october-2026.txt').read_text()
                config = {'isin': isin, 'currency': currency}
                with patch('collect_bnp_etf.pdf_text', return_value=text):
                    record = collect(config, now, fetch, f['capture'])
                self.assertEqual(record['shareSourceUrl'], url)
                self.assertEqual(record['shareSha256'], digest(pdf))
                self.assertEqual(record['shareDiscoverySourceUrl'], catalogue_url)
                self.assertEqual(record['shareDiscoverySha256'], digest(catalogue))
                self.assertEqual(record['shareAsOf'], '2026-10-30')
                self.assertEqual(record['shareDocumentAdvertisedAsOf'], reference)
                self.assertEqual(record['shareDocumentPublicationDate'], publication)
                self.assertEqual(record.get('shareCatalogueReferenceDate'),
                                 '2026-10-30' if reference == '2026-10-31' else None)
                self.assertEqual(record['basis'], 'index')
                self.assertEqual(bool(record.get('approximation')), isin == 'IE000QDFFK00')
                with patch('collect_bnp_etf.pdf_text', return_value=text.replace(isin, 'FR0011871110')):
                    with self.assertRaisesRegex(ValueError, 'Wrong BNP exact ISIN'):
                        qualify_subject(isin, now, fetch)


RUSSELL=json.loads(gzip.decompress((Path(__file__).with_name('fixtures')/'invesco-economic-index/russell-equity-reference.json.gz').read_bytes()))

class RussellEquityReference(unittest.TestCase):
    def test_original_equity_weights_and_exact_net30_subject(self):
        f=RUSSELL;isin='LU1681038672'
        h=parse_capture(f['capture'],json.dumps(f['metadata']).encode(),isin,NOW)
        self.assertEqual(h['rows'],f['qualifiedRecord']['rows'])
        self.assertEqual(h['asOf'],'2026-10-29')
        def extract(raw,rectangle=None):
            return f['subjectRightText'] if rectangle==(300,300) else f['subjectLeftText'] if rectangle==(0,300) else f['subjectText']
        with patch('invesco_economic_index.pdf_text',side_effect=extract),patch('collect_amundi_index_exposure.pdf_text',side_effect=extract):
            self.assertEqual(qualify_subject(isin,NOW,lambda _:b'pdf')[2],'2026-09-30')
        def changed(raw,rectangle=None):return extract(raw,rectangle).replace('RU20N30U','RU20INTR')
        with patch('invesco_economic_index.pdf_text',side_effect=changed),patch('collect_amundi_index_exposure.pdf_text',side_effect=changed),self.assertRaises(ValueError):
            qualify_subject(isin,NOW,lambda _:b'pdf')

    def test_changed_return_method_cannot_be_used(self):
        from invesco_economic_index import return_weight_method
        with self.assertRaisesRegex(ValueError,'requires qualification'):
            return_weight_method('russell2000-equity-members',NOW,lambda _:b'changed rules')
        with self.assertRaises(ConnectionError):
            return_weight_method('russell2000-equity-members',NOW,Mock(side_effect=ConnectionError('Rules unavailable')))

if __name__=='__main__':unittest.main()


class UbsMonthlyPublication(unittest.TestCase):
    def test_explicit_unpublished_month_uses_older_exact_document_without_redating(self):
        now = dt.datetime(2026, 11, 1, tzinfo=dt.timezone.utc)
        fixture = EXTRA['IE00BD4TXV59']
        attempts = []
        def fetch(url, **kwargs):
            if '20261031' in url:
                raise ResponseFormatError('Expected official PDF at '+url+'; received Dokument nicht gefunden | Swiss Fund Data at '+url)
            return b'%PDF-September-original'
        def extract(body, rectangle=None, raw=False):
            return fixture['subjectRawText'] if raw else fixture['subjectText']
        with patch('invesco_economic_index.pdf_text', side_effect=extract):
            body, url, as_of, _ = qualify_subject('IE00BD4TXV59', now, fetch, attempts=attempts)
        self.assertEqual(as_of, '2026-09-30')
        self.assertIn('20260930', url)
        self.assertEqual([r['status'] for r in attempts], ['waiting-publication', 'waiting-publication', 'validated'])
        self.assertEqual(attempts[-1]['asOf'], as_of)
        self.assertEqual(attempts[-1]['sha256'], digest(body))

    def test_unknown_html_and_changed_financial_identity_never_select_an_older_pdf(self):
        now = dt.datetime(2026, 11, 1, tzinfo=dt.timezone.utc)
        fetch = Mock(side_effect=ResponseFormatError('Expected official PDF; received anti-robot challenge'))
        with self.assertRaises(ResponseFormatError):
            qualify_subject('IE00BD4TXV59', now, fetch)
        self.assertEqual(fetch.call_count, 1)
        fetch = Mock(return_value=b'%PDF-wrong-identity')
        with patch('invesco_economic_index.pdf_text', return_value='Another fund'), self.assertRaisesRegex(ValueError, 'Wrong exact UBS'):
            qualify_subject('IE00BD4TXV59', now, fetch)
        self.assertEqual(fetch.call_count, 1)

    def test_monthly_404_and_direct_403_never_qualify_the_subject(self):
        from urllib.error import HTTPError
        attempts = []
        def denied(url, **kwargs):
            raise HTTPError(url, 403 if 'www.ubs.com' in url else 404, 'Unavailable', {}, None)
        with self.assertRaisesRegex(ConnectionError, '404.*403'):
            qualify_subject('IE00BD4TXV59', dt.datetime(2026, 12, 21, tzinfo=dt.timezone.utc), denied, attempts=attempts)
        self.assertEqual(len(attempts), 7)
        self.assertTrue(all(a['status'] == 'failed' for a in attempts))

    def test_missing_all_candidates_remains_a_bounded_failure(self):
        attempts = []
        def missing(url, **kwargs):
            raise ResponseFormatError('Expected official PDF at '+url+'; received Dokument nicht gefunden | Swiss Fund Data at '+url)
        with self.assertRaisesRegex(ConnectionError, 'UBS current benchmark proof unavailable'):
            qualify_subject('IE00BD4TXV59', dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc), missing, attempts=attempts)
        self.assertEqual(len(attempts), 7)
        self.assertEqual(attempts[-1]['sourceUrl'], 'https://www.ubs.com/2/e/files/RET/FS_RET_IE00BD4TXV59_CH_EN.pdf')
        self.assertTrue(all(r['status']=='waiting-publication' for r in attempts))


class CurrentRussellMethod(unittest.TestCase):
    def test_reviewed_official_documents_keep_exact_hashes_and_financial_rules(self):
        from invesco_economic_index import CONTRACTS, return_weight_method
        review=json.loads((Path(__file__).with_name('fixtures')/'invesco-economic-index/russell-method-20261114.json').read_text())
        documents=CONTRACTS['indices']['russell2000-equity-members']['returnWeightContract']['documents']
        self.assertEqual([(d['sourceUrl'],d['sha256']) for d in documents],[(d['url'],d['sha256']) for d in review['documents']])
        # Isolated PDF decoding, not a claim of a supplier request in this test.
        bodies={d['sourceUrl']:('isolated-pdf-'+str(i)).encode() for i,d in enumerate(documents)}
        hashes={bodies[d['sourceUrl']]:d['sha256'] for d in documents}
        texts={bodies[d['sourceUrl']]:' '.join(review['documents'][i]['reviewedClauses']) for i,d in enumerate(documents)}
        now=dt.datetime(2026,11,14,tzinfo=dt.timezone.utc)
        with patch('invesco_economic_index.digest',side_effect=hashes.__getitem__),patch('invesco_economic_index.pdf_text',side_effect=texts.__getitem__):
            _,proof=return_weight_method('russell2000-equity-members',now,bodies.__getitem__)
            self.assertTrue(proof['originalWeightsUnchanged'])
            self.assertTrue(proof['targetReturnSeriesUnchanged'])
            for index,term in [(0,'float-adjusted, market capitalization-weighted indexes'),(0,'Net total return indexes based on specified withholding tax rates'),(1,'AEMV equals the index float-adjusted market value based on the primary exchange closing prices')]:
                changed=dict(texts);key=bodies[documents[index]['sourceUrl']];changed[key]=changed[key].replace(term,'unqualified replacement')
                with patch('invesco_economic_index.pdf_text',side_effect=changed.__getitem__),self.assertRaisesRegex(ValueError,'Missing official common'):
                    return_weight_method('russell2000-equity-members',now,lambda url:bodies[url])
        # New binary observed 12 December. Both v7.4 weight clauses and
        # both v1.2 calculation clauses were re-read on the official URLs.
        hashes[bodies[documents[0]['sourceUrl']]] = '282fc346ad5c1dd6b9cbdb5aab2264ca687c7bbabf2f38d3d1f100b59e8c0d39'
        with patch('invesco_economic_index.digest',side_effect=hashes.__getitem__),patch('invesco_economic_index.pdf_text',side_effect=texts.__getitem__):
            reviewed=dt.datetime(2026,12,12,tzinfo=dt.timezone.utc)
            with self.assertRaisesRegex(ValueError,'requires qualification'):
                return_weight_method('russell2000-equity-members',reviewed-dt.timedelta(days=1),lambda url:bodies[url])
            _,proof=return_weight_method('russell2000-equity-members',reviewed,lambda url:bodies[url])
            self.assertEqual(proof['documents'][0]['sha256'],hashes[bodies[documents[0]['sourceUrl']]])
            self.assertTrue(proof['targetReturnSeriesUnchanged'])
        self.assertEqual(documents[0]['version'],'v7.4, November2026')
        self.assertEqual(review['documents'][1]['sha256'],review['documents'][1]['priorSha256'])

    def test_original_v73_review_remains_a_bounded_historical_contract(self):
        from invesco_economic_index import CONTRACTS
        review=json.loads((Path(__file__).with_name('fixtures')/'invesco-economic-index/russell-method-20261110.json').read_text())
        rule=CONTRACTS['indices']['russell2000-equity-members']['returnWeightContract']
        matching=[s for s in rule['historicalDocumentSets']if s['documents']==[{'sourceUrl':d['url'],'sha256':d['sha256'],'version':v}for d,v in zip(review['documents'],['v7.3, November2026','v1.2, September2026'])]]
        self.assertEqual(len(matching),1)
        self.assertEqual(matching[0]['lastSourceControlAtMost'],'2026-11-14T09:28:50.466606+00:00')
        self.assertNotEqual(rule['documents'][0]['sha256'],review['documents'][0]['sha256'])

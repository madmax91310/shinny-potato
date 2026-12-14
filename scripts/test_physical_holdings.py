"""Portfolio guards: controlled fixtures plus the issuer's full Global X CSV."""
import copy
import csv
import datetime as dt
import io
import pathlib
import json
import tempfile
import unittest
from unittest.mock import patch
from holdings_reconciliation import HoldingsSourceError
from collect_physical_holdings import (
    amundi_composition, checked_rows, collect_globalx, collect_invesco, globalx_csv, invesco_composition, vanguard_pages, vanguard_structure, vaneck_composition, vaneck_url)

NOW = dt.datetime(2026, 10, 20, tzinfo=dt.timezone.utc)
SHARE = dict(isin='IE00BK5BQT80', currency='USD', productCode=9679)


def securities():
    return [dict(isin=f'US{i:010d}', name=f'Test security {i}', weightPct=8.0) for i in range(12)]


def amundi():
    rows = [dict(compositionCharacteristics=dict(date='2026-10-16', type='EQUITY_ORDINARY',
                isin=r['isin'], name=r['name'], weight=.08), weight=.08) for r in securities()]
    rows.append(dict(compositionCharacteristics=dict(date='2026-10-16', type='CASH', weight=.04), weight=.04))
    return dict(products=[dict(productId=SHARE['isin'],
        characteristics=dict(ISIN=SHARE['isin'], CURRENCY='USD',
                             FUND_REPLICATION_METHODOLOGY='Direct(Physical)', POSITION_AS_OF_DATE='2026-10-16'),
        composition=dict(totalNumberOfInstruments=13, compositionData=rows))])


def vanguard():
    items = [dict(isin=r['isin'], securityLongDescription=r['name'], marketValuePercentage=100/12,
                  effectiveDate='2026-09-30', securityType='EQ.STOCK') for r in securities()]
    return dict(data=dict(funds=[dict(profile=dict(portId='9679', fundCurrency='USD',
            identifiers=[dict(altId='ISIN', altIdValue=SHARE['isin'])],
            etfReplicationMethodology='Physical', assetClassificationLevel1='Equity'))],
        borHoldings=[dict(holdings=dict(items=items, totalHoldings=12, lastItemKey=None))]))


class PhysicalHoldingsTest(unittest.TestCase):
    def uranium_current(self):
        return (pathlib.Path(__file__).parent/'fixtures/physical-holdings/globalx-urnu-20261028.csv').read_bytes()

    def uranium_weight(self, name, value):
        reader = csv.DictReader(io.StringIO(self.uranium_current().decode()))
        fields, rows = reader.fieldnames, list(reader)
        next(row for row in rows if row['NAME'] == name)['NET_ASSETS'] = value
        out = io.StringIO()
        writer = csv.DictWriter(out, fieldnames=fields)
        writer.writeheader(); writer.writerows(rows)
        return out.getvalue().encode()

    def settlement_book(self, change=None):
        raw=(pathlib.Path(__file__).parent/'fixtures/physical-holdings/globalx-bug-20261105.csv').read_bytes()
        if change is None:return raw
        reader=csv.DictReader(io.StringIO(raw.decode()));fields=reader.fieldnames;rows=list(reader)
        change(rows)
        stream=io.StringIO();writer=csv.DictWriter(stream,fieldnames=fields);writer.writeheader();writer.writerows(rows)
        return stream.getvalue().encode()

    def test_globalx_signed_settlement_cash_reconciles_real_monetary_book(self):
        from collect_physical_holdings import _globalx_csv
        raw=self.settlement_book();now=dt.datetime(2026,11,6,tzinfo=dt.timezone.utc)
        rows,stamp,proof=_globalx_csv(raw,now)
        self.assertEqual((len(rows),stamp),(30,'2026-11-05'))
        self.assertAlmostEqual(sum(r['weightPct']for r in rows),99.796)
        self.assertEqual(proof['netAssetsFromPublishedMarketValues'],'80576648.31')
        self.assertEqual(proof['netCashWeightPct'],.204)
        self.assertEqual(proof['publishedTotalWeightPct'],100)
        self.assertFalse(proof['normalizationApplied'])
        self.assertEqual(len(proof['cashRows']),5)
        published={r['ISIN']:float(r['NET_ASSETS'])for r in csv.DictReader(io.StringIO(raw.decode()))if r.get('ISIN')}
        self.assertEqual({r['isin']:r['weightPct']for r in rows},published)
        # The public collector retains the exact identity gate and cash proof.
        share={'isin':'IE00BMH5Y871','sourceUrl':'https://globalxetfs.eu/funds/bug/'}
        with patch('collect_physical_holdings.public_page',return_value='identity'),patch('collect_physical_holdings.globalx_page',return_value='https://globalxetfs.eu/api/funds/bug/topholdingscsv'),patch('collect_physical_holdings.download',return_value=raw):
            result=collect_globalx(share,now)
        self.assertEqual(result['settlementCashProof'],proof)
        self.assertEqual(result['rows'],rows)

    def test_globalx_settlement_exception_never_admits_unproved_or_short_securities(self):
        now=dt.datetime(2026,11,6,tzinfo=dt.timezone.utc)
        def set_pay(rows,key,value):next(r for r in rows if r['NAME']=='OTHER PAYABLE & RECEIVABLES')[key]=value
        changes=[lambda r:set_pay(r,'NAME','UNKNOWN LIABILITY'),lambda r:set_pay(r,'ISIN','US0000000001'),lambda r:set_pay(r,'SEDOL','1234567'),lambda r:set_pay(r,'TICKER','PAY'),lambda r:set_pay(r,'MARKET_VALUE',''),lambda r:set_pay(r,'MARKET_VALUE','NaN'),lambda r:set_pay(r,'MARKET_VALUE','-27000000'),lambda r:set_pay(r,'NET_ASSETS','-33.694'),lambda r:r[0].update(NET_ASSETS='-1'),lambda r:r[0].update(MARKET_VALUE='0'),lambda r:r[0].update(AS_OF_DATE='2026-11-04')]
        for i,change in enumerate(changes):
            with self.subTest(i=i),self.assertRaises(ValueError):globalx_csv(self.settlement_book(change),now)

    def test_globalx_current_uranium_original_nav_and_unknown_identities(self):
        now = NOW.replace(day=29)
        rows, stamp = globalx_csv(self.uranium_current(), now)
        self.assertEqual((len(rows), stamp), (59, '2026-10-28'))
        self.assertAlmostEqual(sum(r['weightPct'] for r in rows), 99.815)
        unknown = [r for r in rows if r['isin'] is None]
        self.assertEqual(len(unknown), 2)
        self.assertAlmostEqual(sum(r['weightPct'] for r in unknown), .004)

    def test_globalx_missing_weight_is_never_zero_or_skipped_even_for_cash(self):
        for name in ('CAMECO CORP', 'CASH', 'VERDERA ENERGY CORP', 'OTHER PAYABLE & RECEIVABLES'):
            for value in ('', '  ', None):
                with self.subTest(name=name, value=value), self.assertRaisesRegex(
                        ValueError, 'Missing Global X NET_ASSETS at CSV record .*name=' + repr(name)):
                    globalx_csv(self.uranium_weight(name, value), NOW.replace(day=29))

    def test_globalx_invalid_numeric_format_is_not_silently_accepted(self):
        for value in ('NaN', 'inf', '-inf', '15,87', '15.87%', '-1', '101'):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'Global X|physical'):
                globalx_csv(self.uranium_weight('CAMECO CORP', value), NOW.replace(day=29))

    def test_globalx_missing_published_field_has_bound_rejected_source_evidence(self):
        import hashlib
        raw=self.uranium_weight('CASH','')
        share={'isin':'IE000NDWFGA5','sourceUrl':'https://globalxetfs.eu/funds/urnu/'}
        url='https://globalxetfs.eu/api/funds/urnu/topholdingscsv'
        with patch('collect_physical_holdings.public_page',return_value='identity'), \
                patch('collect_physical_holdings.globalx_page',return_value=url), \
                patch('collect_physical_holdings.download',return_value=raw), \
                self.assertRaises(HoldingsSourceError) as caught:
            collect_globalx(share,NOW.replace(day=29))
        d=caught.exception.diagnostic
        self.assertEqual(d['subjectIsin'],share['isin'])
        self.assertEqual(d['sourceUrl'],url)
        self.assertEqual(d['sha256'],hashlib.sha256(raw).hexdigest())
        self.assertEqual(d['asOf'],'2026-10-28')
        self.assertEqual(d['checkedAt'],NOW.replace(day=29).isoformat())
        self.assertEqual(d['name'],'CASH')
        self.assertEqual(d['missingFields'],['NET_ASSETS'])
        self.assertGreater(d['recordNumber'],2)
        self.assertFalse(d['financialDataQualified'])
        self.assertFalse(d['normalizationApplied'])

    def test_globalx_current_schema_dates_totals_and_duplicates_remain_required(self):
        raw = self.uranium_current()
        for bad in (raw.replace(b'NET_ASSETS', b'WEIGHT'),
                    raw.replace(b'2026-10-28', b'2026-10-27', 1),
                    self.uranium_weight('CAMECO CORP', '0'),
                    raw.replace(b'CA65340P1062', b'CA13321L1085')):
            with self.subTest(mutation=bad[:80]), self.assertRaises(ValueError):
                globalx_csv(bad, NOW.replace(day=29))

    def test_globalx_rejected_raw_response_is_preserved_before_parsing(self):
        raw = self.uranium_weight('CAMECO CORP', '')
        with tempfile.TemporaryDirectory() as root, patch.dict('os.environ', PHYSICAL_SOURCE_PROOF_DIR=root), \
                patch('collect_physical_holdings.public_page', return_value='identity page'), \
                patch('collect_physical_holdings.globalx_page', return_value='https://globalxetfs.eu/api/funds/urnu/topholdingscsv'), \
                patch('collect_physical_holdings.download', return_value=raw):
            with self.assertRaisesRegex(ValueError, 'Missing Global X NET_ASSETS'):
                collect_globalx({'isin':'IE000NDWFGA5','sourceUrl':'https://globalxetfs.eu/funds/urnu/'}, NOW.replace(day=29))
            self.assertEqual((pathlib.Path(root)/'IE000NDWFGA5-globalx.raw').read_bytes(), raw)

    def test_globalx_failed_collection_retains_previous_then_recovers(self):
        import collect_dca_complete_holdings as collector
        from collect_physical_holdings import observation
        isin = 'IE000NDWFGA5'
        retained = {'asOf':'2026-10-26', 'checkedAt':'2026-10-27T14:45:21+00:00',
                    'rows':[{'isin':'CA13321L1085','name':'CAMECO CORP','weightPct':15.0}]}
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            files = {
                'scripts/dca-complete-holdings-sources.json': {isin:{'isin':isin,'parser':'globalx-complete'}},
                'scripts/generated-holdings-sources.json': {},
                'scripts/dca-equity-identities.json': {}, 'scripts/dca-equity-extra-identities.json': {},
                'src/data/dca-complete-holdings.json': {isin:retained,'unrelated':retained},
                'src/data/dca-holdings-status.json': {}, 'src/data/dca-security-classifications.json': {}}
            for name, content in files.items():
                path = root/name; path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(json.dumps(content))
            output = root/'report.json'
            argv = ['collect', '--only', isin, '--apply', '--output', str(output)]
            def run(raw):
                def source(share, now):
                    rows, stamp = globalx_csv(raw, now)
                    return observation(rows, stamp, 'https://globalxetfs.eu/api/funds/urnu/topholdingscsv', raw, allow_unidentified=True)
                with patch.object(collector, 'ROOT', root), patch('sys.argv', argv), \
                        patch.dict('collect_physical_holdings.COLLECTORS', {'globalx-complete':source}):
                    collector.main()
            with self.assertRaises(SystemExit):
                run(self.uranium_weight('CAMECO CORP', ''))
            self.assertEqual(json.loads((root/'src/data/dca-complete-holdings.json').read_text()), files['src/data/dca-complete-holdings.json'])
            status = json.loads((root/'src/data/dca-holdings-status.json').read_text())[isin]
            self.assertEqual((status['status'], status['asOf'], status['lastSuccessAt']), ('failed', retained['asOf'], retained['checkedAt']))
            run(self.uranium_current())
            saved = json.loads((root/'src/data/dca-complete-holdings.json').read_text())
            self.assertEqual(saved['unrelated'], retained)
            self.assertEqual(saved[isin]['asOf'], '2026-10-28')
            self.assertAlmostEqual(sum(r['weightPct'] for r in saved[isin]['rows']), 99.815)
            self.assertEqual(json.loads((root/'src/data/dca-holdings-status.json').read_text())[isin]['status'], 'validated')

    def test_uranium_unidentified_separate_lines_are_not_cash_or_listed_shares(self):
        raw=(pathlib.Path(__file__).parent/'fixtures/physical-holdings/globalx-urnu.csv').read_bytes()
        rows,stamp=globalx_csv(raw,NOW)
        self.assertEqual(stamp,'2026-10-20')
        unknown=[r for r in rows if r['isin'] is None]
        self.assertEqual(len(unknown),2)
        self.assertAlmostEqual(sum(r['weightPct']for r in unknown),.004)
        self.assertEqual(len([r for r in rows if r['name']=='VERDERA ENERGY CORP']),3)
        self.assertEqual(len({r['isin']for r in rows if r['isin']}),len(rows)-2)
    def test_globalx_actual_full_file(self):
        raw = (pathlib.Path(__file__).parent/'fixtures/physical-holdings/globalx-botz.csv').read_bytes()
        rows, stamp = globalx_csv(raw, NOW)
        self.assertEqual((len(rows), stamp), (58, '2026-10-19'))
        self.assertAlmostEqual(sum(r['weightPct'] for r in rows), 99.801)
        with self.assertRaises(ValueError):
            globalx_csv(raw.replace(b'OTHER PAYABLE & RECEIVABLES', b'UNKNOWN ASSET'), NOW)

    def test_acwi_same_workbook_and_two_same_day_allocations(self):
        from collect_dca_complete_holdings import dated_acwi_allocations, ACWI_ALTERNATE
        from unittest.mock import Mock
        share = dict(isin='IE00B44Z5B48', currency='USD')
        link = '<link rel="alternate" hreflang="en-CH" href="' + ACWI_ALTERNATE + '">'
        def fields(stamp):
            return dict(index='MSCI ACWI (All Country World Index) Index', distribution='Accumulation',
                        countries=dict(asOf=stamp, basis='fund', rows=[1]),
                        sectors=dict(asOf=stamp, basis='fund', rows=[2]))
        original = dict(asOf='2026-10-16', complete=True, identitySourceUrl='primary',
                        identitySha256='original', sourceUrl='https://www.ssga.com/f.xlsx')
        for case in ('match','missing','other-book','index','sector-date','basis','timeout','wrong-share',
                     'no-link','current','contradiction'):
            book = original.copy()
            alt = fields(book['asOf'])
            primary = fields('2026-10-15')
            fetch = Mock(return_value='alternate')
            path = '/f.xlsx'
            if case == 'missing': del alt['countries']
            if case == 'other-book': path = '/other.xlsx'
            if case == 'index': alt['index'] += ' IMI'
            if case == 'sector-date': alt['sectors']['asOf'] = '2026-10-15'
            if case == 'basis': alt['countries']['basis'] = 'index'
            if case == 'timeout': fetch.side_effect = TimeoutError()
            if case == 'current': primary = fields(book['asOf'])
            if case == 'contradiction': primary['countries']['asOf'] = '2026-10-17'
            with self.subTest(case=case), patch('collect_ssga_etf.parse_page', return_value=(alt, path)), \
                    patch('collect_ssga_etf.Inputs') as inputs, \
                    patch('collect_dca_complete_holdings.physical_ssga_page', return_value=True):
                inputs.return_value.data = {'fund-quick-info': {'attrs': {'fund-assetclass-en': {'value': 'Equity'}}}}
                dated_acwi_allocations(book, SHARE if case == 'wrong-share' else share,
                                       '' if case == 'no-link' else link, primary, NOW, fetch)
                if case == 'match':
                    self.assertEqual(book['identitySourceUrl'], ACWI_ALTERNATE)
                    for key in ('countries', 'sectors'):
                        self.assertEqual(book['compositionFacts'][key]['sha256'], book['identitySha256'])
                else:
                    self.assertNotIn('compositionFacts', book)
                    self.assertEqual(book['identitySha256'], 'original')
                self.assertEqual(fetch.call_count, int(case not in ('wrong-share','no-link','current','contradiction')))

    def test_acwi_imi_requires_its_own_link_and_accumulating_class(self):
        from collect_dca_complete_holdings import dated_acwi_allocations, ACWI_IMI_ALTERNATE
        from unittest.mock import Mock
        link = f'<link rel="alternate" hreflang="en-IT" href="{ACWI_IMI_ALTERNATE}">'
        share = dict(isin='IE00B3YLTY66', currency='USD')
        primary = dict(index='MSCI ACWI IMI (All Country World Investable Market Index) Index',
                       distribution='Thesaurierend', countries=dict(asOf='2026-10-15', rows=[1]),
                       sectors=dict(asOf='2026-10-15', rows=[2]))
        for case in ('match', 'other-language', 'distributing', 'old-sector', 'other-index'):
            book = dict(asOf='2026-10-16', complete=True, identitySourceUrl='primary',
                        identitySha256='original', sourceUrl='https://www.ssga.com/imi.xlsx')
            alt = dict(index=primary['index'], distribution='Accumulation',
                       countries=dict(asOf=book['asOf'], basis='fund', rows=[1]),
                       sectors=dict(asOf=book['asOf'], basis='fund', rows=[2]))
            if case == 'other-index': alt['index'] = 'MSCI ACWI (All Country World Index) Index'
            if case == 'distributing': alt['distribution'] = 'Distribution'
            if case == 'old-sector': alt['sectors']['asOf'] = '2026-10-15'
            page = link.replace('en-IT', 'en-CH') if case == 'other-language' else link
            fetch = Mock(return_value='alternate')
            with self.subTest(case=case), patch('collect_ssga_etf.parse_page', return_value=(alt, '/imi.xlsx')), \
                    patch('collect_ssga_etf.Inputs') as inputs, \
                    patch('collect_dca_complete_holdings.physical_ssga_page', return_value=True):
                inputs.return_value.data = {'fund-quick-info': {'attrs': {'fund-assetclass-en': {'value': 'Equity'}}}}
                dated_acwi_allocations(book, share, page, primary, NOW, fetch)
                self.assertEqual('compositionFacts' in book, case == 'match')
                if case == 'match':
                    self.assertEqual(book['identitySourceUrl'], ACWI_IMI_ALTERNATE)
                    self.assertEqual(book['sourceAttempts'][0]['primaryAsOf'], '2026-10-15')

    def test_excess_signed_weights_are_evidence_only(self):
        from collect_etf_holdings import parse_holdings
        fields = dict(asOfDate='20261015', issueName=['A', 'B', 'C'], isin=['A', '-', '-'],
                      assetClass=['Equity', 'Cash', 'FX'], countryOfRisk=['US'] * 3,
                      holdingPercent=[99, 3, -0.5])
        block = dict(dataPointsByNameMap={k: dict(value=v) for k, v in fields.items()})
        body = dict(productId=1, currencyCode='USD', componentsByNameMap=dict(
            holdings=dict(containersByNameMap=dict(all=block))))
        with self.assertRaises(HoldingsSourceError) as err:
            parse_holdings(body, dict(productId=1, currency='USD'), NOW)
        proof = err.exception.diagnostic
        self.assertEqual(proof['signedWeightPct'], 101.5)
        self.assertEqual(proof['absoluteWeightPct'], 102.5)
        self.assertEqual(proof['byClassPct']['FX'], -0.5)
        self.assertFalse(proof['financialDataQualified'])

    def test_amundi_unanimous_positions_without_header(self):
        data = amundi()
        expected = amundi_composition(data, SHARE, NOW)
        product = data['products'][0]
        facts = product['characteristics']
        del facts['POSITION_AS_OF_DATE']
        self.assertEqual(amundi_composition(data, SHARE, NOW), expected)
        for value in (None, '', 'not-a-date', '2026-10-17', '2026-10-21', '2025-01-01'):
            for target, key in [(facts, 'POSITION_AS_OF_DATE')] + [
                    (row['compositionCharacteristics'], 'date')
                    for row in product['composition']['compositionData']]:
                with self.subTest(value=value, key=key), patch.dict(target, {key: value}):
                    with self.assertRaises(ValueError):
                        amundi_composition(data, SHARE, NOW)
        del product['composition']['compositionData'][-1]['compositionCharacteristics']['date']
        with self.assertRaises(ValueError):
            amundi_composition(data, SHARE, NOW)

    def test_vanguard_structure_separates_cursor_order_and_content(self):
        pages = [vanguard()]
        old = copy.deepcopy(pages)
        proof = vanguard_structure(pages)
        self.assertEqual(old, pages)
        block = pages[0]['data']['borHoldings'][0]['holdings']
        block['lastItemKey'] = 'opaque'
        self.assertEqual(proof, vanguard_structure(pages))
        block['items'].reverse()
        changed = vanguard_structure(pages)
        self.assertNotEqual(proof['orderedRowsSha256'], changed['orderedRowsSha256'])
        self.assertEqual(proof['unorderedRowsSha256'], changed['unorderedRowsSha256'])
        block['items'][0]['sedol1'] = 'different'
        self.assertNotEqual(proof['unorderedRowsSha256'], vanguard_structure(pages)['unorderedRowsSha256'])

    def test_amundi_original_weights_and_cash(self):
        rows, stamp, excluded = amundi_composition(amundi(), SHARE, NOW)
        self.assertEqual(sum(r['weightPct'] for r in rows), 96)
        self.assertEqual(excluded, {'CASH': 4})
        self.assertEqual(stamp, '2026-10-16')

    def test_amundi_cash_payables_keep_net_nav_without_short_equities(self):
        body=amundi();composition=body['products'][0]['composition']
        positive=composition['compositionData'][-1]
        positive['weight']=positive['compositionCharacteristics']['weight']=.054
        negative=copy.deepcopy(positive)
        negative['weight']=negative['compositionCharacteristics']['weight']=-.014
        composition['compositionData'].append(negative);composition['totalNumberOfInstruments']+=1
        rows,_,excluded=amundi_composition(body,SHARE,NOW)
        self.assertAlmostEqual(sum(r['weightPct']for r in rows),96)
        self.assertAlmostEqual(excluded['CASH'],4)
        negative['compositionCharacteristics']['type']='EQUITY_ORDINARY'
        with self.assertRaises(ValueError):amundi_composition(body,SHARE,NOW)

    def test_amundi_wrong_identity_replication_count_date_weight(self):
        for field, value in [('ISIN', 'IE0000000000'), ('CURRENCY', 'EUR'),
                             ('FUND_REPLICATION_METHODOLOGY', 'Indirect(Swap)')]:
            data = amundi()
            data['products'][0]['characteristics'][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                amundi_composition(data, SHARE, NOW)
        for mutation in ('count', 'date', 'weight', 'type', 'duplicate'):
            data = amundi(); c = data['products'][0]['composition']
            first = c['compositionData'][0]['compositionCharacteristics']
            if mutation == 'count': c['totalNumberOfInstruments'] += 1
            if mutation == 'date': first['date'] = '2026-10-15'
            if mutation == 'weight': first['weight'] = float('nan')
            if mutation == 'type': first['type'] = 'UNQUALIFIED'
            if mutation == 'duplicate': first['isin'] = c['compositionData'][1]['compositionCharacteristics']['isin']
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                amundi_composition(data, SHARE, NOW)

    def test_vanguard_all_pages_required(self):
        first, last = vanguard(), vanguard()
        first['data']['borHoldings'][0]['holdings'].update(items=first['data']['borHoldings'][0]['holdings']['items'][:6], lastItemKey='page2')
        last['data']['borHoldings'][0]['holdings']['items'] = last['data']['borHoldings'][0]['holdings']['items'][6:]
        rows, stamp, _ = vanguard_pages([first, last], SHARE, NOW)
        self.assertEqual((len(rows), stamp), (12, '2026-09-30'))
        for pages in ([first], [last], [first, first], [first, last, last]):
            with self.assertRaises(ValueError): vanguard_pages(pages, SHARE, NOW)
        bad = copy.deepcopy(last)
        bad['data']['funds'][0]['profile']['identifiers'][0]['altIdValue'] = 'IE0000000000'
        with self.assertRaises(ValueError): vanguard_pages([first, bad], SHARE, NOW)

    def test_vanguard_dates_and_duplicate_securities(self):
        for mutation in ('date', 'duplicate', 'type'):
            page = vanguard(); rows = page['data']['borHoldings'][0]['holdings']['items']
            if mutation == 'date': rows[0]['effectiveDate'] = '2026-08-31'
            if mutation == 'duplicate': rows[0]['isin'] = rows[1]['isin']
            if mutation == 'type': rows[0]['securityType'] = 'UNQUALIFIED'
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                vanguard_pages([page], SHARE, NOW)

    def test_invesco_count_cash_and_rounding(self):
        body = dict(effectiveDate='2026-10-19', numberOfHoldings=12,
                    holdings=[dict(isin=r['isin'], name=r['name'], weight=8.33) for r in securities()])
        rows, _ = invesco_composition(body, NOW)
        self.assertAlmostEqual(sum(r['weightPct'] for r in rows), 99.96)
        body['holdings'].append(dict(name='Cash and/or Derivatives', weight=.04))
        self.assertEqual(len(invesco_composition(body, NOW)[0]), 12)
        body['holdings'].pop(0)
        with self.assertRaises(ValueError): invesco_composition(body, NOW)

    def test_invesco_empty_official_response_is_missing_data_not_a_complete_zero_book(self):
        raw=(pathlib.Path(__file__).parent/'fixtures/physical-holdings/invesco-empty-20261030.json').read_bytes()
        with self.assertRaises(HoldingsSourceError) as caught:invesco_composition(json.loads(raw),NOW)
        self.assertIsNone(caught.exception.diagnostic['asOf'])
        self.assertFalse(caught.exception.diagnostic['financialDataQualified'])
        for bad in [None, {'holdings':None,'numberOfHoldings':12},
                    {'holdings':{},'numberOfHoldings':12}, {'holdings':None,'numberOfHoldings':False}]:
            with self.assertRaises(ValueError) as error:invesco_composition(bad,NOW)
            self.assertNotIsInstance(error.exception,HoldingsSourceError)

    def test_invesco_bounded_recovery_and_raw_proofs_preserve_original_weights(self):
        share={'isin':'IE000716YHJ7','currency':'USD','sourceUrl':'https://www.invesco.com/exact-share.pdf'}
        empty=(pathlib.Path(__file__).parent/'fixtures/physical-holdings/invesco-empty-20261030.json').read_bytes()
        valid=json.dumps(dict(effectiveDate='2026-10-19',numberOfHoldings=12,
            holdings=[dict(isin=r['isin'],name=r['name'],weight=8.33)for r in securities()])).encode()
        identity=share['isin']+'\nReplication method Physical\nFund base currency USD'
        for next_response in [empty,valid]:
            with self.subTest(recovered=next_response==valid),tempfile.TemporaryDirectory() as directory, \
                    patch.dict('os.environ',{'PHYSICAL_SOURCE_PROOF_DIR':directory}), \
                    patch('issuer_documents.pdf_text',return_value=identity), \
                    patch('collect_physical_holdings.download',side_effect=[b'identity',empty,next_response]) as fetch, \
                    patch('collect_physical_holdings.time.sleep') as sleep:
                if next_response==empty:
                    with self.assertRaises(HoldingsSourceError) as caught:collect_invesco(share,NOW)
                    d=caught.exception.diagnostic
                    self.assertEqual(d['checkedAt'],NOW.isoformat())
                    self.assertEqual(d['subjectIsin'],share['isin'])
                    self.assertIsNone(d['asOf'])
                    attempts=d['sourceAttempts']
                else:
                    book=collect_invesco(share,NOW)
                    self.assertEqual(book['asOf'],'2026-10-19')
                    self.assertAlmostEqual(sum(r['weightPct']for r in book['rows']),99.96)
                    attempts=book['sourceAttempts']
                    self.assertEqual(attempts[-1]['status'],'validated')
                self.assertEqual(len(attempts),2)
                self.assertEqual(attempts[0]['status'],'missing-complete-fund-file')
                self.assertEqual(fetch.call_count,3)
                sleep.assert_called_once_with(2)
                self.assertEqual((pathlib.Path(directory)/(share['isin']+'-invesco-1.raw')).read_bytes(),empty)
                self.assertEqual((pathlib.Path(directory)/(share['isin']+'-invesco-2.raw')).read_bytes(),next_response)

    def test_invesco_nonempty_invalid_financial_data_is_not_retried(self):
        share={'isin':'IE000716YHJ7','currency':'USD','sourceUrl':'https://www.invesco.com/exact-share.pdf'}
        invalid=json.dumps(dict(effectiveDate='2026-10-19',numberOfHoldings=11,
            holdings=[dict(isin=r['isin'],name=r['name'],weight=8.33)for r in securities()])).encode()
        with patch('issuer_documents.pdf_text',return_value=share['isin']+'\nReplication method Physical\nFund base currency USD'), \
                patch('collect_physical_holdings.download',side_effect=[b'identity',invalid]), \
                patch('collect_physical_holdings.time.sleep') as sleep:
            with self.assertRaisesRegex(ValueError,'Truncated'):collect_invesco(share,NOW)
            sleep.assert_not_called()

    def test_invalid_and_duplicate_security_never_published(self):
        for value in (float('nan'), float('inf'), -1, True):
            rows = securities(); rows[0]['weightPct'] = value
            with self.assertRaises(ValueError): checked_rows(rows)
        rows = securities(); rows[0]['isin'] = rows[1]['isin']
        with self.assertRaises(ValueError): checked_rows(rows)

    def test_vaneck_ucits_and_us_tickers_never_interchangeable(self):
        body = json.loads((pathlib.Path(__file__).parent/'fixtures/physical-holdings/vaneck-ucits.json').read_text())
        rows, stamp, excluded = vaneck_composition(body, {'apiTicker': 'UCTSMH'}, NOW)
        self.assertEqual((len(rows), stamp, excluded), (25, '2026-10-19', {'Cash': .02}))
        self.assertAlmostEqual(sum(r['weightPct'] for r in rows), 99.98)
        with self.assertRaises(ValueError): vaneck_composition(body, {'apiTicker': 'SMH'}, NOW)
        body['data']['Holdings'][0]['ISIN'] = ''
        self.assertIsNone(vaneck_composition(body, {'apiTicker': 'UCTSMH'}, NOW)[0][0]['isin'])
        body['data']['Holdings'][0]['ISIN'] = 'WRONG'
        with self.assertRaises(ValueError): vaneck_composition(body, {'apiTicker': 'UCTSMH'}, NOW)
        body['data']['Holdings'].pop(0)
        with self.assertRaises(ValueError): vaneck_composition(body, {'apiTicker': 'UCTSMH'}, NOW)
        page = '<span data-value="IE00BMC38736"></span><ve-fundticker>UCTSMH</ve-fundticker><ve-country>uk</ve-country><ve-language>en</ve-language><section id="holdings"><ve-holdingsblock data-blockid="194732" data-pageid="233164"></ve-holdingsblock></section>'
        share = dict(isin='IE00BMC38736', apiTicker='UCTSMH')
        self.assertIn('ticker=UCTSMH', vaneck_url(page, share))
        with self.assertRaises(ValueError): vaneck_url(page.replace('UCTSMH', 'SMH'), share)

    def test_vanguard_distinct_listings_aggregate_exact_isin(self):
        page = vanguard()
        items = page['data']['borHoldings'][0]['holdings']['items']
        for index, item in enumerate(items): item['sedol1'] = str(index).zfill(7)
        items[1]['isin'] = items[0]['isin']
        rows, _, _ = vanguard_pages([page], SHARE, NOW)
        self.assertEqual(len(rows), 11)
        self.assertAlmostEqual(rows[0]['weightPct'], 200/12)
        items[1]['sedol1'] = items[0]['sedol1']
        with self.assertRaises(ValueError): vanguard_pages([page], SHARE, NOW)




# Current official13November fixture: known positions never certify the unvalued FX.
"""Real unvalued FX fixture: renew known positions without admitting full overlap."""
import copy, csv, datetime as dt, hashlib, io, json, pathlib, tempfile, unittest
from unittest.mock import patch
from collect_physical_holdings import collect_globalx, globalx_csv
from observation_status import holdings_status
from producer_report_contract import _complete_holdings_results
GX_ROOT = pathlib.Path(__file__).resolve().parents[1]
GX_NOW = dt.datetime(2026, 11, 16, 15, tzinfo=dt.timezone.utc)
GX_ISIN = 'IE000NDWFGA5'
GX_URL = 'https://globalxetfs.eu/api/funds/urnu/topholdingscsv'
GX_SHARE = {'isin': GX_ISIN, 'currency': 'USD', 'parser': 'globalx-complete', 'sourceUrl': 'https://globalxetfs.eu/funds/urnu/'}
GX_RAW = (GX_ROOT / 'scripts/fixtures/physical-holdings/globalx-urnu-20261113-unvalued-fx.csv').read_bytes()

def mutate(change):
    reader = csv.DictReader(io.StringIO(GX_RAW.decode('utf-8-sig')))
    rows = list(reader)
    change(rows)
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=reader.fieldnames)
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue().encode()

def source(raw=GX_RAW, share=GX_SHARE):
    with patch('collect_physical_holdings.public_page', return_value='Exact identity is checked by the separate page contract'), patch('collect_physical_holdings.globalx_page', return_value=GX_URL), patch('collect_physical_holdings.download', return_value=raw):
        return collect_globalx(share, GX_NOW)

class PartialGlobalX(unittest.TestCase):

    def test_real_source_preserves_every_published_position_and_unknown_value(self):
        h = source()
        p = h['partialSourceProof']
        rows = [r for r in csv.DictReader(io.StringIO(GX_RAW.decode())) if r.get('NAME')]
        self.assertFalse(h['complete'])
        self.assertTrue(h['sourcePartial'])
        self.assertEqual(h['asOf'], '2026-11-13')
        self.assertEqual(p['publishedPositions'], rows)
        self.assertEqual(p['sourceRowCount'], 70)
        self.assertEqual(p['sha256'], hashlib.sha256(GX_RAW).hexdigest())
        self.assertFalse(p['normalizationApplied'])
        self.assertFalse(p['financialDataQualified'])
        self.assertTrue(p['knownSecurityWeightsQualified'])
        self.assertEqual(len(p['unvaluedPositions']), 1)
        self.assertIsNone(p['unvaluedPositions'][0]['weightPct'])
        self.assertIsNone(p['unvaluedPositions'][0]['marketValue'])
        self.assertEqual(p['unvaluedPositions'][0]['published']['SHARES_HELD'], '-10676.5')
        self.assertEqual([r['weightPct'] for r in p['valuedFxPositions']], [0])
        expected = [r for r in rows if r['ISIN'] or r['NAME'] == 'VERDERA ENERGY CORP']
        self.assertEqual([(r['name'], r['weightPct']) for r in h['rows']], [(r['NAME'], float(r['NET_ASSETS'])) for r in expected if float(r['NET_ASSETS']) > 0])
        self.assertAlmostEqual(sum((r['weightPct'] for r in h['rows'])), 99.819)
        self.assertEqual(len([r for r in h['rows'] if r['isin'] is None]), 2)
        with self.assertRaisesRegex(ValueError, 'Missing Global X NET_ASSETS'):
            globalx_csv(GX_RAW, GX_NOW)

    def test_no_fallback_for_other_share_currency_or_unqualified_missing_field(self):
        for share in [{**GX_SHARE, 'isin': 'IE00BM8R0J59'}, {**GX_SHARE, 'currency': 'EUR'}]:
            with self.subTest(share=share), self.assertRaises(ValueError):
                source(share=share)
        for name in ['CAMECO CORP', 'CASH', 'VERDERA ENERGY CORP']:
            raw = mutate(lambda rows: next((r for r in rows if r['NAME'] == name)).__setitem__('NET_ASSETS', ''))
            with self.subTest(name=name), self.assertRaises(ValueError):
                source(raw)

    def test_schema_dates_identity_weights_and_unexpected_fx_remain_guarded(self):
        bad = [GX_RAW.replace(b'NET_ASSETS', b'WEIGHT'), GX_RAW.replace(b'2026-11-13', b'2026-11-12', 1), GX_RAW.replace(b'CURRENCY CONTRACT - ZAR', b'CURRENCY CONTRACT - EUR')]
        for value in ['NaN', '-1', '101', '15,3']:
            bad.append(mutate(lambda rows: next((r for r in rows if r['NAME'] == 'CAMECO CORP')).__setitem__('NET_ASSETS', value)))
        for raw in bad:
            with self.subTest(raw=raw[:50]), self.assertRaises(ValueError):
                source(raw)

    def test_usd_contract_without_weight_is_classified_as_partial_only(self):
        raw = GX_RAW.replace(b'CURRENCY CONTRACT - ZAR', b'CURRENCY CONTRACT - USD')
        with patch('collect_physical_holdings.public_page', return_value='identity'), \
                patch('collect_physical_holdings.globalx_page', return_value=GX_URL), \
                patch('collect_physical_holdings.download', return_value=raw):
            h = collect_globalx({'isin': GX_ISIN, 'currency': 'USD', 'sourceUrl': GX_URL}, GX_NOW)
        self.assertFalse(h['complete'])
        self.assertIsNone(h['unvaluedPositions'][0]['weightPct'])
        self.assertEqual(h['unvaluedPositions'][0]['published']['NAME'], 'CURRENCY CONTRACT - USD')
        self.assertEqual(h['partialSourceProof']['knownSecurityRows'], len(h['rows']))
        with self.assertRaises(HoldingsSourceError):
            globalx_csv(raw, GX_NOW)

    def test_partial_source_clock_does_not_renew_complete_success_even_on_next_failure(self):
        old = {'lastSuccessAt': '2026-11-11T07:00:00+00:00', 'status': 'failed'}
        h = source()
        status = holdings_status(old, {'checkedAt': old['lastSuccessAt']}, h, h['partialSourceError'], GX_NOW)
        self.assertEqual(status['lastSuccessAt'], old['lastSuccessAt'])
        self.assertEqual(status['lastPartialSuccessAt'], GX_NOW.isoformat())
        self.assertEqual(status['status'], 'failed')
        later = holdings_status(status, {**h, 'checkedAt': GX_NOW.isoformat()}, None, 'network failure', GX_NOW + dt.timedelta(days=1))
        self.assertEqual(later['lastSuccessAt'], old['lastSuccessAt'])
        self.assertEqual(later['lastPartialSuccessAt'], GX_NOW.isoformat())
        repaired = holdings_status(later, h, {'complete': True, 'asOf': '2026-11-16'}, None, GX_NOW + dt.timedelta(days=1))
        self.assertEqual(repaired['status'], 'validated')
        self.assertEqual(repaired['lastSuccessAt'], (GX_NOW + dt.timedelta(days=1)).isoformat())

    def test_ordinary_main_publishes_only_partial_record_and_keeps_full_incident(self):
        import collect_dca_complete_holdings as c
        old = {'asOf': '2026-11-11', 'checkedAt': '2026-11-11T07:00:00+00:00', 'complete': True, 'rows': [{'isin': None, 'name': 'Unidentified share class', 'weightPct': 0.004}]}
        for fully_identified in [False, True]:
            with self.subTest(fully_identified=fully_identified), tempfile.TemporaryDirectory() as directory:
                root = pathlib.Path(directory)
                prior = copy.deepcopy(old)
                if fully_identified:
                    prior['rows'] = [{'isin': 'US0378331005', 'name': 'Apple', 'weightPct': 100}]
                files = {'scripts/dca-complete-holdings-sources.json': {GX_ISIN: GX_SHARE}, 'scripts/generated-holdings-sources.json': {}, 'scripts/dca-equity-identities.json': {}, 'scripts/dca-equity-extra-identities.json': {}, 'src/data/dca-complete-holdings.json': {GX_ISIN: prior, 'unrelated': prior}, 'src/data/dca-holdings-status.json': {GX_ISIN: {'status': 'validated', 'lastSuccessAt': old['checkedAt']}}, 'src/data/dca-security-classifications.json': {}}
                for name, d in files.items():
                    p = root / name
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.write_text(json.dumps(d))
                with patch.object(c, 'ROOT', root), patch('sys.argv', ['collect', '--apply', '--only', GX_ISIN, '--output', str(root / 'report.json')]), patch.dict('collect_physical_holdings.COLLECTORS', {'globalx-complete': lambda share, now: source()}), self.assertRaises(SystemExit):
                    c.main()
                stored = json.loads((root / 'src/data/dca-complete-holdings.json').read_text())
                report = json.loads((root / 'report.json').read_text())
                status = json.loads((root / 'src/data/dca-holdings-status.json').read_text())[GX_ISIN]
                self.assertEqual(stored['unrelated'], prior)
                self.assertEqual(status['lastSuccessAt'], old['checkedAt'])
                self.assertEqual(status['status'], 'failed')
                self.assertEqual(report['successes'], [])
                self.assertEqual(len(_complete_holdings_results(report)['errors']), 1)
                if fully_identified:
                    self.assertEqual(stored[GX_ISIN], prior)
                    self.assertEqual(report['updated'], [])
                else:
                    self.assertFalse(stored[GX_ISIN]['complete'])
                    self.assertEqual(stored[GX_ISIN]['asOf'], '2026-11-13')
                    self.assertEqual(report['updated'], [GX_ISIN])
                    self.assertEqual(report['observations'][GX_ISIN]['partialSourceProof']['sourceRowCount'], 70)



    def test_repaired_fx_needs_complete_independent_monetary_reconciliation(self):
        from decimal import Decimal, ROUND_HALF_UP
        def repaired(rows):
            positions=[r for r in rows if r.get('NAME')]
            first=positions[0]
            self.assertEqual(first['NAME'],'CURRENCY CONTRACT - ZAR')
            first['MARKET_VALUE']='0'
            nav=sum(Decimal(r['MARKET_VALUE']) for r in positions)
            for row in positions:
                row['NET_ASSETS']=str((Decimal(row['MARKET_VALUE'])/nav*100).quantize(Decimal('.001'),rounding=ROUND_HALF_UP))
        raw=mutate(repaired)
        h=source(raw)
        self.assertTrue(h['complete'])
        self.assertNotIn('sourcePartial',h)
        self.assertEqual(len(h['settlementCashProof']['valuedFxPositions']),2)
        self.assertTrue(all(r['weightPct']==0 for r in h['settlementCashProof']['valuedFxPositions']))
        reader=csv.DictReader(io.StringIO(raw.decode()));rows=list(reader)
        equities=[r for r in rows if r.get('ISIN') and float(r['NET_ASSETS'])>2][:2]
        equities[0]['NET_ASSETS']=str(Decimal(equities[0]['NET_ASSETS'])+Decimal('.01'))
        equities[1]['NET_ASSETS']=str(Decimal(equities[1]['NET_ASSETS'])-Decimal('.01'))
        out=io.StringIO();writer=csv.DictWriter(out,fieldnames=reader.fieldnames);writer.writeheader();writer.writerows(rows)
        with self.assertRaisesRegex(ValueError,'monetary/weight units disagree'):source(out.getvalue().encode())

if __name__ == '__main__':
    unittest.main()

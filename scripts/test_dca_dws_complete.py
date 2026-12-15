"""Complete DWS lists must retain all securities and reject fund look-through."""
import copy
import datetime as dt
import json
import unittest
from pathlib import Path
from collect_dca_complete_holdings import attach_composition
from collect_dws_etf import parse_holdings

class CompleteDws(unittest.TestCase):
    def test_complete_securities_preserve_editorial_top_ten(self):
        body = json.loads((Path(__file__).parent/'fixtures/official-documents/dws-physical-holdings.json').read_text())
        qualified={'IE00BYQNZ507':{'isin':'IE00BYQNZ507','kind':'non-equity-money-market-fund',
            'sha256':'a'*64,'sourceUrl':'https://download.dws.com/qualification','asOf':'2026-02-16','checkedAt':'2026-10-16T00:00:00Z'}}
        result = parse_holdings(body, {'isin':'IE00BM67HK77'}, dt.datetime(2026,10,16,tzinfo=dt.timezone.utc), 'https://etf.dws.com/api/pdp/en-gb/etf/IE00BM67HK77/holdings', complete=True,non_equity_funds=qualified)
        full = result['completeHoldings']
        self.assertTrue(full['complete'])
        self.assertGreater(len(full['rows']),10)
        self.assertEqual(len(result['holdings']['rows']),10)
        self.assertGreater(sum(r['weightPct'] for r in full['rows']),99.5)
        self.assertEqual(full['asOf'],result['holdings']['asOf'])
        self.assertNotIn('IE00BYQNZ507',[r['isin'] for r in full['rows']])
        newer_sectors = {**result, 'sectors': {**result['sectors'], 'asOf': '2026-10-16'}}
        self.assertNotIn('compositionFacts', attach_composition(copy.deepcopy(full), newer_sectors,
                         'same-dws-holdings-payload-allocations', full['sourceUrl'], full['sha256']))
        bound = attach_composition(copy.deepcopy(full), result, 'same-dws-holdings-payload-allocations',
                                   full['sourceUrl'], full['sha256'])['compositionFacts']
        for field in ('countries', 'sectors'):
            self.assertEqual(bound[field]['asOf'], full['asOf'])
            self.assertEqual(bound[field]['sha256'], full['sha256'])
            self.assertEqual(bound[field]['rows'], result[field]['rows'])
        bad=copy.deepcopy(body)
        bad['tables'][0]['values'][0]['column_5']['value']='Mutual Fund'
        with self.assertRaises(ValueError):
            parse_holdings(bad, {'isin':'IE00BM67HK77'}, dt.datetime(2026,10,16,tzinfo=dt.timezone.utc), 'https://etf.dws.com/source', complete=True)

    def test_signed_axes_are_bound_to_single_collection(self):
        from verify_dca_signed import verify
        from unittest.mock import patch
        isin = 'IE00BM67HK77'
        url = f'https://etf.dws.com/api/pdp/en-gb/etf/{isin}/holdings'
        now = dt.datetime(2026, 10, 16, tzinfo=dt.timezone.utc)
        body = json.loads((Path(__file__).parent/'fixtures/official-documents/dws-physical-holdings.json').read_text())
        for row in body['tables'][0]['values']:
            if row['column_5']['value'] in ('Cash', 'Future'):
                row['column_1']['sortValue'] = 0
        body['tables'][0]['values'][-1]['column_1']['sortValue'] = -0.1
        tables = parse_holdings(body, {'isin': isin}, now, url)
        funds = {isin: {'provider': 'DWS', **tables}}
        documents = {url: json.dumps(body)}
        with patch('verify_dca_signed.get_text', side_effect=AssertionError('second fetch')):
            first = verify(funds, now, documents=documents)
            self.assertEqual(set(first[isin]), {'countries','sectors'})
            self.assertEqual(first, verify(funds, now, documents=documents))
            with self.assertRaises(ValueError):
                verify(funds, now, documents={})
            for key in ('columns', 'values'):
                damaged = copy.deepcopy(body)
                damaged['tables'][0][key].pop(0)
                with self.assertRaises(ValueError):
                    verify(funds, now, documents={url: json.dumps(damaged)})
            self.assertEqual(first, verify(funds, now, documents=documents))

    def test_revision_never_replaces_same_date_classification(self):
        from refresh_additional_etf import check_dws_revision
        for axis in ('countries', 'sectors'):
            a = {axis: {'asOf': '2026-12-14', 'rows': [
                {'name': 'A', 'weightPct': 60}, {'name': 'B', 'weightPct': 40}]}}
            b = copy.deepcopy(a)
            b[axis]['rows'].reverse()
            check_dws_revision(a, b)
            b[axis]['rows'][0]['name'] = 'C'
            with self.assertRaisesRegex(ValueError, 'revised'):
                check_dws_revision(a, b)
            b[axis]['asOf'] = '2026-12-15'
            check_dws_revision(a, b)

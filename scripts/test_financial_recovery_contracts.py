"""Offline cross-producer regressions. Use authentic sources, never a live endpoint."""
import copy
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest

from bitcoin_archive import verify_closed_history, SERIES, SNAPSHOT, UTC
from update_bitcoin_monthly import apply
from holding_fingerprint import economic_sha
from collect_qualified_exposures import holdings_sectors
from collect_etf_pilot import source_date

ROOT = Path(__file__).resolve().parents[1]


class Recovery(unittest.TestCase):
    def test_closed_bitcoin_seed_and_expiry(self):
        series = json.loads((ROOT / SERIES).read_bytes())
        proof = json.loads((ROOT / SNAPSHOT).read_bytes())
        now = dt.datetime.fromisoformat(series['checkedAt']).replace(tzinfo=UTC)
        self.assertTrue(verify_closed_history(series, proof, now))
        self.assertFalse(verify_closed_history(series, proof, now+dt.timedelta(days=32)))
        for key in ('currency','method','periodEnd','symbol'):
            with self.assertRaises(ValueError):
                verify_closed_history({**series,key:'wrong'},proof,now)
        for field in ('date','price'):
            wrong = copy.deepcopy(proof)
            wrong['lastDailyCloses'][-1][field] = 0
            with self.assertRaises(ValueError):
                verify_closed_history(series, wrong, now)
        with tempfile.TemporaryDirectory() as d:
            out = Path(d)/'history'
            out.write_bytes((ROOT/SERIES).read_bytes())
            self.assertFalse(apply(proof,out))
            wrong = copy.deepcopy(proof)
            wrong['points'][0][1] += 1
            with self.assertRaises(ValueError):
                apply(wrong,out)
            self.assertEqual(out.read_bytes(),(ROOT/SERIES).read_bytes())

    def test_content_separate_from_envelope(self):
        books = json.loads((ROOT/'src/data/dca-complete-holdings.json').read_bytes())
        isin = 'IE0003R87OG3'
        x = books[isin]
        signature = economic_sha(isin,x)
        self.assertEqual(signature,economic_sha(isin,{**x,'checkedAt':'older','sha256':'different','rows':x['rows'][::-1]}))
        for key in ('basis','asOf','scope','currency'):
            self.assertNotEqual(signature,economic_sha(isin,{**x,key:'other'}))
        altered = copy.deepcopy(x)
        altered['rows'][0]['weightPct'] += .001
        altered['rows'][1]['weightPct'] -= .001
        self.assertNotEqual(signature,economic_sha(isin,altered))
        self.assertNotEqual(signature,economic_sha(isin,{**x,'rows':x['rows']+[x['rows'][0]]}))

    def test_economic_date_and_truncated_cash_classification(self):
        for date in (None, '', '2026111'):
            with self.assertRaises(ValueError):
                source_date(date,dt.datetime(2026,12,14,tzinfo=UTC))
        points = {'sectorName':{'value':['A','B']},'holdingPercent':{'value':[99,1]},'assetClass':{'value':['Equity']}}
        book = {'componentsByNameMap':{'holdings':{'containersByNameMap':{'all':{'dataPointsByNameMap':points}}}}}
        with self.assertRaisesRegex(ValueError,'Truncated'):
            holdings_sectors(book,'2026-12-10')

    def test_partial_pr_records_all_refusals_before_failing(self):
        y = (ROOT/'.github/workflows/update-qualified-exposures.yml').read_text()
        guard = y.split('Require all PR collectors')[1].split('Validate collected observations')[0]
        self.assertIn("always() && github.event_name == 'pull_request'",guard)
        self.assertIn('exit 1',guard)
        for key in ('collect','equities','sleeves','holdings','underliers','identifiers'):
            self.assertIn(f"steps.{key}.outcome != 'success'",guard)
            self.assertIn(f"steps.{key}.outcome == 'failure'",y)
        self.assertLess(y.index('dca-complete-holdings.json'),y.index('Require all PR collectors'))
        self.assertIn("needs.refresh.outputs.collection_failed == 'true'",y)

    def test_removed_actor_page_does_not_refresh_terms(self):
        from urllib.error import HTTPError
        from collect_presentation_actors import refresh

        def removed(today):
            raise HTTPError('https://example.invalid/', 404, 'Not Found', {}, None)

        old = {'france-valley': {'checkedAt': '2026-12-01'}}
        retained, report = refresh(old, {'france-valley': removed}, dt.date(2026, 12, 14))
        self.assertEqual(retained['france-valley']['checkedAt'], '2026-12-01')
        failure, = report['observations']
        self.assertEqual(failure['status'], 'failure')
        self.assertIn('404', failure['reason'])

    def test_partial_lifestrategy_is_not_full_renewal(self):
        from observation_status import holdings_status
        now = dt.date(2026, 12, 14)
        status = holdings_status({}, {'checkedAt': '2026-12-01'},
                                 {'isin': 'IE000NDWFGA5', 'sourcePartial': True}, None, now)
        self.assertEqual(status['status'], 'failed')
        self.assertEqual(status['lastSuccessAt'], '2026-12-01')
        self.assertEqual(status['lastPartialSuccessAt'], now.isoformat())

    def test_pea_incidents_do_not_cancel_each_other(self):
        from metadata_incidents import report_incidents
        records = [{'id': isin, 'field': 'pea', 'error': cause}
                   for isin, cause in [('IE0003R87OG3', 'missing'), ('IE00B0M62S72', 'conflict')]]
        self.assertEqual(len(report_incidents(records * 2)), 2)

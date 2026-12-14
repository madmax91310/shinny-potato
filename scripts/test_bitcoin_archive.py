"""Offline cross-producer regressions. Use authentic sources, never a live endpoint."""
import copy
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest

from bitcoin_archive import verify_closed_history, SERIES, SNAPSHOT, UTC
from update_bitcoin_monthly import apply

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

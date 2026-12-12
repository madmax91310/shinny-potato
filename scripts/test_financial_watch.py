import datetime as dt
import unittest
from unittest.mock import patch
import financial_watch as watch


class Watch(unittest.TestCase):
    def test_strict_clock_and_weekend(self):
        now = dt.datetime(2026,12,12,12,tzinfo=dt.timezone.utc)
        levels = {str(n):dict(asOf=(now.date()+dt.timedelta(days=n-7)).isoformat(), maxAgeDays=7)
                  for n in (0,1,2,3,7,8,14,15)}
        self.assertEqual(list(map(len,watch.deadlines({},levels,now))),[1,2,2,2])
        self.assertEqual(watch.deadlines({},levels,now)[0][0][2], 'level:0')

    def test_capture_is_not_publication(self):
        for staged,current,public,expected in [
                ('new','old','old','Capture différente'), ('new','new',None,'Publication non'),
                ('new','new','old','Enregistré'), ('new','new','new','Publié')]:
            self.assertTrue(watch.compare(staged,current,public).startswith(expected))

    def test_no_candidate_code_or_unrelated_branch(self):
        path='src/data/anniversary-levels.json'
        with patch.object(watch,'git',side_effect=[
                'aaa refs/heads/finance-candidates/publication\nbbb refs/heads/finance-candidates/other',
                '', '100644 blob newer\t'+path+'\n100755 blob invalid\tscripts/unknown.py','old']) as calls:
            self.assertIn('Capture différente',watch.checkpoints({'files':{path:'old'}})[0])
            self.assertNotIn('other',repr(calls.call_args_list))
            self.assertNotIn('checkout',repr(calls.call_args_list))

class Producers(unittest.TestCase):
    def test_only_archive_is_enabled_by_default(self):
        from pathlib import Path
        workflows = list(Path('.github/workflows').glob('*.yml'))
        for family in watch.SCOPE:
            run = 'run: python3 scripts/financial_candidates.py ' + family + '\n'
            matches = [p.read_text().split(run)[0][-460:] for p in workflows if run in p.read_text()]
            self.assertEqual(len(matches), 1, family)
            for guard in ("github.ref == 'refs/heads/master'", "github.event_name != 'pull_request'",
                          "(vars.FINANCIAL_CANDIDATES == '' || vars.FINANCIAL_CANDIDATES == 'true')"):
                self.assertIn(guard, matches[0])
            self.assertNotIn("RECOVER_EQUITY_CLOSES: true", matches[0])

class ExposureCapture(unittest.TestCase):
    def test_partial_exposure_is_saved_before_global_validation(self):
        from pathlib import Path
        text = Path('.github/workflows/update-exposure-expansion.yml').read_text()
        capture = text.index('run: python3 scripts/financial_candidates.py exposure-expansion')
        self.assertLess(text.index('collect_exposure_expansion.py --apply'), capture)
        self.assertLess(capture, text.index('bash scripts/validate-exposure-publication.sh validate'))
        self.assertIn('candidate_status: ${{ steps.candidates.outcome }}', text)
        self.assertIn("needs.refresh.outputs.collection_failed == 'true'", text)
        self.assertEqual(watch.SCOPE['exposure-expansion'], ['exposure-etf-expansion-records'])

class PublicArchive(unittest.TestCase):
    def test_explicit_switches_and_exclusions(self):
        from financial_candidates import public_payload, encode
        from pathlib import Path
        for path in Path('.github/workflows').glob('*.yml'):
            text = path.read_text()
            if 'python3 scripts/financial_candidates.py ' in text:
                self.assertIn("FINANCIAL_CANDIDATES: 'true'", text)
                self.assertIn("env.FINANCIAL_CANDIDATES == 'true'", text)
                self.assertIn("RECOVER_EQUITY_CLOSES: 'false'", text)
                self.assertNotIn('vars.RECOVER_EQUITY_CLOSES', text)
        for obj in ({}, [], {'password':'test'}, {'url':'https://example.org/?sig=test'},
                    {'rawResponse':'test'}, {'contact':'test@example.org'}):
            with self.assertRaises(ValueError):
                public_payload(encode(obj))
        self.assertFalse(public_payload(encode({'path':'DownloadConstituentsWeights'})))
        self.assertTrue(public_payload(encode({'asOf':'2026-12-10'})))

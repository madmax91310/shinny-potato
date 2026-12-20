import datetime as dt
import json
import unittest
from pathlib import Path
import pages_financial_gate as gate


class FinalGate(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026,12,12,12,tzinfo=gate.UTC)
        self.info = dict(sha='a'*40, dataSha='b'*40, builtAt=self.now.isoformat())
        self.levels = {k:dict(asOf='2026-12-06',maxAgeDays=7) for k in
            ['eq','etfLU1737652823Nav','etfCH0454664001Nav','nasdaq100']}
        self.record = dict(checkedAt='2026-12-12', rows=[
            dict(id='IE00BZ048462',field='performance',state='current')])

    def check(self, now, wrong=False):
        encode=lambda x:json.dumps(x).encode()
        src={'src/data/'+k+'.json':encode(v) for k,v in {
            'anniversary-levels':self.levels,'non-bond-levels':{},
            'global-equities':[{'id':'eq'}],'freshness-policy':{}}.items()}
        coverage=encode(self.record)
        hashes={k:gate.blob(v) for k,v in src.items()}
        hashes['public/data/asset-field-coverage.json']=gate.blob(coverage)
        if wrong:
            src['src/data/anniversary-levels.json']+=b' '
        gate.validate({'build-info.json':encode(self.info),
            'data/asset-field-coverage.json':coverage,
            'data/publication-manifest.json':encode({'files':hashes})},'a'*40,'b'*40,now,src.__getitem__)

    def test_exact_snapshot(self):
        self.check(self.now)
        with self.assertRaisesRegex(ValueError,'Unsealed'):
            self.check(self.now,True)
        self.info['dataSha']='c'*40
        with self.assertRaisesRegex(ValueError,'revision'):
            self.check(self.now)

    def test_midnight_and_outage(self):
        for days in (1,7,30,91,183):
            with self.assertRaises(ValueError):
                self.check(self.now+days*gate.DAY)
        self.record['checkedAt']='2026-12-13'
        with self.assertRaisesRegex(ValueError,'expired'):
            self.check(self.now+gate.DAY)
        self.record['checkedAt']='2027-01-01'
        with self.assertRaisesRegex(ValueError,'rollover'):
            self.check(dt.datetime(2027,1,1,tzinfo=gate.UTC))

    def test_missing_and_overdue(self):
        self.record['rows'][0]['state']='check-overdue'
        with self.assertRaisesRegex(ValueError,'FLOT'):
            self.check(self.now)
        del self.levels['eq']
        with self.assertRaisesRegex(ValueError,'Missing priority'):
            self.check(self.now)

    def test_same_job_validates_the_uploaded_file_without_remote_race(self):
        for workflow, step in [('publish-validated-data','pages_artifact'),
                               ('deploy-pages','current_data_artifact')]:
            text = Path('.github/workflows/'+workflow+'.yml').read_text()
            block = text.split('id: '+step+'\n',1)[1].split('python3 scripts/pages_financial_gate.py',1)
            self.assertIn('steps.'+step+'.outputs.artifact_id',block[0])
            self.assertIn('test -n "$UPLOADED_ID"',block[0])
            if workflow == 'publish-validated-data':
                self.assertNotIn('download-artifact',block[0])
                self.assertTrue(block[1].startswith(' "$RUNNER_TEMP/artifact.tar"'))
            else:
                self.assertIn("if: steps.data.outputs.refresh != 'true'",block[0])
                self.assertIn('archive="$RUNNER_TEMP/artifact.tar"',block[0])
                self.assertIn('archive="$RUNNER_TEMP/financial-artifact/artifact.tar"',block[0])

    def test_isolated_static_build_and_corrupt_bundle(self):
        import hashlib
        encode = lambda x: json.dumps(x).encode()
        levels = json.loads(Path('src/data/anniversary-levels.json').read_bytes())
        key = 'etfLU1737652823Nav'
        # A rebuilt site with a historical NAV, never a new NAV observation.
        now = max(dt.datetime.fromisoformat(r['checkedAt']) for r in levels.values()
                  if r.get('checkedAt') and '+' in r['checkedAt']) + 10*gate.DAY
        self.record['checkedAt'] = now.date().isoformat()
        self.info['builtAt'] = now.isoformat()
        raw = encode(self.record)
        paths = ['global-equities','freshness-policy','anniversary-levels','non-bond-levels']
        src = {'src/data/'+k+'.json': Path('src/data/'+k+'.json').read_bytes() for k in paths}
        hashes = {k:gate.blob(v) for k,v in src.items()}
        hashes['public/data/asset-field-coverage.json'] = gate.blob(raw)
        bundle = {'index.html':'a'*64, 'assets/code.js':'b'*64}
        files = {'build-info.json':encode(self.info), 'data/asset-field-coverage.json':raw,
                 'data/publication-manifest.json':encode({'files':hashes}), 'bundle':bundle}
        def verify():
            return gate.validate(files, 'a'*40, 'b'*40, now, src.__getitem__)
        with self.assertRaisesRegex(ValueError, 'expired'):
            verify()
        files['anniversary-clock.json'] = encode(dict(version=1, files=bundle,
            levels=hashlib.sha256(src['src/data/anniversary-levels.json']).hexdigest()))
        # Verify the simulated alert without emitting a live Actions annotation.
        import contextlib
        import io
        with contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertIn(key, verify())
        self.assertIn('::warning::Automatic anniversaries suspended:', output.getvalue())
        self.assertIn(key, output.getvalue())
        # The complete registry remains sealed, including unrelated ETFs.
        clock = json.loads(files['anniversary-clock.json'])
        registry = 'src/data/automated-etf.json'
        original = Path(registry).read_bytes()
        clock['annual'] = {'registry': hashlib.sha256(original).hexdigest()}
        files['anniversary-clock.json'] = encode(clock)
        for isin in (gate.FLOT, 'LU2970735911'):
            altered = json.loads(original)
            altered[isin]['holdings']['rows'][0]['isin'] = 'altered'
            src[registry] = encode(altered)
            with self.assertRaisesRegex(ValueError, 'FLOT registry changed'):
                verify()
        bundle['assets/code.js'] = 'c'*64
        with self.assertRaisesRegex(ValueError, 'runtime seal'):
            verify()
        bundle['assets/code.js'] = 'b'*64
        with self.assertRaisesRegex(ValueError, 'Wrong NAV'):
            gate.check_identity(key, dict(levels[key], currency='USD'), {}, now)

    def test_calendar_outage_does_not_hide_real_alerts(self):
        import contextlib
        import io
        records = json.loads(Path('src/data/automated-etf.json').read_bytes())
        perf = records[gate.FLOT]['performance']
        policy = json.loads(Path('src/data/freshness-policy.json').read_bytes())['fields']['etf.performance']
        seal = dict(isin=gate.FLOT, path='sheet', digest='x', historicalOnly=True)
        row = dict(id=gate.FLOT,field='performance',present=True,sourceUrl=perf['sourceUrl'],
                   checkedAt=perf['checkedAt'],asOf=perf['asOf'][:4],state='current')
        edge = dt.datetime.fromisoformat(perf['checkedAt']).replace(tzinfo=gate.UTC) + (policy['checkDays']+1)*gate.DAY
        def scope(now):
            return gate.annual_scope([row],now,seal,lambda _:records,{'sheet':'x'},policy)
        self.assertFalse(scope(edge-dt.timedelta(microseconds=1)))
        with self.assertRaisesRegex(ValueError,'not isolated'):
            scope(edge)
        row['state']='check-overdue'
        self.assertTrue(scope(edge))
        self.assertTrue(scope(edge+dt.timedelta(milliseconds=1)))
        seal['historicalOnly']=False
        with self.assertRaisesRegex(ValueError,'not isolated'):
            scope(edge)
        seal['historicalOnly']=True
        perf['yearEvidence']['2025']['sha256']='damaged'
        with self.assertRaisesRegex(ValueError,'evidence'):
            scope(edge)
        # Production must still issue an annotation on a genuine overdue result.
        with contextlib.redirect_stdout(io.StringIO()) as output:
            gate.warn_suspensions(True, [])
        self.assertIn('::warning::FLOT verification overdue',output.getvalue())

    def test_every_production_lane(self):
        for workflow,count in [('deploy-pages',2),('publish-validated-data',1)]:
            text=Path('.github/workflows/'+workflow+'.yml').read_text()
            self.assertEqual(text.count('scripts/pages_financial_gate.py'),count)
            self.assertEqual(text.count('group: pages-production'),count)


if __name__=='__main__':
    unittest.main()

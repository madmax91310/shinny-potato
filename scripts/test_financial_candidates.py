import copy
import datetime as dt
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import financial_candidates as fc

ROOT = Path(__file__).resolve().parents[1]
IDS = fc.registry()
LEVELS = fc.load(ROOT/fc.LEVELS)


class CandidateTest(unittest.TestCase):
    def test_only_local_duration_warning_in_actor_snapshot(self):
        warning = 'Pages officielles divergentes : présentation 24 mois, schéma 60 mois. Confirmer la durée dans les conditions de l’offre choisie.'
        raw = fc.encode({'item':{'warnings':[warning]}})
        self.assertFalse(fc.public_payload(raw))
        self.assertTrue(fc.public_payload(raw,actor_register=True))
        for bad in ([warning+' extra'], [warning,'extra'], ['failure']):
            self.assertFalse(fc.public_payload(fc.encode({'warnings':bad}),actor_register=True))
        self.assertFalse(fc.public_payload(fc.encode({'warnings':[warning],'response':'raw'}),actor_register=True))

    def test_embedded_provider_response_is_digest_only(self):
        self.assertFalse(fc.public_payload(b'{"share":{"underlyingHoldings":{"sourceResponse":{"data":[1]}}}}'))
        self.assertTrue(fc.public_payload(b'{"sourceResponseHash":"abc"}'))
        with self.assertRaises(ValueError):
            fc.public_payload(b'{"sourceResponse":{"authorization":"forbidden"}}')

    def test_error_paths_do_not_copy_encoded_signatures_or_nested_secrets(self):
        for error in ('https://example.test/a?%73ig=example',
                      'https%253A%252F%252Fexample.test%252Fa%253Ftoken%253Dexample',
                      'https://example.test/?X-Amz-Signature=example',
                      {'token':'example'}, {'raw_body':'example'},
                      json.dumps({'refresh_token':'example'})):
            with self.subTest(kind=type(error)), self.assertRaisesRegex(ValueError, '^Unpublishable content$'):
                fc.public_payload(fc.encode({'error':error}))
        self.assertFalse(fc.public_payload(fc.encode({'error':{'source_response':{'data':[1]}}})))
        for key in ('responseGzipBase64','response','error','collectionErrors','exception','message'):
            self.assertFalse(fc.public_payload(fc.encode({key:'opaque provider data'})))
        self.assertTrue(fc.public_payload(fc.encode({'responseSha256':'abc','errors':[]})))

    def test_reject_ambiguous_register_and_nested_diagnostics(self):
        widget = 'https://www-api.coinshares.com/api/v2/Widgets?ApiKey=' + 'A'*36
        with self.assertRaisesRegex(ValueError, 'Unverified public widget'):
            fc.public_payload(fc.encode({'url':widget+'&names=ISIN_GRAPH_GB00BLD4ZL17%40%25,ISIN_KEYSTATS_GB00BLD4ZL17'}))
        for data in (b'{"v":"https://example.org/?sig=test","v":"ok"}',
                     fc.encode({'error': {'token': 'test'}}),
                     fc.encode({'error': '{"response_body":"test"}'}),
                     fc.encode({'url':'https://example.org/?%2573ig=test'}),
                     fc.encode({'url':'https://example.org/?ApiKey=test'})):
            with self.assertRaises(ValueError):
                fc.public_payload(data)
        self.assertFalse(fc.public_payload(fc.encode({'error':'{"sourceResponse":[1]}'})))

    def test_failed_register_leaves_only_a_digest_and_an_error(self):
        env = dict(GITHUB_REF='refs/heads/master', GITHUB_EVENT_NAME='schedule',
                   GITHUB_REPOSITORY='madmax91310/shinny-potato', GITHUB_RUN_ID='1', GITHUB_RUN_ATTEMPT='1',
                   FINANCIAL_CANDIDATES='true')
        raw = b'{"error":{"token":"test"}}'
        with patch.dict(os.environ,env), patch('sys.argv',['capture','scpi']), \
                patch.object(fc,'git',return_value='changed'), patch.object(fc,'registry',return_value={}), \
                patch.object(Path,'read_bytes',return_value=raw), patch.object(fc,'persist',return_value=('oid',{})) as save:
            with self.assertRaisesRegex(ValueError,'Incomplete capture'):
                fc.main()
        path = 'src/data/automated-scpi.json'
        self.assertEqual(save.call_args.args[1], {'withheld.json':fc.encode({path:fc.hashlib.sha256(raw).hexdigest()})})
        self.assertEqual(save.call_args.args[5]['invalidRegisters'],[path])

    def test_staggered_producers_keep_daily_lock_and_archive(self):
        slots = []
        for name in ('scpi','insurance','presentation-actors','lifestrategy'):
            body = (ROOT / f'.github/workflows/update-{name}.yml').read_text()
            minute, hour, *days = body.split("cron: '")[1].split("'")[0].split()
            self.assertEqual(days, ['*'] * 3)
            slots.append(int(hour)*60 + int(minute))
            for marker in ('active-market-data-', 'queue: max', 'cancel-in-progress: false',
                           "FINANCIAL_CANDIDATES: 'true'", "RECOVER_EQUITY_CLOSES: 'false'"):
                self.assertIn(marker, body)
            self.assertLess(body.index('run: python3 scripts/financial_candidates.py'), body.rindex('npm run build'))
        self.assertTrue(all(b-a >= 15 for a,b in zip(slots,slots[1:])))

    def setUp(self):
        # Use the actual registered identities and observations, independent of today's clock.
        self.levels = {k:copy.deepcopy(LEVELS[k]) for k in IDS}
        self.now = max(dt.datetime.fromisoformat(x['checkedAt']) for x in self.levels.values())
        self.report = {'outcomes':[dict(id='anniversary-'+k, sourceAttempted=True, status='succeeded',
            responseSha256=x['sha256'], asOf=x['asOf'], sourceUrl=x['sourceUrl'], checkedAt=x['checkedAt'])
            for k,x in self.levels.items()]}

    def batch(self):
        return fc.equity_batch(self.levels, IDS, self.report, self.now)

    def test_expired_nav_and_independent_failure_do_not_erase_closes(self):
        self.report['outcomes'].extend([{'id':'anniversary-etfLU1737652823Nav','status':'failed'},
                                       {'id':'anniversary-nasdaq100','status':'waiting'}])
        self.assertEqual(len(IDS),185)
        self.assertEqual(len(self.batch()),185)
        self.report['outcomes'][0]['sourceAttempted'] = False
        self.report['outcomes'][1]['responseSha256'] = '0'*64
        self.assertEqual(len(self.batch()),183)

    def test_recheck_dates_units_transport_and_year_boundary(self):
        key = next(iter(IDS))
        row = self.batch()[key]
        for field,value in [('isin','wrong'),('currency','wrong'),('maxAgeDays',30),
                            ('value',None),('sourceUrl','https://example.test/'),('sha256','')]:
            self.assertFalse(fc.eligible({**row,field:value},IDS[key],self.now))
        stamp = dt.datetime.fromisoformat(row['checkedAt'])
        later = {**row,'checkedAt':(stamp+dt.timedelta(seconds=1)).isoformat()}
        self.assertTrue(fc.newer(later,row))
        self.assertFalse(fc.newer(row,later))
        self.assertFalse(fc.newer({**later,'asOf':'2020-01-01'}, row))
        self.assertFalse(fc.newer(row,row))
        selected = {key:{'observation':later}}
        report = {'errors':[{'id':'anniversary-'+key,'error':'timed out'}]}
        before = {key:row}
        self.assertFalse(fc.recover(before,IDS,report,selected,stamp+dt.timedelta(days=8)))
        report['errors'][0]['error']='wrong currency'
        self.assertFalse(fc.recover(before,IDS,report,selected,stamp+dt.timedelta(seconds=3)))
        report['errors'][0]['error']='timed out'
        self.assertEqual(fc.recover(before,IDS,report,selected,stamp+dt.timedelta(seconds=3)),[key])
        self.assertEqual(before[key],later)
        for day in ('2026-12-31','2027-01-01'):
            clock = dt.datetime.fromisoformat(day+'T12:00:00+00:00')
            sample = {**row,'asOf':'2026-12-30','checkedAt':'2026-12-31T02:00:00+00:00'}
            self.assertTrue(fc.eligible(sample,IDS[key],clock))

    def test_proof_integrity_and_changed_contract(self):
        saved = fc.reconcile({}, self.batch(), IDS, self.now,'first',{})
        self.assertFalse(fc.reconcile(saved,{},IDS,self.now,'changed',{}))
        self.assertFalse(fc.reconcile(saved,{},IDS,self.now+dt.timedelta(days=8),'first',{}))
        saved[next(iter(saved))]['observation']['currency']='wrong'
        with self.assertRaises(ValueError):
            fc.reconcile(saved,{},IDS,self.now,'first',{})

    def test_real_git_conflict_interruption_replay_and_recovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            here = os.getcwd()
            self.addCleanup(os.chdir,here)
            os.chdir(tmp)
            subprocess.run(['git','init','-q','--bare','remote.git'],check=True)
            subprocess.run(['git','init','-q','work'],check=True)
            os.chdir('work')
            fc.git('remote','add','origin',str(Path(tmp)/'remote.git'))
            items=list(self.batch().items())
            def save(rows):
                return fc.persist('publication',{},dict(rows),IDS,'rules',{},self.now)
            def remote():
                return fc.head('refs/heads/finance-candidates/publication')
            real = fc.commit_tree
            def race(parent,files):
                with patch.object(fc,'commit_tree',real):
                    save(items[:40])
                return real(parent,files)
            with patch.object(fc,'commit_tree',side_effect=race), patch.object(fc.time,'sleep'):
                first,entries=save(items[40:])
            self.assertEqual(len(entries),185)
            self.assertEqual(save(items)[0],first)
            def interrupt(parent,files):
                real(parent,files)
                raise InterruptedError()
            with patch.object(fc,'commit_tree',side_effect=interrupt), self.assertRaises(InterruptedError):
                fc.persist('publication',{'new.json':b'{}'}, {},IDS,'rules',{},self.now)
            self.assertEqual(remote(),first)
            self.assertEqual(len(fc.read_batch(first,'publication')),185)
            damaged = real(first,{'capture.json':fc.git('show',first+':capture.json').encode(),
                                  'equities.json':b'{}'})
            with self.assertRaisesRegex(ValueError,'Damaged candidate manifest'):
                fc.read_batch(damaged,'publication')
            # Replay successive verified groups despite independent build failures.
            for i in range(1,4):
                _, survivors=fc.persist('publication',{'snapshot.json':fc.encode({'attempt':i})},
                    {},IDS,'rules',{},self.now+dt.timedelta(days=i))
                self.assertEqual(set(survivors), {key for key,row in items if fc.eligible(
                    row,IDS[key],self.now+dt.timedelta(days=i))})
            first=remote()
            self.assertFalse(fc.git('ls-remote','origin','refs/heads/master'))
            for name in ('pilot','instrument-metadata','economic-data'):
                oid,_ = fc.persist(name,{'input.json':b'{}'}, {},IDS,'rules',{},self.now)
                self.assertEqual(fc.git('show',oid+':input.json'),'{}')
            self.assertEqual(remote(),first)
            os.chdir(here)


if __name__ == '__main__':
    unittest.main()

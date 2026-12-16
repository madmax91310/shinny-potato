import unittest
import copy
import urllib.error
import gzip
import hashlib
import io
import json
import pathlib
import subprocess
import tempfile
import zipfile
from unittest.mock import Mock
from publish_automation_status import update_status, read_report, publication_summary, repair_publication_history, include_configured_workflows, normalize_report, require_completed_job_evidence, unseen_workflow_runs, remember_terminal_runs, prioritize_terminal_runs, terminal_run_mode, merge_proof_retry, TERMINAL_RUN_LIMIT

def run(id=1,conclusion='failure',workflow='update-economic-data.yml',**kwargs):
 return {'id':id,'path':'.github/workflows/'+workflow,'head_branch':'master','event':'schedule','status':'completed','conclusion':conclusion,'updated_at':f'2026-10-{id:02d}T10:00:00Z','html_url':f'https://github.com/test/repo/actions/runs/{id}',**kwargs}

class EventCatchupTests(unittest.TestCase):
 def test_deferred_attempts_survive_a_new_discovery_window(self):
  state=self.state()
  previous=copy.deepcopy(state['workflows'])
  rows=[run(id=i,updated_at='2026-11-02T19:00:00Z',actor={'unused':'payload'}) for i in range(100,130)]
  selected=remember_terminal_runs(state,[*reversed(rows),{**rows[-1], '_proofRetry':True}, run(20,head_branch='feature')])
  self.assertEqual([r['id'] for _,r in selected],list(range(100,130)))
  self.assertNotIn('actor', selected[-1][1])
  self.assertEqual(state['workflows'],previous)
  for key,_ in selected[:TERMINAL_RUN_LIMIT]:state['pendingTerminalRuns'].pop(key)
  durable=json.loads(json.dumps(state))
  next_batch=remember_terminal_runs(durable,[run(130),run(129,run_attempt=2),rows[-1]])
  self.assertEqual([r['id'] for _,r in next_batch[:2]],[112,113])
  self.assertTrue(durable['pendingTerminalRuns']['129:1']['_proofRetry'])
  self.assertNotIn('_proofRetry',durable['pendingTerminalRuns']['129:2'])
  self.assertEqual(durable['workflows'],previous)

 def test_recent_scpi_recovery_gets_a_slot_and_the_bypassed_report_remains_readable(self):
  scpi = 'update-scpi.yml'
  state = {'workflows': {scpi: {'status':'failure', 'runId':20, 'completedAt':'2026-10-20T10:00:00Z',
    'dataFailures':{'transitions-europe':{'completedAt':'2026-10-20T10:00:00Z'}}}}}
  historical = [run(i) for i in range(1, 20)]
  intermediate = run(21, workflow=scpi)
  recovery = run(22, 'success', workflow=scpi)
  trigger = run(23, _eventTerminal=True)
  pending = remember_terminal_runs(state, [*historical, intermediate, recovery, trigger])
  ordered = prioritize_terminal_runs(state, pending, '23:1')
  self.assertEqual([key for key, _ in ordered[:3]], ['23:1','22:1','1:1'])
  self.assertEqual(len(ordered), len(pending))
  self.assertIn('transitions-europe', state['workflows'][scpi]['dataFailures'])
  durable = json.loads(json.dumps(state))
  older = durable['pendingTerminalRuns']['21:1']
  self.assertEqual(terminal_run_mode(older, {'runId':22}), 'proof')
  self.assertEqual(terminal_run_mode(recovery, state['workflows'][scpi]), 'current')

 def test_recovery_priority_is_bounded_and_unreadable_attempts_wait(self):
  workflows = ('update-scpi.yml','update-insurance.yml','update-regulatory-data.yml',
               'update-bitcoin-monthly.yml','update-publication-observations.yml',
               'update-economic-data.yml')
  state = {'workflows': {name:{'status':'failure', 'runId':2} for name in workflows},
           'observerErrors': {'terminal-run:9:1':{'attemptedAt':'2026-10-09T10:00:00Z'}}}
  successes = [run(i, 'success', workflow=name) for i, name in enumerate(workflows, 4)]
  pending = remember_terminal_runs(state, [run(1), *successes])
  ordered = prioritize_terminal_runs(state, pending, None)
  self.assertEqual([r['id'] for _, r in ordered], [4,5,6,7,1,8,9])
  self.assertEqual(len(ordered), len(pending))

 def test_delayed_native_event_and_read_retry_keep_exact_attempt_evidence(self):
  workflow='update-economic-data.yml'
  current_run=run(16,'success',run_attempt=2)
  state=update_status({},current_run,[])
  current=state['workflows'][workflow]
  state['observerErrors']={'terminal-run:15:1':{'attemptedAt':'2026-10-16T11:00:00Z'}}
  remember_terminal_runs(state,[run(15,_terminalReadRetry=True),run(16,_eventTerminal=True)])
  durable=json.loads(json.dumps(state))
  reread=remember_terminal_runs(durable,[run(15),run(16)])
  self.assertEqual([terminal_run_mode(r,current) for _,r in reread],['proof','proof'])
  self.assertEqual(terminal_run_mode(run(16),current),'skip')
  self.assertEqual(terminal_run_mode(run(16,run_attempt=2),current),'current')
  self.assertEqual(terminal_run_mode(run(14),current),'skip')
  for key,old in reread:
   durable=merge_proof_retry(durable,old,[
    {'errors':[{'id':'economic:missing-'+key,'error':'Source indisponible dans cette tentative'}]}])
  row=durable['workflows'][workflow]
  self.assertEqual((row['runId'],row['attempt'],row['status']),(16,2,'success'))
  self.assertEqual(row['dataFailures']['economic:missing-16:1']['runUrl'],run(16)['html_url'])
  self.assertTrue(row['dataFailures']['economic:missing-15:1']['historicalDiscovery'])
  self.assertEqual([(v['runId'], v['attempt']) for v in (row['dataFailures']['economic:missing-15:1'], row['dataFailures']['economic:missing-16:1'])], [(15,1),(16,1)])

 def state(self):
  return {'schemaVersion':1,'workflows':{
   'update-bitcoin-monthly.yml':{'status':'failure','runId':10,'attempt':1,
    'failures':[{'step':'Invalid numeric value'}],
    'sourceChecks':{'old':{'checkedAt':'2026-11-01','asOf':'2026-10-31','price':77434.75}}},
   'healthy.yml':{'status':'success','runId':20}}}

 def test_catchup_discovers_missed_failure_and_recovery_without_certifying_them(self):
  state=self.state();calls=[]
  rows=[run(9),run(10),run(11),run(12,event='pull_request'),run(13,head_branch='feature'),
        run(14,status='in_progress'),run(15,conclusion='cancelled'),run(16,'success')]
  for item in rows:item['path']='.github/workflows/update-bitcoin-monthly.yml'
  actor_workflow = 'update-presentation-actors.yml'
  state['workflows'][actor_workflow] = {'status': 'success', 'runId': 20}
  before = copy.deepcopy(state)
  missed = run(21, workflow=actor_workflow)
  def api(path):
   calls.append(path)
   return {'workflow_runs': [missed] if actor_workflow in path else rows}
  selected = unseen_workflow_runs(state, ['update-bitcoin-monthly.yml', actor_workflow], api)
  pending = remember_terminal_runs(state, [*selected, {**missed, '_eventTerminal': True}])
  self.assertEqual([r['id'] for _, r in pending], [11, 16, 21])
  self.assertTrue(pending[-1][1]['_eventTerminal'])
  self.assertIs(selected[1],rows[-1],'The ordinary reducer receives the actual API run, not a fabricated success')
  self.assertEqual(state['workflows'],before['workflows'],'Discovery alone cannot clear a failure or change an observation')
  self.assertEqual(calls, [
   '/actions/workflows/update-bitcoin-monthly.yml/runs?branch=master&status=completed&per_page=30',
   '/actions/workflows/update-presentation-actors.yml/runs?branch=master&status=completed&per_page=30',
  ])

 def test_missing_partial_or_failed_api_keeps_the_failure_and_a_visible_observer_error(self):
  for response in [{},{'workflow_runs':None},{'workflow_runs':[None]},{'workflow_runs':[{'id':11}]}]:
   state=self.state();before=copy.deepcopy(state)
   self.assertEqual(unseen_workflow_runs(state,['update-bitcoin-monthly.yml'],lambda _:response),[])
   self.assertEqual(state['workflows'],before['workflows'])
   self.assertIn('runs:update-bitcoin-monthly.yml',state['observerErrors'])
  for code in [403,429,500]:
   state=self.state();before=copy.deepcopy(state)
   def api(_):raise urllib.error.HTTPError('https://api.github.com/test',code,'failure',{},None)
   self.assertEqual(unseen_workflow_runs(state,['update-bitcoin-monthly.yml'],api),[])
   self.assertEqual(state['workflows'],before['workflows'])
   self.assertIn(str(code),state['observerErrors']['runs:update-bitcoin-monthly.yml']['cause'])

 def test_bounded_window_retains_a_gap_instead_of_discarding_unseen_history(self):
  state=self.state();rows=[run(i,updated_at='2026-11-02T19:00:00Z')for i in range(100,130)]
  selected=unseen_workflow_runs(state,['update-bitcoin-monthly.yml'],lambda _:{'workflow_runs':rows})
  self.assertEqual(len(selected),30)
  gap=state['observerErrors']['history-window:update-bitcoin-monthly.yml']
  self.assertEqual(gap['anchorRunId'],10)
  self.assertIn('non couvert',gap['cause'])
  self.assertEqual(state['workflows']['update-bitcoin-monthly.yml']['runId'],10)

 def test_new_attempt_is_discovered_once_and_transport_recovery_does_not_clear_history_gap(self):
  state=self.state();state['observerErrors']={'runs:update-bitcoin-monthly.yml':{'cause':'HTTP500'},
   'history-window:update-bitcoin-monthly.yml':{'cause':'Unproved older interval'}}
  retry=run(10,'success',workflow='update-bitcoin-monthly.yml',run_attempt=2)
  selected=unseen_workflow_runs(state,['update-bitcoin-monthly.yml'],lambda _:{'workflow_runs':[retry]})
  self.assertEqual(selected,[retry]);self.assertNotIn('runs:update-bitcoin-monthly.yml',state['observerErrors'])
  self.assertIn('history-window:update-bitcoin-monthly.yml',state['observerErrors'])
  state['workflows']['update-bitcoin-monthly.yml']['attempt']=2
  self.assertEqual(unseen_workflow_runs(state,['update-bitcoin-monthly.yml'],lambda _:{'workflow_runs':[retry]}),[])

class CurrencyOutcomeTests(unittest.TestCase):
 def evidence(self, fx='failure', msci='success', attempt=1):
  payload={'schemaVersion':1,'workflow':'collect-etf-pilot.yml','runId':2,'attempt':attempt,
           'headSha':'a'*40,'checkedAt':'2026-10-02T09:00:00Z',
           'steps':{'fx':fx,'performance_currency':msci}}
  with tempfile.TemporaryDirectory() as directory:
   path=pathlib.Path(directory)/'currency-collection-outcomes.json'
   path.write_text(json.dumps(payload))
   report=read_report(path,'collect-etf-pilot.yml')
  report['_reportEvidence']['artifactId']=123
  return report

 def scenario(self, report, previous=None, attempt=1):
  from publish_automation_status import REGISTRY
  workflow='collect-etf-pilot.yml';config=REGISTRY[workflow]
  conclusion='success' if all(v=='success'for v in report['_jobOutcomes']['steps'].values())else'failure'
  current=run(2,conclusion,workflow=workflow,run_attempt=attempt,head_sha='a'*40,run_started_at='2026-10-02T08:00:00Z')
  # Real REST shape: even a failed continue-on-error step concludes success.
  jobs=[{'name':config['collectionJob'],'conclusion':'success','steps':[
    *[{'name':name,'conclusion':'success'}for name in config['collectionSteps']],
    {'name':'Validate collected observations','conclusion':'success'},
    {'name':'Commit validated observations','conclusion':'success'}]},
    {'name':'report-failures','conclusion':'failure'if conclusion=='failure'else'skipped',
     'steps':[{'name':'Report source failures','conclusion':'failure'}]if conclusion=='failure'else[]}]
  return update_status(previous or {},current,jobs,[report]),current

 def test_real_rest_success_conclusion_keeps_each_actual_currency_failure_visible(self):
  from automation_monitoring import evaluate_monitoring
  from publish_automation_status import REGISTRY
  workflow='collect-etf-pilot.yml'
  for fx,msci in [('failure','success'),('success','failure'),('failure','failure')]:
   state,current=self.scenario(self.evidence(fx,msci))
   row=state['workflows'][workflow]
   row['dataFailures']['etf-additional-observation-OTHER']={'cause':'Other source still blocked'}
   active=evaluate_monitoring(state,{'schemaVersion':1,'alerts':[],'entities':[]},{workflow:REGISTRY[workflow]},current['updated_at'],{'errors':[]})['active']
   self.assertEqual(row['collectionStatus'],'failure')
   for key,outcome in [('fx',fx),('performance_currency',msci)]:
    self.assertEqual(row['stepResults']['refresh\nCollect observations: '+key],outcome)
    if outcome=='failure':self.assertIn('Collect observations: '+key,active['workflow:'+workflow]['cause'])
   self.assertEqual(row['sourceChecks'],{})
   self.assertEqual(row['validatedDataIds'],[])
   self.assertEqual(row['recordedObservationIds'],[])

 def test_only_matching_attempt_commit_and_immutable_artifact_can_restore_outcomes(self):
  for defect in ('run','attempt','commit','artifact','hash','before-start','after-end'):
   report=self.evidence()
   if defect=='run':report['_jobOutcomes']['runId']=3
   if defect=='attempt':report['_jobOutcomes']['attempt']=2
   if defect=='commit':report['_jobOutcomes']['headSha']='b'*40
   if defect=='artifact':report['_reportEvidence'].pop('artifactId')
   if defect=='hash':report['_reportEvidence']['sha256']='bad'
   if defect=='before-start':report['_jobOutcomes']['checkedAt']='2026-10-02T07:59:59Z'
   if defect=='after-end':report['_jobOutcomes']['checkedAt']='2026-10-02T10:00:01Z'
   state,_=self.scenario(report)
   row=state['workflows']['collect-etf-pilot.yml']
   self.assertIsNone(row['currencyStepOutcomes'],defect)
   self.assertTrue(row['proofFailures'],defect)

 def test_fresh_successful_attempt_closes_execution_failure_without_renewing_source_clocks(self):
  from publish_automation_status import REGISTRY
  from automation_monitoring import evaluate_monitoring
  workflow='collect-etf-pilot.yml';registry={workflow:REGISTRY[workflow]}
  state,current=self.scenario(self.evidence())
  context={'schemaVersion':1,'alerts':[],'entities':[]}
  state['monitoring']=evaluate_monitoring(state,context,registry,current['updated_at'],{'errors':[]})
  prior={'recordedAt':'2026-10-01T08:00:00Z','checkedAt':'2026-10-01'}
  state['workflows'][workflow]['sourceChecks']['unrelated']=prior
  next_state,current=self.scenario(self.evidence('success','success',2),state,2)
  row=next_state['workflows'][workflow]
  self.assertEqual(row['sourceChecks'],{'unrelated':prior})
  result=evaluate_monitoring(next_state,context,registry,current['updated_at'],{'errors':[]})
  self.assertIn('workflow:'+workflow,{r['id']for r in result['resolved']})
  self.assertNotIn('workflow:'+workflow,result['active'])
  missing=copy.deepcopy(next_state)
  missing['monitoring']=state['monitoring']
  missing['workflows'][workflow]['currencyStepOutcomes']=None
  pending=evaluate_monitoring(missing,context,registry,current['updated_at'],{'errors':[]})
  self.assertIn('workflow:'+workflow,pending['active'],'A REST success without a durable receipt cannot repair the source step')

 def test_missing_unknown_or_skipped_outcome_never_certifies_a_source(self):
  from publish_automation_status import validate_currency_outcomes
  for value in ({'fx':'success'}, {'fx':'success','performance_currency':'cached'}, {'fx':'success','performance_currency':'success','unreviewed':'failure'}):
   payload=self.evidence()['_jobOutcomes'];payload['steps']=value
   with self.assertRaises(ValueError):validate_currency_outcomes(payload)
  state,_=self.scenario(self.evidence('skipped','cancelled'))
  self.assertEqual(state['workflows']['collect-etf-pilot.yml']['sourceChecks'],{})


class StatusTests(unittest.TestCase):
 def test_composite_recording_scope_does_not_certify_failed_supplier_branch(self):
  from publish_automation_status import REGISTRY
  workflow='update-exposure-expansion.yml';config=REGISTRY[workflow]
  identifier='etf-exposure-expansion-TEST'
  old={'workflows':{workflow:{'runId':1,'monitorVersion':3,'dataFailures':{identifier:{'cause':'Primary source HTTP 403','completedAt':'2026-10-01T10:00:00Z'}}}}}
  evidence={'schema':'shares','file':'exposure-expansion.json','scopePlanVerified':True,'artifactId':123,'sha256':'a'*64,
            'sourcePhaseCompletedAt':'2026-10-02T09:00:00Z',
            'scope':{'requestedIds':[identifier],'runId':2,'attempt':1}}
  report={'successes':[{'id':identifier,'sourceAttempted':True,'checkedAt':'2026-10-02T08:00:00Z'}], 'errors':[], '_reportEvidence':evidence}
  jobs=[{'name':config['collectionJob'],'conclusion':'success','steps':[
   *[{'name':n,'conclusion':'success'} for n in config['collectionSteps']],
   *[{'name':n,'conclusion':'success'} for n in config['validationSteps']],
   {'name':'Validate collected observations','conclusion':'success'},
   {'name':'Commit validated observations','conclusion':'success'}]}]
  def check(value=report,steps=jobs):return update_status(old,run(2,'success',workflow=workflow),steps,[value])['workflows'][workflow]
  row=check()
  self.assertEqual(row['recordedObservationIds'],[identifier])
  self.assertEqual(row['validatedDataIds'],[])
  self.assertNotIn(identifier,row['sourceChecks'])
  self.assertTrue(row['dataFailures'][identifier]['unverifiedRecovery'])
  for key in ('scopePlanVerified','artifactId','sha256','sourcePhaseCompletedAt'):
   bad=copy.deepcopy(report);bad['_reportEvidence'].pop(key)
   self.assertEqual(check(bad)['recordedObservationIds'],[],key)
  for change in ('unselected','cache','scope-warning','wrong-attempt'):
   bad=copy.deepcopy(report)
   if change=='unselected':bad['_reportEvidence']['scope']['requestedIds']=[]
   if change=='cache':bad['successes'][0]['sourceAttempted']=False
   if change=='scope-warning':bad['_scopeWarning']='Missing plan'
   if change=='wrong-attempt':bad['_reportEvidence']['scope']['attempt']=2
   self.assertEqual(check(bad)['recordedObservationIds'],[],change)
  failed=copy.deepcopy(jobs);failed[0]['steps'][-1]['conclusion']='failure'
  self.assertEqual(check(steps=failed)['recordedObservationIds'],[])

 def test_compact_real_radar_artifact_keeps_all_results_and_envelope(self):
  root=pathlib.Path(__file__).resolve().parents[1]
  raw=gzip.decompress((root/'scripts/fixtures/radar-feed-envelope-41364143338.json.gz').read_bytes())
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'fe90ab83c97fe1805dab0f9f71ecba046813b6dec88cbeb8085d50e09db9f2d6')
  planned=json.loads(gzip.decompress((root/'scripts/fixtures/radar-feed-envelope-41364143338.contract-plan.json.gz').read_bytes()))
  compact=subprocess.check_output(['node','--input-type=module','-e',"import {radarReportContent} from './scripts/lib/radar-report-content.mjs';import fs from 'node:fs';process.stdout.write(radarReportContent(JSON.parse(fs.readFileSync(0,'utf8'))))"],input=raw,cwd=root)
  self.assertEqual(json.loads(compact),json.loads(raw))
  self.assertGreater(len(raw),8_000_000)
  self.assertLess(len(compact),8_000_000)
  with tempfile.TemporaryDirectory() as directory:
   path=pathlib.Path(directory)/'feed.json';path.write_bytes(raw)
   with self.assertRaisesRegex(ValueError,'trop volumineux'):read_report(path,'update-editorial-radar.yml',planned)
   path.write_bytes(compact);report=read_report(path,'update-editorial-radar.yml',planned)
  self.assertTrue(report['_reportEvidence']['scopePlanVerified'])
  self.assertEqual(len(report['successes']),35)
  self.assertEqual(len(report['errors']),8)
  from producer_report_contract import normalize_contract
  expected=normalize_contract(json.loads(raw)['resultContract'])
  for kind in ['successes','errors']:
   self.assertEqual({r['id'] for r in report[kind]},{r['id'] for r in expected[kind]})
  self.assertEqual(report['_reportEvidence']['scope'],json.loads(raw)['resultContract']['scope'])

 def test_explicit_fresh_quarter_closes_only_its_own_incident(self):
  def report(rows):return {'_collector':'company-universe-observation','companies':rows}
  initial=update_status({},run(workflow='update-scpi.yml'),[],[report({
      'a':{'quarter':'retained with original observation date; annual-only fallback'},
      'b':{'quarter':'retained with original observation date; annual-only fallback'}})])
  accounts_only=update_status(initial,run(2,workflow='update-scpi.yml'),[],[report({'a':{'accounts':'updated'}})])
  failures=accounts_only['workflows']['update-scpi.yml']['dataFailures']
  self.assertIn('company-universe-observation:a:quarter',failures)
  recovered=update_status(accounts_only,run(3,workflow='update-scpi.yml'),[],[report({'a':{'accounts':'updated','quarter':'updated'}})])
  failures=recovered['workflows']['update-scpi.yml']['dataFailures']
  self.assertNotIn('company-universe-observation:a:quarter',failures)
  self.assertIn('company-universe-observation:b:quarter',failures)

 def test_dca_equity_report_tracks_missing_and_recovered_classifications(self):
  report={'_collector':'dca-equities','updated':['airliquide'],'missing':['nintendo']}
  failed=update_status({},run(workflow='update-qualified-exposures.yml'),[],[report])
  self.assertEqual(set(failed['workflows']['update-qualified-exposures.yml']['dataFailures']),{'dca-equity:nintendo'})
  report.update(updated=['nintendo'],missing=[])
  recovered=update_status(failed,run(2,'success',workflow='update-qualified-exposures.yml'),[],[report])
  self.assertEqual(recovered['workflows']['update-qualified-exposures.yml']['dataFailures'],{})

 def test_four_phases_with_validation_failure_and_setup_failure(self):
  from publish_automation_status import REGISTRY
  workflow='update-scpi.yml';config=REGISTRY[workflow]
  def evaluate(steps, conclusion='failure'):
   return update_status({},run(workflow=workflow,conclusion=conclusion),[{'name':config['collectionJob'],'conclusion':conclusion,'steps':steps}],[])['workflows'][workflow]
  collected=[{'name':n,'conclusion':'success'} for n in config['collectionSteps']]
  row=evaluate(collected+[{'name':config['validationSteps'][0],'conclusion':'failure'},{'name':'Validate collected observations','conclusion':'skipped'},{'name':'Commit validated observations','conclusion':'skipped'}])
  self.assertEqual([row[k] for k in ['collectionStatus','validationStatus','recordingStatus','publicationStatus']],['success','failure','not-run','not-run'])
  row=evaluate([{'name':'Setup dependencies','conclusion':'failure'}])
  self.assertEqual(row['collectionStatus'],'unknown')
  self.assertEqual(row['validationStatus'],'unknown')
  row=evaluate(collected+[{'name':'Validate collected observations','conclusion':'success'},{'name':'Commit validated observations','conclusion':'failure'}])
  self.assertEqual(row['collectionStatus'],'success');self.assertEqual(row['validationStatus'],'success');self.assertEqual(row['recordingStatus'],'failure')
  row=evaluate(collected+[{'name':config['collectionSteps'][0],'conclusion':'failure'},{'name':'Validate collected observations','conclusion':'success'}])
  self.assertEqual(row['collectionStatus'],'failure')
  row=evaluate([{'name':n,'conclusion':'skipped'} for n in config['collectionSteps']])
  self.assertEqual(row['collectionStatus'],'not-run')
  row=evaluate(collected+[{'name':'Validate collected observations','conclusion':'success'},{'name':'Commit validated observations','conclusion':'success'}],'success')
  self.assertEqual(row['recordingStatus'],'success');self.assertEqual(row['publicationStatus'],'not-run')

 def test_recording_failure_is_distinct_from_collection(self):
  jobs=[{'name':'refresh','conclusion':'failure','steps':[{'name':'Commit validated observations','conclusion':'failure'}]}]
  report={'successes':[{'id':'company:A'}], 'errors':[]}
  row=update_status({},run(workflow='update-scpi.yml'),jobs,[report])['workflows']['update-scpi.yml']
  self.assertEqual(row['collectionStatus'],'success')
  self.assertEqual(row['recordingStatus'],'failure')
  self.assertEqual(row['publicationStatus'],'not-run')
  self.assertEqual(row['status'],'failure')
  report['errors']=[{'id':'company:B','error':'Source unavailable'}]
  row=update_status({},run(workflow='update-scpi.yml'),jobs,[report])['workflows']['update-scpi.yml']
  self.assertEqual(row['collectionStatus'],'failure')
  self.assertEqual(row['recordingStatus'],'failure')
 def test_insee_requires_a_real_production_collection_even_without_changes(self):
  state=include_configured_workflows({'schemaVersion':1,'workflows':{}})
  report={'seriesId':'011814631','rates':{'2026-09':-.6},'checkedAt':'2026-10-14T08:00:00Z','changes':[]}
  jobs=[{'name':'collect','conclusion':'success'}]
  pr=run(14,'success',workflow='update-inflation.yml',event='pull_request',head_branch='fix/insee')
  self.assertEqual(update_status(state,pr,jobs,[report]),state)
  production=run(14,'success',workflow='update-inflation.yml',event='push')
  recorded=update_status(state,production,jobs,[report])['workflows']['update-inflation.yml']
  self.assertEqual(recorded['collectionStatus'],'success')
  self.assertEqual(recorded['completedAt'],production['updated_at'])
  self.assertEqual(recorded['lastCollectionSuccessAt'],production['updated_at'])
  self.assertEqual(recorded['publicationStatus'],'not-run')
  self.assertIsNone(recorded['lastPublicationSuccessAt'])
 def test_all_configured_workflows_are_visible_without_false_success(self):
  state=include_configured_workflows({'schemaVersion':1,'workflows':{}})
  for key in ['update-inflation.yml','update-practical-sheets.yml']:
   self.assertEqual(state['workflows'][key]['status'],'unknown')
  self.assertEqual(include_configured_workflows(state),state)
 def test_practical_failures_reviews_and_recovery_are_separate(self):
  workflow='update-practical-sheets.yml'
  report={'sources':{'ibonds':{'status':'error','label':'iBonds','error':'HTTP 403'},'etf':{'status':'ok','reviewRequired':True}},'failed':['ibonds'],'changed':['etf']}
  failed=update_status({},run(workflow=workflow),[],[report])
  self.assertEqual(set(failed['workflows'][workflow]['dataFailures']),{'practical:ibonds','practical:etf'})
  report['sources']['ibonds']={'status':'ok'};report['failed']=[]
  recovered=update_status(failed,run(2,'failure',workflow=workflow),[],[report])
  self.assertEqual(set(recovered['workflows'][workflow]['dataFailures']),{'practical:etf'})
  report['sources']['etf']['reviewRequired']=False;report['changed']=[]
  fixed=update_status(recovered,run(3,'success',workflow=workflow),[],[report])
  self.assertEqual(fixed['workflows'][workflow]['status'],'success')
 def test_insee_timeout_is_actionable_and_only_real_recovery_clears_it(self):
  workflow='update-inflation.yml'
  report={'seriesId':'011814631','checkedAt':'2026-10-14','successes':[], 'errors':[{'id':'inflation:011814631','name':'Inflation mensuelle INSEE','error':'TimeoutError: TLS timeout'}]}
  failed=update_status({},run(workflow=workflow),[{'name':'collect','conclusion':'failure'}],[report])
  row=failed['workflows'][workflow]
  self.assertEqual(row['collectionStatus'],'failure')
  self.assertIn('TLS timeout',str(row['dataFailures']))
  self.assertIsNone(row['lastCollectionSuccessAt'])
  recovered=update_status(failed,run(2,'success',workflow),[{'name':'collect','conclusion':'success'}],[{'seriesId':'011814631','rates':{'2026-09':-.3},'checkedAt':'2026-10-14'}])
  self.assertEqual(recovered['workflows'][workflow]['dataFailures'],{})
  self.assertEqual(recovered['workflows'][workflow]['collectionStatus'],'success')

 def test_radar_feed_reports_unreadable_families_not_contradictions(self):
  feed={'_collector':'feed','schemaVersion':1,'coverage':{'etf':120,'investisseurs':0,'indices':50},'events':[],
        'errors':[{'family':'investisseurs','entity':'','reason':'Déclarations 13F indisponibles.'},
                  {'family':'indices','entity':'world','reason':'Valeur contradictoire pour la même période (2026-09) : Secteurs. Dernière observation conservée.'}]}
  report=normalize_report(feed)
  self.assertEqual([e['id'] for e in report['errors']],['radar:investisseurs'])
  self.assertEqual(report['errors'][0]['error'],'Déclarations 13F indisponibles.')
  self.assertEqual({s['id'] for s in report['successes']},{'radar:etf','radar:indices'})
  failed=update_status({},run(1,'success','update-editorial-radar.yml'),[],[feed])
  self.assertIn('radar:investisseurs',failed['workflows']['update-editorial-radar.yml']['dataFailures'])
  recovered=update_status(failed,run(2,'success','update-editorial-radar.yml'),[],[{**feed,'coverage':{**feed['coverage'],'investisseurs':28},'errors':[]}])
  self.assertEqual(recovered['workflows']['update-editorial-radar.yml']['dataFailures'],{})

 def test_inflation_report_marks_exact_series_as_collected(self):
  self.assertEqual(normalize_report({'seriesId':'011814631','rates':{'2026-09':-.3},'checkedAt':'2026-10-11'})['successes'],[{'id':'inflation:011814631'}])
 def test_regulatory_reports_keep_retained_failure_and_clear_only_checked_sources(self):
  report={'_collector':'fiscal-observation','observations':{'sources':{'av':{'title':'Assurance-vie'},'pea':{}}},'failures':{'av':'Wording changed'}}
  failed=update_status({},run(workflow='update-regulatory-data.yml'),[],[report])
  self.assertEqual(failed['workflows']['update-regulatory-data.yml']['dataFailures']['fiscal-observation:av']['cause'],'Wording changed')
  report['failures']={}
  recovered=update_status(failed,run(2,'success',workflow='update-regulatory-data.yml'),[],[report])
  self.assertEqual(recovered['workflows']['update-regulatory-data.yml']['dataFailures'],{})
  broker={'_collector':'broker-observation','observations':{'brokers':{'one':{}}},'failures':{'one:profile:pea':'PDF absent'},'successfulSources':['one']}
  failed=update_status({},run(workflow='update-regulatory-data.yml'),[],[broker])
  broker['failures']={}
  still=update_status(failed,run(2,'success',workflow='update-regulatory-data.yml'),[],[broker])
  self.assertIn('broker-observation:one:profile:pea',still['workflows']['update-regulatory-data.yml']['dataFailures'])
  broker['successfulSources'].append('one:profile:pea')
  fixed=update_status(still,run(3,'success',workflow='update-regulatory-data.yml'),[],[broker])
  self.assertEqual(fixed['workflows']['update-regulatory-data.yml']['dataFailures'],{})

 def test_collection_success_is_distinct_from_failed_publication(self):
  jobs=[{'name':'refresh','conclusion':'success'},{'name':'deploy / build','conclusion':'failure','steps':[{'name':'audit','conclusion':'failure'}]}]
  result=update_status({},run(),jobs)['workflows']['update-economic-data.yml']
  self.assertEqual(result['status'],'failure')
  self.assertEqual(result['collectionStatus'],'success')
  self.assertEqual(result['publicationStatus'],'failure')
  self.assertIsNone(result['lastSuccessAt'])
  self.assertIsNone(result['lastCollectionSuccessAt'], 'Un job vert sans preuve source ne date pas un contrôle source')
 def test_publication_date_survives_collection_failure(self):
  jobs=[{'name':'refresh','conclusion':'success'},{'name':'deploy / deploy','conclusion':'success','completed_at':'2026-10-01T09:59:00Z','steps':[{'name':'Run actions/deploy-pages@v5.0.1','conclusion':'success'},{'name':'Verify actual public data','conclusion':'success'}]}]
  first=update_status({},run(1,'success'),jobs)
  row=first['workflows']['update-economic-data.yml']
  self.assertEqual(row['lastPublicationSuccessAt'],'2026-10-01T09:59:00Z')
  failed=update_status(first,run(2),[{'name':'refresh','conclusion':'failure'}])['workflows']['update-economic-data.yml']
  self.assertEqual(failed['lastPublicationSuccessAt'],row['lastPublicationSuccessAt'])
  self.assertEqual(failed['lastCollectionSuccessAt'],row['lastCollectionSuccessAt'])
  self.assertEqual(failed['publicationStatus'],'not-run')

 def test_successful_job_with_skipped_pages_is_not_publication(self):
  published=[{'name':'deploy / deploy','conclusion':'success','completed_at':'2026-10-01T09:59:00Z','steps':[{'name':'Run actions/deploy-pages@v5.0.1','conclusion':'success'},{'name':'Verify actual public data','conclusion':'success'}]}]
  previous=update_status({},run(1,'success'),published)
  skipped=[{'name':'refresh','conclusion':'success'},{'name':'deploy / deploy','conclusion':'success','completed_at':'2026-10-02T09:59:00Z','steps':[{'name':'Skip superseded production snapshots','conclusion':'success'},{'name':'Run actions/deploy-pages@v5.0.1','conclusion':'skipped'}]}]
  result=update_status(previous,run(2,'success'),skipped)['workflows']['update-economic-data.yml']
  self.assertEqual(result['publicationStatus'],'not-run')
  self.assertEqual(result['lastPublicationSuccessAt'],'2026-10-01T09:59:00Z')
  self.assertEqual(result['collectionStatus'],'success')
  self.assertEqual(publication_summary(run(2,'success'),[{'name':'deploy / deploy','conclusion':'success'}]),('not-run',None))

 def test_deploy_success_without_public_byte_verification_is_not_certified(self):
  job={'name':'deploy / publish','conclusion':'failure','steps':[
    {'name':'Run actions/deploy-pages@v5.0.1','conclusion':'success'},
    {'name':'Verify actual public data','conclusion':'failure'}]}
  self.assertEqual(publication_summary(run(),[job]),('failure',None))
  job['steps'][1].update(conclusion='success',completed_at='2026-10-01T10:01:00Z')
  self.assertEqual(publication_summary(run(),[job]),('success','2026-10-01T10:01:00Z'))

 def test_backfill_repairs_false_publication_without_replaying_data(self):
  published=[{'name':'deploy / deploy','conclusion':'success','completed_at':'2026-10-01T09:59:00Z','steps':[{'name':'Run actions/deploy-pages@v5.0.1','conclusion':'success','completed_at':'2026-10-01T09:58:00Z'},{'name':'Verify actual public data','conclusion':'success','completed_at':'2026-10-01T09:58:00Z'}]}]
  skipped=[{'name':'deploy / deploy','conclusion':'success','completed_at':'2026-10-02T09:59:00Z','steps':[{'name':'Run actions/deploy-pages@v5.0.1','conclusion':'skipped'}]}]
  state=update_status({},run(2,'success'),skipped)
  row=state['workflows']['update-economic-data.yml'];row['publicationStatus']='success';row['lastPublicationSuccessAt']='2026-10-02T09:59:00Z';row['dataFailures']={'retained':{'cause':'Still unresolved'}}
  fixed=repair_publication_history(state,[(run(1,'success'),published),(run(2,'success'),skipped)])
  after=fixed['workflows']['update-economic-data.yml']
  self.assertEqual(after['publicationStatus'],'not-run')
  self.assertEqual(after['lastPublicationSuccessAt'],'2026-10-01T09:58:00Z')
  self.assertEqual(after['dataFailures'],row['dataFailures'])
  self.assertEqual(after['lastCollectionSuccessAt'],row['lastCollectionSuccessAt'])
  self.assertEqual(row['lastPublicationSuccessAt'],'2026-10-02T09:59:00Z','Input is preserved')
  self.assertEqual(repair_publication_history(fixed,[]),fixed,'No evidence does not erase history')

 def test_large_issuer_report_is_bounded_and_projected(self):
  path=Mock();path.name='additional-observation.json';path.stem='additional-observation'
  path.stat.return_value.st_size=12_000_000
  path.read_text.return_value='{"shares":[{"isin":"test","status":"validated","rawComponents":{"holdings":"unused raw publication"}}]}'
  path.read_bytes.side_effect=lambda: path.read_text().encode()
  report=read_report(path,'collect-etf-pilot.yml')
  self.assertEqual({k:report[k]for k in ('successes','errors')},{'successes':[{'id':'etf-additional-observation-test'}],'errors':[]})
  self.assertEqual(len(report['_reportEvidence']['sha256']),64)
  with self.assertRaises(ValueError):read_report(path,'update-scpi.yml')
  path.stat.return_value.st_size=128_000_001
  with self.assertRaises(ValueError):read_report(path,'collect-etf-pilot.yml')
 def test_presentation_report_alerts_only_failed_records_and_recovers(self):
  for workflow in ('update-scpi.yml','update-insurance.yml','update-presentation-actors.yml'):
   failed=update_status({},run(workflow=workflow),[],[{'observations':[{'id':'one','status':'failure','reason':'PDF changed'},{'id':'two','status':'success'}]}])
   self.assertEqual(set(failed['workflows'][workflow]['dataFailures']),{'one'})
   self.assertEqual(failed['workflows'][workflow]['dataFailures']['one']['cause'],'PDF changed')
   still=update_status(failed,run(2,'success',workflow=workflow),[],[{'observations':[{'id':'two','status':'success'}]}])
   self.assertEqual(still['workflows'][workflow]['status'],'failure')
   recovered=update_status(still,run(3,'success',workflow=workflow),[],[{'observations':[{'id':'one','status':'success'}]}])
   self.assertEqual(recovered['workflows'][workflow]['status'],'success')
 def test_failure_recovery_and_no_false_alert(self):
  failed=update_status({},run(),[])
  self.assertEqual(failed['workflows']['update-economic-data.yml']['status'],'failure')
  recovered=update_status(failed,run(2,'success'),[])
  self.assertEqual(recovered['workflows']['update-economic-data.yml']['status'],'success')
  self.assertEqual(recovered,update_status(recovered,run(),[]))
 def test_only_the_recovered_data_clears(self):
  failed=update_status({},run(),[],[{'errors':[{'id':'insee-wealth','error':'Table absente'}]}])
  daily=update_status(failed,run(2,'success'),[],[{'successes':[{'id':'livret-a'}]}])
  self.assertEqual(daily['workflows']['update-economic-data.yml']['status'],'failure')
  recovered=update_status(daily,run(3,'success'),[],[{'successes':[{'id':'insee-wealth'}]}])
  self.assertEqual(recovered['workflows']['update-economic-data.yml']['status'],'success')
 def test_cancelled_and_pr_runs_do_not_change_production(self):
  for event in [run(conclusion='cancelled'),run(event='pull_request'),run(head_branch='feature')]:self.assertEqual(update_status({},event,[]),{})
 def test_last_success_and_failure_step(self):
  previous=update_status({},run(1,'success'),[])
  failed=update_status(previous,run(2),[{'name':'refresh','conclusion':'failure','steps':[{'name':'collect','conclusion':'failure'}]}])['workflows']['update-economic-data.yml']
  self.assertEqual(failed['lastSuccessAt'],'2026-10-01T10:00:00Z')
  self.assertEqual(failed['failures'][0]['step'],'collect')

class MissingTerminalJobsTests(unittest.TestCase):
 def test_empty_and_missing_terminal_job_evidence_is_not_a_phase_result(self):
  terminal=run(workflow='update-investor-13f.yml')
  for jobs in ([], [{'name':'deploy','steps':[]}], [{'name':'update','conclusion':'failure','steps':[]}]):
   with self.subTest(jobs=jobs):
    with self.assertRaises(ValueError):require_completed_job_evidence(terminal,jobs,'update')
  for conclusion in ('skipped','cancelled'):
   require_completed_job_evidence(terminal,[{'name':'update','conclusion':conclusion,'steps':[]}],'update')
  for conclusion in ('skipped','cancelled','neutral'):
   ignored={**terminal,'conclusion':conclusion}
   self.assertEqual(require_completed_job_evidence(ignored,[],'update'),[])
  with self.assertRaises(ValueError):
   require_completed_job_evidence(terminal,[{'name':'update','conclusion':None,'steps':[{'status':'in_progress'}]}],'update')

 def test_real_13f_recording_failure_is_recovered_from_missing_jobs_same_attempt(self):
  terminal=run(workflow='update-investor-13f.yml')
  old=update_status({},terminal,[])
  self.assertEqual(old['workflows']['update-investor-13f.yml']['recordingStatus'],'not-run')
  jobs=[{'name':'update','conclusion':'failure','steps':[
   {'name':'Collect observations: python -u scripts update-investor-13f.py --output  RUNNER_TEMP investor-observations.json','conclusion':'success'},
   {'name':'Validate collected observations','conclusion':'success'},
   {'name':'Commit validated observations','conclusion':'failure'}]}]
  require_completed_job_evidence(terminal,jobs,'update')
  repaired=update_status(old,terminal,jobs)
  row=repaired['workflows']['update-investor-13f.yml']
  self.assertEqual(row['recordingStatus'],'failure')
  self.assertEqual(row['failures'],[{'job':'update','step':'Commit validated observations'}])
  self.assertIsNone(row['lastCollectionSuccessAt'],'Job evidence cannot invent a source-control clock')
  from automation_recovery import recovery_reason
  import datetime as dt
  self.assertEqual(recovery_reason(row,{'maxAgeHours':48},dt.datetime(2026,10,2,tzinfo=dt.timezone.utc)),'recording-failed')
  self.assertEqual(update_status(repaired,terminal,[]),repaired,'A later empty response must not erase known terminal evidence')
  retained=old['workflows']['update-investor-13f.yml']
  retained['dataFailures']={'exact-manager':{'cause':'Quarter identity conflict','completedAt':'2026-09-30T10:00:00Z'}}
  still=update_status(old,terminal,jobs)['workflows']['update-investor-13f.yml']
  self.assertIn('exact-manager',still['dataFailures'],'Job hydration must not close a financial conflict')
  self.assertNotEqual(still['publicationStatus'],'success')
  newer=update_status(repaired,run(2,'success',workflow='update-investor-13f.yml'),jobs)
  self.assertEqual(update_status(newer,terminal,jobs),newer,'An older attempt cannot replace newer evidence')

class NewCollectorStatusTests(unittest.TestCase):
 def test_named_collection_jobs_are_independent_from_deploy(self):
  for workflow,job in [('update-investor-13f.yml','update'),('update-gold-monthly.yml','update'),('refresh-automated-index-sheets.yml','collect')]:
   row=update_status({},run(1,'success',workflow),[{'name':job,'conclusion':'success'}])['workflows'][workflow]
   self.assertEqual(row['collectionStatus'],'success')
   self.assertIsNone(row['lastCollectionSuccessAt'], 'Le succès du job seul ne renouvelle pas la source')
   self.assertEqual(row['publicationStatus'],'not-run')
   row=update_status({},run(1,'success',workflow),[{'name':'deploy / deploy','conclusion':'success'}])['workflows'][workflow]
   self.assertEqual(row['collectionStatus'],'unknown')
 def test_records_reports_recover_only_their_own_share(self):
  for workflow in ['update-lifestrategy.yml','update-qualified-exposures.yml']:
   failed=update_status({},run(workflow=workflow),[],[{'records':[{'isin':'one'}],'failed':[{'isin':'two','error':'Changed page'}]}])
   still=update_status(failed,run(2,'success',workflow),[],[{'records':[{'isin':'one'}],'failed':[]}])
   self.assertIn('two',still['workflows'][workflow]['dataFailures'])
   fixed=update_status(still,run(3,'success',workflow),[],[{'records':[{'isin':'two'}],'failed':[]}])
   self.assertEqual(fixed['workflows'][workflow]['dataFailures'],{})
  self.assertEqual(normalize_report({'records':[],'excluded':[{'isin':'new','error':'No source','active':False}]}),{'successes':[],'errors':[],'inactive':[{'id':'new'}]})
 def test_inactive_candidate_retires_only_its_legacy_alert(self):
  workflow='update-qualified-exposures.yml'
  previous=update_status({},run(workflow=workflow),[],[{'errors':[{'id':'candidate','error':'No annual history'},{'id':'active','error':'Missing source'}]}])
  report={'records':[],'excluded':[{'isin':'candidate','active':False,'error':'No annual history'}]}
  current=update_status(previous,run(2,'success',workflow),[],[report])['workflows'][workflow]
  self.assertEqual(set(current['dataFailures']),{'active'})
  self.assertEqual(current['collectionStatus'],'failure')
  self.assertEqual(normalize_report(report)['successes'],[])
 def test_backfill_retires_legacy_candidate_from_same_run(self):
  workflow='update-qualified-exposures.yml'
  event=run(1,'success',workflow)
  old=update_status({},event,[{'name':'refresh','conclusion':'success'}],[{'errors':[{'id':'never-active','error':'No annual NAV'}]}])
  current=update_status(old,event,[{'name':'refresh','conclusion':'success'}],[{'records':[],'excluded':[{'isin':'never-active','error':'No annual NAV'}]}])['workflows'][workflow]
  self.assertEqual(current['dataFailures'],{})
  self.assertEqual(current['status'],'success')
  self.assertEqual(current['collectionStatus'],'success')
  self.assertEqual(current['runId'],event['id'])
 def test_composite_report_preserves_each_failure_domain(self):
  report={'funds':{'shares':[{'isin':'A','status':'failed','reason':'Issuer HTML'}]},'monthly':{'series':[{'id':'A','status':'validated'}]},'qualified':[{'id':'B','status':'failed','reason':'Factsheet'}],'levels':{'successes':[],'errors':[{'id':'A','error':'Daily price'}]}}
  normalized=normalize_report(report)
  self.assertEqual({r['id']for r in normalized['errors']},{'funds:etf-issuer-A','qualified:B','levels:A'})
  self.assertEqual(normalized['successes'],[{'id':'monthly:A'}])
  state=update_status({},run(workflow='update-non-bond-expansion.yml'),[],[report])
  fixed=update_status(state,run(2,'success','update-non-bond-expansion.yml'),[],[{'monthly':{'series':[{'id':'A','status':'validated'}]}}])
  self.assertEqual(len(fixed['workflows']['update-non-bond-expansion.yml']['dataFailures']),3)
 def test_selected_indices_and_nonstandard_report_filename(self):
  path=Mock();path.name='selected-index-observations.json';path.stem='selected-index-observations';path.stat.return_value.st_size=200
  path.read_text.return_value='{"indices":[{"id":"world","facts":{},"returns":{"values":[1]},"errors":[{"field":"composition","reason":"Missing weights"}]}]}'
  path.read_bytes.side_effect=lambda: path.read_text().encode()
  self.assertEqual(read_report(path,'refresh-automated-index-sheets.yml')['errors'][0]['id'],'index-world-composition')

 def test_radar_feed_above_one_megabyte_is_read_from_its_blob(self):
  import base64,json
  from publish_automation_status import read_large_file
  body=base64.b64encode(json.dumps({'schemaVersion':1,'errors':[]}).encode()).decode()
  calls=[]
  def api(path):
   calls.append(path)
   return {'encoding':'none','content':'','sha':'abc'} if path.startswith('/contents/') else {'content':body,'encoding':'base64'}
  self.assertEqual(read_large_file(api,'feed.json','radar-data'),{'schemaVersion':1,'errors':[]})
  self.assertEqual(calls,['/contents/feed.json?ref=radar-data','/git/blobs/abc'])
  calls.clear()
  self.assertEqual(read_large_file(lambda path:calls.append(path) or {'encoding':'base64','content':body,'sha':'abc'},'feed.json','radar-data')['schemaVersion'],1)
  self.assertEqual(len(calls),1)

 def test_waiting_or_in_grace_items_retire_their_previous_alert(self):
  state=update_status({},run(1,workflow='update-scpi.yml'),[],[{'observations':[{'id':'remake-live','name':'Remake','status':'failure','reason':'Missing current official bulletin'}]}])
  self.assertIn('remake-live',state['workflows']['update-scpi.yml']['dataFailures'])
  state=update_status(state,run(2,conclusion='success',workflow='update-scpi.yml'),[],[{'observations':[{'id':'remake-live','name':'Remake','status':'waiting','reason':'next edition expected by 2026-11-14'}]}])
  self.assertNotIn('remake-live',state['workflows']['update-scpi.yml']['dataFailures'])
  state=update_status({},run(1,workflow='update-instrument-metadata.yml'),[],[{'successes':[],'errors':[{'id':'IE1:domicile','error':'not observed'}]}])
  state=update_status(state,run(2,conclusion='success',workflow='update-instrument-metadata.yml'),[],[{'successes':[],'errors':[],'inactive':[{'id':'IE1:domicile'}]}])
  self.assertEqual(state['workflows']['update-instrument-metadata.yml']['dataFailures'],{})

 def test_radar_regression_guard_is_not_a_source_failure(self):
  report={'_collector':'feed','coverage':{'etf':1},'errors':[{'family':'etf','entity':'IE1','reason':'Observation plus ancienne ignorée : Frais annuels.'}]}
  self.assertEqual(normalize_report(report),{'successes':[{'id':'radar:etf'}],'errors':[]})
  report['errors'].append({'family':'etf','reason':'Source illisible'})
  self.assertEqual(normalize_report(report)['errors'][0]['error'],'Source illisible')

 def test_failed_browser_check_keeps_its_annotated_name(self):
  jobs=[{'name':'deploy / browser-checks (0)','conclusion':'failure','steps':[{'name':'Run node scripts/run-browser-checks.mjs 0 4','conclusion':'failure'}],
         'annotations':[{'title':'Échec node scripts/playwright-tools.mjs','message':'strict mode violation'},{'title':'Node.js 20 is deprecated','message':'x'}]}]
  state=update_status({},run(1),jobs,[])
  failure=state['workflows']['update-economic-data.yml']['failures'][0]
  self.assertEqual(failure['checks'],['node scripts/playwright-tools.mjs — strict mode violation'])

if __name__ == '__main__': unittest.main()

class AuditRegressionTests(unittest.TestCase):
 def test_older_run_finishing_later_cannot_restore_obsolete_failure(self):
  latest=run(2,'success',updated_at='2026-10-18T15:20:00Z')
  old=run(1,'failure',updated_at='2026-10-18T15:23:00Z',run_attempt=3)
  state=update_status({},latest,[],[{'successes':[{'id':'exact-share'}]}])
  self.assertEqual(update_status(state,old,[],[{'errors':[{'id':'exact-share','error':'Old parser'}]}]),state)
 def test_continue_on_error_does_not_hide_collection_failure(self):
  jobs=[{'name':'refresh','conclusion':'success','steps':[{'name':'Collect observations: collect','conclusion':'success'}]},
        {'name':'report-failures','conclusion':'failure','steps':[]}]
  row=update_status({},run(workflow='update-market-monthly.yml'),jobs)['workflows']['update-market-monthly.yml']
  self.assertEqual(row['collectionStatus'],'failure')
 def test_monthly_reusable_jobs_preserve_distinct_phases(self):
  collect={'name':'refresh / refresh','conclusion':'success','steps':[
   {'name':'Collect observations: collect','conclusion':'success'}]}
  record={'name':'refresh / record','conclusion':'success','steps':[
   {'name':'Validate collected observations','conclusion':'success'},
   {'name':'Commit validated observations','conclusion':'success'}]}
  monthly=run(workflow='update-market-monthly.yml')
  row=update_status({},monthly,[collect,record])['workflows']['update-market-monthly.yml']
  self.assertEqual([row[k] for k in ('collectionStatus','validationStatus','recordingStatus')],['success']*3)
  shard={'name':'refresh / tweet-midi (0)','conclusion':'failure','steps':[
   {'name':'Verify every entry in this partition','conclusion':'failure'}]}
  row=update_status({},monthly,[collect,shard])['workflows']['update-market-monthly.yml']
  self.assertEqual([row[k] for k in ('collectionStatus','validationStatus','recordingStatus')],
                   ['success','failure','not-run'])
 def test_per_source_reports_and_independent_company_fields(self):
  report=normalize_report({'series':[],'fxFailed':False,'crossFxFailed':True})
  self.assertEqual(report['errors'][0]['id'],'history:fx:TWD')
  report=normalize_report({'validated':['one'],'failed':[{'isin':'two','reason':'PDF missing'}]})
  self.assertEqual(report['errors'][0]['id'],'listing:two')
  report=normalize_report({'_collector':'universe','companies':{'TER':{'quote':'updated','forecast':'stale','primarySource':'403','accounts':'updated'}}})
  self.assertEqual([x['id'] for x in report['errors']],['universe:TER:forecast'])
 def test_publication_requires_built_files_or_complete_snapshot_ancestry(self):
  from publish_automation_status import reconcile_publication
  state={'workflows':{'monthly':{'publicationStatus':'failure','dataFailures':{'fx':'timeout'},'publicationReceipt':{'schemaVersion':1,'commit':'a'*40,'files':{'src/data/monthly.json':'d'*40}}}}}
  build={'sha':'b'*40,'dataSha':'a'*40,'builtAt':'2026-10-18T21:00:00Z'}
  missing={'schemaVersion':1,'files':{}}
  self.assertEqual(reconcile_publication(state,build,missing,lambda *_:'ahead'),state,'Fallback may exclude files')
  exact={'schemaVersion':1,'files':{'src/data/monthly.json':'d'*40}}
  row=reconcile_publication(state,build,exact,lambda *_:'behind')['workflows']['monthly']
  self.assertEqual(row['publicationStatus'],'success');self.assertEqual(row['dataFailures'],{'fx':'timeout'})
  del build['dataSha']
  self.assertEqual(reconcile_publication(state,build,missing,lambda *_:'ahead')['workflows']['monthly']['publicationStatus'],'failure')

class LegacyPublicationProof(unittest.TestCase):
 def test_uses_recorded_build_checkout_and_rejects_missing_or_ambiguous_proof(self):
  from publish_automation_status import checkout_snapshot
  sha='f7326440fd877d65ebd24f51197a6f3f46a6e44c'
  log=f'2026-10-18T16:29:14Z [command]/usr/bin/git log -1 --format=%H\n2026-10-18T16:29:14Z {sha}\n'
  self.assertEqual(checkout_snapshot(log),sha)
  self.assertIsNone(checkout_snapshot('head_sha='+sha))
  self.assertIsNone(checkout_snapshot(log+log))


class LargeStatusFile(unittest.TestCase):
 def test_large_status_reads_the_exact_observed_sha_without_refetching_the_branch(self):
  import base64,json
  from publish_automation_status import decode_json_file
  state={'schemaVersion':1,'workflows':{},'padding':'x'*1_100_000}
  encoded=base64.b64encode(json.dumps(state).encode()).decode()
  calls=[]
  def api(path):
   calls.append(path)
   self.assertEqual(path,'/git/blobs/observed-status-sha')
   return {'content':encoded,'encoding':'base64'}
  file={'sha':'observed-status-sha','content':'','encoding':'none'}
  self.assertEqual(decode_json_file(api,file),state)
  self.assertEqual(calls,['/git/blobs/observed-status-sha'])
  self.assertEqual(file['sha'],'observed-status-sha')


class ArtifactDownloadTests(unittest.TestCase):
 def test_reruns_download_only_latest_immutable_id(self):
  from publish_automation_status import download_status_artifact
  body=io.BytesIO()
  with zipfile.ZipFile(body,'w') as archive:archive.writestr('data-publication-receipt.json',json.dumps({'schemaVersion':1,'files':{'source':'blob'}}))
  runner=Mock(return_value=Mock(stdout=body.getvalue()))
  with tempfile.TemporaryDirectory() as directory:
   self.assertTrue(download_status_artifact('owner/repo',[{'id':1,'name':'receipt'},{'id':3,'name':'receipt','expired':True},{'id':2,'name':'receipt'}],'receipt',directory,runner=runner))
   self.assertEqual(json.loads((pathlib.Path(directory)/'data-publication-receipt.json').read_text())['files'],{'source':'blob'})
  self.assertEqual(runner.call_args.args[0],['gh','api','/repos/owner/repo/actions/artifacts/2/zip'])

 def test_transient_download_retries_exact_id_and_never_invents_evidence(self):
  from publish_automation_status import download_status_artifact
  runner=Mock(side_effect=subprocess.CalledProcessError(1,['gh']))
  with tempfile.TemporaryDirectory() as directory:
   with self.assertRaises(subprocess.CalledProcessError):
    download_status_artifact('owner/repo',[{'id':4,'name':'receipt'}],'receipt',directory,runner=runner,sleep=lambda _:None)
   self.assertEqual(list(pathlib.Path(directory).iterdir()),[])
  self.assertEqual(runner.call_count,2)

 def test_unavailable_and_unsafe_archives_never_create_a_receipt(self):
  from publish_automation_status import download_status_artifact
  runner=Mock()
  with tempfile.TemporaryDirectory() as directory:
   self.assertFalse(download_status_artifact('owner/repo',[],'receipt',directory,runner=runner))
   runner.assert_not_called()
   body=io.BytesIO()
   with zipfile.ZipFile(body,'w') as archive:archive.writestr('../receipt.json','{}')
   runner.return_value=Mock(stdout=body.getvalue())
   with self.assertRaises(ValueError):download_status_artifact('owner/repo',[{'id':4,'name':'receipt'}],'receipt',directory,runner=runner)
   self.assertEqual(list(pathlib.Path(directory).iterdir()),[])

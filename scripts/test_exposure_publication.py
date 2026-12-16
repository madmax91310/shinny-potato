"""Publication boundaries from the actual 36-instrument source transaction."""
import contextlib
import copy
import datetime as dt
import gzip
import importlib.util
import io
import json
import os
from pathlib import Path
import shlex
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import validate_exposure_publication as publication
from producer_report_contract import finish

ROOT=Path(__file__).resolve().parents[1]
FIXTURE=ROOT/'scripts/fixtures/exposure-publication-20261109'
BASE='1686fd10645dadca251e6787a64cc14e08519b70'
NOW=dt.datetime(2026,11,9,18,tzinfo=dt.timezone.utc)
def read(name):return json.loads(gzip.decompress((FIXTURE/(name+'.gz')).read_bytes()))
def write(path,data):
 path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(data,allow_nan=True))

def transaction(base=BASE,only=None):
 report=read('exposure-expansion.json');plan=copy.deepcopy(report['resultContract']['inputPlan'])
 # The fixture's original source receipts stay immutable. A synthetic Git unit
 # gets its own declared transaction identity before its results are assembled.
 if base!=BASE or only is not None:
  plan.pop('sha256');plan['codeSha']=base
  if only is not None:
   for item in plan['items']:
    item['selected']=item['instrument']in only
    if not item['selected']:item['reason']='Outside the explicitly requested test selection'
   plan['mode']='targeted'
  import hashlib
  plan['sha256']=hashlib.sha256(json.dumps(plan,sort_keys=True).encode()).hexdigest()
  report=finish({'checkedAt':report['checkedAt'],'shares':[r for r in report['shares']if only is None or r['isin']in only]},plan)
 return report,finish({},plan,completed=False)

class ExposurePublication(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
  self.baseline=read('baseline.json');self.report,self.started=transaction()
  self.config=read('config.json');write(self.root/'scripts/exposure-etf-expansion.json',self.config)
  self.current=copy.deepcopy(self.baseline)
  for row in self.report['shares']:
   if row['status']=='validated':self.current[row['isin']]=copy.deepcopy(row['record'])
  self.flush()
 def flush(self):write(self.root/publication.REGISTRY,self.current)
 def audit(self,only=None,**kwargs):
  self.flush()
  with patch.object(publication,'git_bytes',return_value=json.dumps(self.baseline).encode()):
   return publication.audit(self.root,self.report,self.started,BASE,only=only,run_id=kwargs.get('run_id','42668435788'),attempt=kwargs.get('attempt','1'),now=kwargs.get('now',NOW))
 def test_original_real_scope_has_all_36_results_and_preserves_financial_bytes(self):
  before=copy.deepcopy(self.current);self.assertEqual(self.audit(),36);self.assertEqual(self.current,before)
 def test_failed_source_preserves_last_valid_value_and_clocks(self):
  row=self.report['shares'][0];isin=row['isin'];row.clear();row.update(isin=isin,status='failed',reason='Isolated network failure')
  outcome=next(r for r in self.report['resultContract']['outcomes']if r['instrument']==isin);outcome.update(status='failed',error='Isolated network failure')
  self.current[isin]=copy.deepcopy(self.baseline[isin]);self.assertEqual(self.audit(),36)
  self.current[isin]['sourceUrl']='https://example.org/not-a-success'
  with self.assertRaisesRegex(ValueError,'Failed source changed'):self.audit()
 def test_omitted_duplicated_or_unexpected_native_result_cannot_publish(self):
  original=copy.deepcopy(self.report['shares'])
  for rows in [original[:-1],original+[original[0]],original+[{'isin':'UNKNOWN','status':'failed'}]]:
   self.report['shares']=rows
   with self.assertRaisesRegex(ValueError,'Missing, duplicate or unselected'):self.audit()
 def test_source_success_cannot_be_replaced_by_cache_or_missing_result(self):
  for value in ['cached',None]:
   self.report['shares'][0]['status']=value
   with self.assertRaisesRegex(ValueError,'cache cannot certify'):self.audit()
 def test_contract_omission_or_cache_does_not_certify_a_native_success(self):
  outcome=self.report['resultContract']['outcomes'][0]
  outcome.update(status='cached',reason='Retained cache',sourceAttempted=False)
  with self.assertRaisesRegex(ValueError,'cache cannot certify'):self.audit()
 def test_contract_success_cannot_override_a_native_field_error(self):
  row=next(r for r in self.report['shares'] if r['status']=='validated')
  row['collectionErrors']=[{'field':'countries','phase':'validation','reason':'Invalid exposure'}]
  with self.assertRaisesRegex(ValueError,'cache cannot certify'):self.audit()
 def test_wrong_run_attempt_revision_or_pre_acquisition_plan_is_rejected(self):
  with self.assertRaisesRegex(ValueError,'another GitHub run'):self.audit(run_id='1')
  with self.assertRaisesRegex(ValueError,'another GitHub run'):self.audit(attempt='2')
  self.started['resultContract']['inputPlan']['nonce']='another-transaction'
  with self.assertRaises(ValueError):self.audit()
 def test_an_old_revision_cannot_be_replayed_in_the_current_transaction(self):
  self.report,self.started=transaction(base='f'*40)
  with self.assertRaisesRegex(ValueError,'another acquisition revision'):self.audit()
 def test_targeted_attempt_leaves_other_instruments_unmodified(self):
  wanted=[self.report['shares'][0]['isin']];self.report,self.started=transaction(only=wanted)
  self.current=copy.deepcopy(self.baseline);self.current[wanted[0]]=copy.deepcopy(self.report['shares'][0]['record'])
  self.assertEqual(self.audit(only=wanted),1)
  other=next(i for i in self.baseline if i not in wanted);self.current[other]['sourceUrl']='https://example.org/unselected'
  with self.assertRaisesRegex(ValueError,'unselected instrument'):self.audit(only=wanted)
 def test_empty_or_different_selection_cannot_certify_the_catalogue(self):
  for selection in [[],['UNKNOWN'],[self.report['shares'][0]['isin']]]:
   with self.assertRaises(ValueError):self.audit(only=selection)
 def test_wrong_identity_and_divergent_observation_are_rejected(self):
  row=self.report['shares'][0];isin=row['isin'];self.current[isin]['currency']='JPY'
  with self.assertRaisesRegex(ValueError,'differs from validated'):self.audit()
  row['record']['currency']='JPY'
  with self.assertRaisesRegex(ValueError,'identity changed'):self.audit()
 def test_invalid_weights_future_dates_and_regressing_controls_are_rejected(self):
  original=copy.deepcopy(self.report);current=copy.deepcopy(self.current)
  for mutation in [lambda v:v['countries']['rows'][0].update(weightPct=-1),lambda v:v['countries'].update(asOf='2027-01-01'),lambda v:v['countries'].update(checkedAt='2000-01-01')]:
   self.report=copy.deepcopy(original);self.current=copy.deepcopy(current);row=self.report['shares'][0];mutation(row['record']);self.current[row['isin']]=copy.deepcopy(row['record'])
   with self.assertRaises(ValueError):self.audit()
 def test_nonfinite_json_is_never_an_observation(self):
  with self.assertRaisesRegex(ValueError,'Non-finite'):publication.load('{"weight":NaN}')
 def test_retained_country_is_not_redated_or_certified_from_the_new_pdf(self):
  share=next(s for s in self.config['instruments']if s.get('parser')=='wisdomtree-html');isin=share['isin'];row=next(r for r in self.report['shares']if r['isin']==isin)
  row['record']['countries']=copy.deepcopy(self.baseline[isin]['countries']);self.current[isin]=copy.deepcopy(row['record'])
  row['retainedFields']=[{'field':'countries','asOf':row['record']['countries']['asOf']}];row['unavailable']=['countries: PDF publishes only ten countries; retained independently sourced full allocation']
  self.assertEqual(self.audit(),36)
  self.current[isin]['countries']['checkedAt']='2026-11-09';row['record']=copy.deepcopy(self.current[isin])
  with self.assertRaisesRegex(ValueError,'Retained field changed'):self.audit()

class ExposureFallbackPublication(unittest.TestCase):
 """Current real cron: preserve two primary failures and their qualified fallbacks."""
 flush=ExposurePublication.flush
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
  fixture=ROOT/'scripts/fixtures/exposure-fallback-publication-20261110'
  read_new=lambda n:json.loads(gzip.decompress((fixture/(n+'.gz')).read_bytes()))
  self.baseline=read_new('baseline.json');self.report=read_new('exposure-expansion.json')
  self.config=read_new('config.json');write(self.root/'scripts/exposure-etf-expansion.json',self.config)
  self.started=finish({},copy.deepcopy(self.report['resultContract']['inputPlan']),completed=False)
  self.current=copy.deepcopy(self.baseline)
  for row in self.report['shares']:
   if row['status']=='validated':self.current[row['isin']]=copy.deepcopy(row['record'])
  self.flush()
 def audit(self,only=None,**kwargs):
  self.flush();plan=self.report['resultContract']['inputPlan']
  with patch.object(publication,'git_bytes',return_value=json.dumps(self.baseline).encode()):
   return publication.audit(self.root,self.report,self.started,plan['codeSha'],only=only,
    run_id=kwargs.get('run_id','42848056797'),attempt=kwargs.get('attempt','1'),
    now=kwargs.get('now',dt.datetime(2026,11,10,16,tzinfo=dt.timezone.utc)))
 def test_real_qualified_fallback_does_not_rewrite_primary_failures(self):
  contract=copy.deepcopy(self.report['resultContract']);self.assertEqual(self.audit(),36)
  self.assertEqual(self.report['resultContract'],contract)
  self.assertEqual({o['instrument']for o in contract['outcomes']if o['status']=='failed'},
                   {'IE00BDVPNG13','IE00BKLF1R75'})
 def test_the_original_guard_refusal_is_reproduced(self):
  with patch.object(publication,'qualified_transport_fallback',return_value=False):
   with self.assertRaisesRegex(ValueError,'cache cannot certify.*IE00BDVPNG13'):self.audit()
 def test_fallback_without_fresh_network_field_proof_is_refused(self):
  original=copy.deepcopy(self.report)
  mutations=[
   lambda r:r.update(sourceAttempts=[]),
   lambda r:r['record']['sectors'].update(checkedAt='2026-11-09'),
   lambda r:r['record']['sectors'].update(sha256=None),
   lambda r:r['collectionErrors'][0].update(qualifiedFallbackAvailable=False),
   lambda r:r['collectionErrors'][0].update(phase='validation'),
   lambda r:r['collectionErrors'][0].update(field='financial-contradiction'),
   lambda r:r.update(sourceAttempts=[a for a in r['sourceAttempts']if a.get('status')!='downloaded']),
    lambda r:r.update(sourceAttempts=[{**a, 'url': 'https://dataspanapi.wisdomtree.com/other'}
                                       if a.get('status')=='downloaded' else a for a in r['sourceAttempts']]),
  ]
  for mutate in mutations:
   with self.subTest(mutation=mutate):
    self.report=copy.deepcopy(original);row=next(r for r in self.report['shares']if r['isin']=='IE00BDVPNG13')
    mutate(row);self.current[row['isin']]=copy.deepcopy(row['record'])
    with self.assertRaises(ValueError):self.audit()
 def test_partial_transport_evidence_cannot_certify_cache(self):
  row=next(r for r in self.report['shares']if r['isin']=='IE00BDVPNG13')
  outcome=next(o for o in self.report['resultContract']['outcomes']if o['instrument']==row['isin'])
  outcome['sourceAttempted']=False
  with self.assertRaisesRegex(ValueError,'cache cannot certify'):self.audit()


class ExposurePublicationGit(unittest.TestCase):
 def test_shell_passes_explicit_scope_to_initial_and_rebased_validation(self):
  with tempfile.TemporaryDirectory()as folder:
   root=Path(folder);bin=root/'bin';bin.mkdir();log=root/'args'
   for name,body in {'git':'echo abc', 'npm':'exit 0', 'node':'exit 0', 'python3':'printf "%s\\n" "$*" >> "$CAPTURE"'}.items():
    f=bin/name;f.write_text('#!/bin/sh\n'+body+'\n');f.chmod(0o755)
   env={**os.environ,'PATH':str(bin)+os.pathsep+os.environ['PATH'],'CAPTURE':str(log),'RUNNER_TEMP':folder,'VALIDATED_DATA_ORIGINAL_BASE':'base','EXPOSURE_ISINS':'DE0002635307,LU0328475792'}
   for mode in ['validate','check']:
    log.unlink(missing_ok=True)
    subprocess.run(['bash',str(ROOT/'scripts/validate-exposure-publication.sh'),mode],env=env,check=True,capture_output=True)
    self.assertIn('--only DE0002635307 LU0328475792',log.read_text())
   env['EXPOSURE_ISINS']='INVALID';log.unlink()
   r=subprocess.run(['bash',str(ROOT/'scripts/validate-exposure-publication.sh'),'validate'],env=env,capture_output=True)
   self.assertEqual(r.returncode,2);self.assertFalse(log.exists())

 def git(self,root,*args):return subprocess.check_output(['git','-C',str(root),*args],stderr=subprocess.DEVNULL).decode().strip()
 def setup_repository(self):
  temp=tempfile.TemporaryDirectory();self.addCleanup(temp.cleanup);root=Path(temp.name)/'checkout';root.mkdir();remote=Path(temp.name)/'remote.git'
  self.git(root,'init','-b','master');self.git(root,'config','user.name','Isolated test');self.git(root,'config','user.email','test@example.invalid')
  subprocess.run(['git','init','--bare','--initial-branch=master',str(remote)],check=True,capture_output=True)
  for path in [publication.CUSTOM_COLLECTOR,'scripts/commit-validated-data.sh','scripts/stage_validated_projections.py','scripts/data_publication.py']:
   target=root/path;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes((ROOT/path).read_bytes())
  write(root/'scripts/exposure-etf-expansion.json',read('config.json'));write(root/publication.REGISTRY,read('baseline.json'))
  write(root/'src/pages/dca-profiles/catalog.json',{'prepared':False})
  for path in publication.INDEPENDENT:write(root/path,{'value':'before'})
  self.git(root,'add','.');self.git(root,'commit','-m','Isolated base');self.git(root,'remote','add','origin',str(remote));self.git(root,'push','-u','origin','master');base=self.git(root,'rev-parse','HEAD')
  writer=Path(temp.name)/'writer';subprocess.run(['git','clone',str(remote),str(writer)],check=True,capture_output=True)
  self.git(writer,'config','user.name','Independent test');self.git(writer,'config','user.email','writer@example.invalid');return root,writer,base
 def test_two_independent_writers_survive_validated_recording(self):
  root,writer,base=self.setup_repository();report,started=transaction(base)
  current=read('baseline.json')
  for row in report['shares']:current[row['isin']]=row['record']
  write(root/publication.REGISTRY,current);write(root/'report.json',report);write(root/'plan.json',started)
  for path in publication.INDEPENDENT:write(writer/path,{'value':'new-independent-publication'})
  self.git(writer,'add','.');self.git(writer,'commit','-m','Two independent observations');self.git(writer,'push','origin','master')
  code="import sys,os,json;from pathlib import Path;sys.path.insert(0,"+repr(str(ROOT/'scripts'))+");import validate_exposure_publication as p;r=Path.cwd();base=os.environ['VALIDATED_DATA_ORIGINAL_BASE'];p.inputs(r,base,'HEAD^');p.audit(r,json.loads(Path("+repr(str(root/'report.json'))+").read_text()),json.loads(Path("+repr(str(root/'plan.json'))+").read_text()),base,run_id='42668435788',attempt='1',now=__import__('datetime').datetime(2026,11,9,18,tzinfo=__import__('datetime').timezone.utc))"
  projection="import json;from pathlib import Path;r=json.loads(Path("+repr(publication.REGISTRY)+").read_text());Path('src/pages/dca-profiles/catalog.json').write_text(json.dumps({k:(v.get('countries')or{}).get('asOf')for k,v in r.items()}))"
  code+=";records=json.loads((r/p.REGISTRY).read_text());assert json.loads((r/'src/pages/dca-profiles/catalog.json').read_text())=={k:(v.get('countries')or{}).get('asOf')for k,v in records.items()}"
  env={**os.environ,'VALIDATED_DATA_CHECK':'python -c '+shlex.quote(code),'VALIDATED_DATA_PREPARE':'python -c '+shlex.quote(projection),'VALIDATED_DATA_DERIVED_PATHS':json.dumps(['src/pages/dca-profiles/catalog.json']),'GITHUB_OUTPUT':str(root/'output')}
  result=subprocess.run(['bash','scripts/commit-validated-data.sh','Validated exposure transaction',publication.REGISTRY,'src/pages/dca-profiles/catalog.json'],cwd=root,env=env,capture_output=True,text=True)
  self.assertEqual(result.returncode,0,result.stdout+result.stderr);self.git(writer,'pull','--ff-only')
  self.assertEqual(json.loads((writer/publication.REGISTRY).read_text()),current)
  self.assertEqual(json.loads((writer/'src/pages/dca-profiles/catalog.json').read_text()),{k:(v.get('countries')or{}).get('asOf')for k,v in current.items()})
  for path in publication.INDEPENDENT:self.assertEqual(json.loads((writer/path).read_text())['value'],'new-independent-publication')
 def test_workflow_declares_concrete_owned_projections_instead_of_literal_globs(self):
  root,writer,base=self.setup_repository()
  for path in ['src/pages/dca-profiles/exposures.json','src/pages/dca-profiles/exposures-extra-0.json','src/pages/dca-profiles/holdings.json','src/pages/dca-profiles/holdings-0.json','src/pages/dca-profiles/holdings-manifest.json']:
   write(root/path,{'prepared':False})
  write(root/'src/data/unowned.json',{'protected':True});self.git(root,'add','.');self.git(root,'commit','-m','Tracked projection partition')
  text=(ROOT/'.github/workflows/update-exposure-expansion.yml').read_text()
  line=next(x.strip()for x in text.splitlines()if x.strip().startswith('export VALIDATED_DATA_DERIVED_PATHS='))
  out=subprocess.check_output(['bash','-e','-c',line+'; printf "%s" "$VALIDATED_DATA_DERIVED_PATHS"'],cwd=root,text=True)
  paths=json.loads(out)
  self.assertEqual(len(paths),6)
  self.assertTrue(all('*'not in p and '?'not in p for p in paths))
  self.assertNotIn('src/data/unowned.json',paths)
  # Exercise the actual private staging helper with that exact producer list.
  import stage_validated_projections as projection
  previous=Path.cwd();self.addCleanup(os.chdir,previous);os.chdir(root)
  write(root/'src/pages/dca-profiles/exposures-extra-0.json',{'prepared':True})
  self.assertTrue(projection.stage(paths,paths));self.assertFalse(projection.stage(paths,paths))
  write(root/'src/data/unowned.json',{'protected':False})
  with self.assertRaisesRegex(ValueError,'non-projection'):
   projection.stage(paths,paths)
  self.assertNotEqual(self.git(root,'diff','--','src/data/unowned.json'),'')

 def test_unknown_input_or_custom_acquisition_change_requires_new_collection(self):
  for path in ['scripts/exposure-etf-expansion.json',publication.REGISTRY,publication.CUSTOM_COLLECTOR,'src/data/monthly-fx.json','scripts/update-investor-13f.py','scripts/collect_public_issuer.py','docs/other.md']:
   with self.subTest(path=path):
    root,writer,base=self.setup_repository();target=writer/path;target.parent.mkdir(parents=True,exist_ok=True);target.write_text('{}\n');self.git(writer,'add','.');self.git(writer,'commit','-m','Changed acquisition input');upstream=self.git(writer,'rev-parse','HEAD');self.git(writer,'push','origin','master');self.git(root,'fetch','origin','master')
    with self.assertRaises(ValueError):publication.inputs(root,base,upstream)
 def test_changed_custom_adapter_cannot_inherit_an_old_independence_proof(self):
  root,writer,base=self.setup_repository()
  with (root/publication.CUSTOM_COLLECTOR).open('a')as h:h.write('\n# New acquisition dependency requires explicit review.\n')
  self.git(root,'add',publication.CUSTOM_COLLECTOR);self.git(root,'commit','-m','New custom adapter before acquisition');self.git(root,'push','origin','master');base=self.git(root,'rev-parse','HEAD');self.git(writer,'pull','--ff-only')
  for path in publication.INDEPENDENT:write(writer/path,{'value':'new-independent'})
  self.git(writer,'add','.');self.git(writer,'commit','-m','Independent output after new acquisition');self.git(writer,'push','origin','master');upstream=self.git(writer,'rev-parse','HEAD');self.git(root,'fetch','origin','master')
  with self.assertRaisesRegex(ValueError,'Custom exposure acquisition changed'):publication.inputs(root,base,upstream)
 def test_financial_check_failure_never_pushes_observations(self):
  root,writer,base=self.setup_repository();current=read('baseline.json');first=next(iter(current));current[first]['sourceUrl']='https://example.org/unvalidated';write(root/publication.REGISTRY,current)
  for path in publication.INDEPENDENT:write(writer/path,{'value':'new-valid-independent'})
  self.git(writer,'add','.');self.git(writer,'commit','-m','Independent writer');self.git(writer,'push','origin','master');remote_before=self.git(writer,'rev-parse','HEAD')
  env={**os.environ,'VALIDATED_DATA_CHECK':'echo "Financial merged-tree validation failed" >&2; exit 1'}
  result=subprocess.run(['bash','scripts/commit-validated-data.sh','Must not publish',publication.REGISTRY],cwd=root,env=env,capture_output=True,text=True)
  self.assertNotEqual(result.returncode,0);self.assertEqual(self.git(root,'ls-remote','origin','refs/heads/master').split()[0],remote_before)

class MixedWisdomTreePublication(unittest.TestCase):
 """The unmodified failed cron receipt must retain its allocation errors."""
 flush=ExposurePublication.flush

 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.addCleanup(self.tmp.cleanup)
  self.root=Path(self.tmp.name)
  fixture=ROOT/'scripts/fixtures/exposure-expansion-20261122.json.gz'
  data=json.loads(gzip.decompress(fixture.read_bytes()))
  self.baseline=data['baseline']
  self.report=data['report']
  self.started=data['started']
  self.current=copy.deepcopy(self.baseline)
  for row in self.report['shares']:
   if row['status']=='validated':
    self.current[row['isin']]=copy.deepcopy(row['record'])
  write(self.root/'scripts/exposure-etf-expansion.json',json.loads((ROOT/'scripts/exposure-etf-expansion.json').read_text()))

 def audit(self):
  self.flush()
  plan=self.report['resultContract']['inputPlan']
  with patch.object(publication,'git_bytes',return_value=json.dumps(self.baseline).encode()):
   return publication.audit(self.root,self.report,self.started,plan['codeSha'],
    run_id='45039697993',attempt='1',now=dt.datetime(2026,11,22,16,tzinfo=dt.timezone.utc))

 def test_mixed_report_accepts_only_independently_qualified_fields(self):
  self.assertEqual(self.audit(),36)
  outcome=next(row for row in self.report['resultContract']['outcomes'] if row['instrument']=='IE00BKLF1R75')
  self.assertEqual(outcome['status'],'failed')

 def test_retained_allocations_cannot_be_changed(self):
  row=next(row for row in self.report['shares'] if row['isin']=='IE00BKLF1R75')
  row['record']['sectors']['checkedAt']='2026-11-22'
  self.current[row['isin']]=copy.deepcopy(row['record'])
  with self.assertRaisesRegex(ValueError,'cache cannot certify'):
   self.audit()

 def test_collect_applies_only_the_already_qualified_recovery(self):
  import collect_exposure_expansion as collector

  isin = 'IE00BKLF1R75'
  archived = next(row for row in self.report['shares'] if row['isin'] == isin)
  plan = self.report['resultContract']['inputPlan']
  config = self.root / 'scripts/exposure-etf-expansion.json'
  output = self.root / publication.REGISTRY
  report_path = self.root / 'producer-report.json'
  checked = publication.instant(self.report['checkedAt'])
  clock = SimpleNamespace(datetime=SimpleNamespace(now=lambda _tz: checked), date=dt.date)

  for directory_browser in (False, True):
   with self.subTest(directory_browser=directory_browser):
    write(output, self.baseline)
    result = {**copy.deepcopy(archived['record']), 'isin': isin,
              **copy.deepcopy({key: archived[key] for key in ('unavailable', 'collectionErrors', 'sourceAttempts')})}
    result.pop('countries')
    if not directory_browser:
     # The runs on Nov 20/21 had these same rankings validation errors and a successful HTTP directory call.
     result['collectionErrors'] = [error for error in result['collectionErrors'] if error['field'] != 'aum-primary-http']
     for source in result['sourceAttempts']:
      for attempt in source.get('transportAttempts', []):
       if attempt.get('status') == 'downloaded':
        attempt['transport'] = 'http'
    args = ['collector', '--only', isin, '--apply', '--report', str(report_path)]
    with patch.object(collector, 'CONFIG', config), patch.object(collector, 'OUTPUT', output), \
         patch.object(collector, 'dt', clock), patch.object(collector, 'collect', return_value=result), \
         patch.object(collector, 'merge_collection', return_value={isin: archived['record']}), \
         patch('sys.argv', args), contextlib.redirect_stdout(io.StringIO()) as log:
     if directory_browser:
      collector.main()
     else:
      with self.assertRaises(SystemExit) as failure:
       collector.main()
      self.assertEqual(failure.exception.code, 1)
    native = json.loads(report_path.read_text())
    row, = native['shares']
    outcome = next(o for o in finish(native, plan)['resultContract']['outcomes'] if o['instrument'] == isin)
    self.assertEqual(outcome['status'], 'failed')
    self.assertEqual(row['collectionErrors'], result['collectionErrors'])
    self.assertEqual(row['sourceAttempts'], result['sourceAttempts'])
    published = json.loads(output.read_text())
    if directory_browser:
     self.assertEqual(row['status'], 'validated')
     self.assertIn('Qualified fallback', log.getvalue())
     self.assertEqual(published[isin], archived['record'])
     for field in ('countries', 'sectors', 'holdings'):
      self.assertEqual(published[isin][field], self.baseline[isin][field])
    else:
     self.assertEqual(row['status'], 'failed')
     self.assertNotIn('record', row)
     self.assertIn('Missing/duplicate rankings security identifiers', log.getvalue())
     self.assertEqual(published, self.baseline)




class WisdomTreeAIIsolation(unittest.TestCase):
 def test_precise_book_and_failed_aum_survive_independent_renewal(self):
  proof=json.loads((ROOT/'scripts/fixtures/wtai-aum-conflict-20261212.json').read_text())
  row,previous=proof['row'],proof['previous']
  share=next(x for x in json.loads((ROOT/'scripts/exposure-etf-expansion.json').read_text())['instruments']
             if x['isin']==row['isin'])
  def accept(candidate):
   return publication.qualified_publication_fallback(candidate,proof['outcome'],share,
      dt.datetime.fromisoformat(proof['checkedAt']),previous)
  self.assertFalse(accept(row))
  publication.prefer_precise_rankings(row, previous)
  self.assertTrue(accept(row))
  self.assertEqual(proof['outcome']['status'],'failed')
  self.assertEqual(row['record']['aum'],previous['aum'])
  self.assertNotEqual(row['record']['characteristics'],previous['characteristics'])
  for field in publication.RANKINGS:
   self.assertEqual(row['record'][field],previous[field])
  for change in (lambda r:r['record']['aum'].update(amount=1),
                 lambda r:r['record']['performance'].update(years={}),
                 lambda r:r['pageRankings']['sectors']['rows'][0].update(weightPct=1),
                 lambda r:r['pageRankings']['countries']['rows'].pop(),
                 lambda r:r['pageRankings']['holdings'].update(asOf='2026-12-11'),
                 lambda r:r['record']['holdings'].update(checkedAt='2026-12-13'),
                 lambda r:r.update(isin='IE00BKLF1R75'),
                 lambda r:r['sourceAttempts'][0]['comparison']['directory'].update(scope='share')):
   altered=copy.deepcopy(row)
   change(altered)
   self.assertFalse(accept(altered))


class BatteryAumIsolation(unittest.TestCase):
 def test_only_independent_battery_fields_can_move(self):
  import copy, datetime, json
  from validate_exposure_publication import qualified_publication_fallback
  proof=json.loads((ROOT/'scripts/fixtures/battery-aum-conflict-20261210.json').read_text())
  row=proof['row']
  configured=next(x for x in json.loads((ROOT/'scripts/exposure-etf-expansion.json').read_text())['instruments']
                  if x['isin']==row['isin'])
  previous=copy.deepcopy(row['record'])
  def accept(candidate):
   return qualified_publication_fallback(candidate,proof['outcome'],configured,
       datetime.datetime.fromisoformat(proof['checkedAt']),previous)
  self.assertTrue(accept(row))
  self.assertEqual(proof['outcome']['status'],'failed')
  for change in (lambda r:r['record']['aum'].update(checkedAt='2026-12-12'),
                 lambda r:r['record']['performance'].update(years={}),
                 lambda r:r['record']['countries'].update(sha256=''),
                 lambda r:r['collectionErrors'].append({'field':'holdings'}),
                 lambda r:r['sourceAttempts'][0]['comparison']['directory'].update(currency='EUR')):
   altered=copy.deepcopy(row)
   change(altered)
   self.assertFalse(accept(altered))


if __name__=='__main__':unittest.main()


class PairedAum(unittest.TestCase):
 def test_verified_api_replay_is_not_rounded_html(self):
  field=dict(sourceUrl='https://dataspanapi.wisdomtree.com/funddetails/rankings/?ticker=WTAI%20LN&isoCode=en-GB',
             checkedAt='2026-12-12',asOf='2026-12-10',rankClassificationID=6,sha256='a'*64)
  for digest in ['a'*64,'b'*64]:
   entry=dict(field,checkedAt='2026-12-14',sha256=digest)
   row=dict(isin='IE00BDVPNG13',record=dict(countries=entry))
   publication.prefer_precise_rankings(row,dict(countries=field))
   self.assertEqual(row['record']['countries'],entry if digest==field['sha256'] else field)

 def test_new_identity_pdf_must_leave_the_entire_api_book_intact(self):
  pdf='https://dataspanapi.wisdomtree.com/pdr/documents/FACTSHEET/UCITS/EU/EN-GB/IE00BDVPNG13'
  old=dict(sourceUrl='https://dataspanapi.wisdomtree.com/funddetails/rankings/?ticker=WTAI%20LN&isoCode=en-GB',
           rankClassificationID=6,asOf='2026-12-14',checkedAt='2026-12-15',sha256='a'*64,
           identityAsOf='2026-10-30',identitySha256='b'*64,identitySourceUrl=pdf,rows=[dict(weightPct=10)])
  perf=dict(sourceUrl=pdf,asOf='2026-11-30',sha256='c'*64,checkedAt='2026-12-16')
  fresh=dict(old,identityAsOf=perf['asOf'],identitySha256=perf['sha256'],checkedAt=perf['checkedAt'],modifiedAt=perf['checkedAt'])
  for delta in ({},dict(rows=[dict(weightPct=11)]),dict(sha256='d'*64),dict(identitySourceUrl=pdf+'x'),
                dict(identityAsOf='2026-10-30'),dict(identitySha256='e'*64),dict(modifiedAt='2026-12-17')):
   row=dict(isin='IE00BDVPNG13',record=dict(performance=perf,countries={**fresh,**delta}))
   publication.prefer_precise_rankings(row,dict(countries=old))
   self.assertEqual(row['record']['countries'],old if delta else fresh)

 def test_unilateral_control_or_different_observation_cannot_publish(self):
  from issuer_routes import ROUTES
  share = dict(isin='IE00BKLF1R75',sourceUrl='https://example.test/issuer')
  day=dt.datetime(2026,12,14,tzinfo=dt.timezone.utc)
  proof=dict(amount=1,currency='USD',scope='fund',asOf='2026-12-14')
  page=dict(proof,sourceUrl=share['sourceUrl'],sha256='a'*64,checkedAt='2026-12-14')
  other=dict(proof,sourceUrl=ROUTES['wisdomtree']['fundDirectory'],sha256='b'*64)
  for change in ({'amount':2},{'scope':'share-class'},{'asOf':'2026-12-13'},
                 {'sha256':None},{'currency':'EUR'},{'sourceUrl':share['sourceUrl']}):
   with self.assertRaises(ValueError):
    publication.verify_aum_pair({'aum':dict(page,directoryProof={**other,**change})},{},share,day)
  with self.assertRaises(ValueError):publication.verify_aum_pair({'aum':page},{},share,day)
  publication.verify_aum_pair({'aum':dict(page,directoryProof=other)},{},share,day)

 def test_isolation_requires_unchanged_aum_and_allocation_and_verified_pdf(self):
  from issuer_routes import ROUTES
  isin='IE00BKLF1R75'
  pdf='https://dataspanapi.wisdomtree.com/pdr/documents/FACTSHEET/UCITS/EU/EN-GB/'+isin
  url=ROUTES['wisdomtree']['fundDirectory']
  share=dict(isin=isin,factsheetUrl=pdf)
  day=dt.datetime(2026,12,14,tzinfo=dt.timezone.utc)
  old=json.loads(gzip.decompress((ROOT/'scripts/fixtures/exposure-expansion-20261122.json.gz').read_bytes()))['baseline'][isin]
  row=dict(isin=isin,record=copy.deepcopy(old),
           sourceAttempts=[dict(url=pdf,status='validated'),dict(url=url,status='quarantined',fields=['aum'],directory={'sha256':'a'*64})],
           collectionErrors=[dict(field='aum',phase='validation',url=url,retainedPrimary=False)]+[
            dict(field=k,phase='validation',networkAttempted=True,reason='Missing/duplicate rankings security identifiers')
            for k in publication.RANKINGS])
  row['record'].update(sourceUrl=pdf,performance={**old['performance'],'sourceUrl':pdf,'checkedAt':'2026-12-14'})
  outcome=dict(operationAttempted=True,status='failed',field='aum, countries, holdings, sectors')
  self.assertTrue(publication.isolated_pdf(row,outcome,share,day,old))
  for change in (lambda r:r['record']['aum'].update(amount=0),lambda r:r['record']['holdings'].update(rows=[]),
                 lambda r:r['sourceAttempts'].clear(),lambda r:r['record']['performance'].update(years={}),
                 lambda r:r['record']['performance'].update(sourceUrl=url),lambda r:r['collectionErrors'].pop()):
   changed=copy.deepcopy(row)
   change(changed)
   self.assertFalse(publication.isolated_pdf(changed,outcome,share,day,old))

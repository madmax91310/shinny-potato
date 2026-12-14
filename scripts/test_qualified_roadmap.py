"""Exact issuer identity, dated metrics and signed hedge holdings."""
import copy,datetime as dt,json,pathlib,unittest
from unittest.mock import patch
from collect_qualified_exposures import collect_one,holdings_sectors,retain_listing_evidence,retain_omitted_yield
ROOT=pathlib.Path(__file__).resolve().parents[1]
class QualifiedRoadmap(unittest.TestCase):
 def test_partial_listing_refresh_preserves_prior_quote_proof_and_date(self):
  row=dict(mic='XLON',ticker='HEAL',currency='USD',symbol='HEAL.L',sourceUrl='https://issuer.test/share',checkedAt='2026-10-16',evidenceId='IE00BYZK4776-XLON-HEAL-USD')
  previous=dict(isin='IE00BYZK4776',pageSha256='a'*64,listings=[row])
  current=dict(isin=previous['isin'],pageSha256='b'*64,listings=[dict(row,mic='XPAR',currency='EUR',symbol='HEALI.PA',checkedAt='2026-10-17',evidenceId='IE00BYZK4776-XPAR-HEAL-EUR')])
  archive=retain_listing_evidence({},[previous,current])
  self.assertEqual(len(archive[previous['isin']]),2)
  self.assertEqual(archive[previous['isin']][0],dict(row,sha256='a'*64))
  self.assertEqual(retain_listing_evidence(archive,[previous]),archive)
  self.assertEqual(retain_listing_evidence({},[previous,current],{row['evidenceId']}),{previous['isin']:[dict(row,sha256='a'*64)]})
  with self.assertRaises(ValueError):retain_listing_evidence({},[dict(previous,isin='IE00B4L5Y983')])
  with self.assertRaises(ValueError):retain_listing_evidence({},[dict(previous,pageSha256=None)])

 def setUp(self):
  self.body=json.loads((ROOT/'scripts/fixtures/official-documents/roadmap-govt-5-7.json').read_text())
  self.config=next(c for c in json.loads((ROOT/'scripts/qualified-exposure-sources.json').read_text())['instruments']if c['id']=='euro-govt-5-7')
  self.now=dt.datetime(2026,10,14,tzinfo=dt.timezone.utc)
 def collect(self):
  with patch('collect_qualified_exposures.get_text',return_value=json.dumps(self.body)):return collect_one(self.config,self.now)
 def test_exact_share_and_independent_metric_dates(self):
  r=self.collect();self.assertEqual(r['isin'],'IE00B4WXJG34');self.assertEqual(r['currency'],'EUR')
  self.assertEqual(r['metrics']['modelOad']['value'],5.46267)
  self.assertEqual(r['metrics']['modelOad']['asOf'],'2026-10-13')
  self.assertIn('does not include fees',r['metrics']['yieldToWorst']['method'])
  self.assertEqual(r['metrics']['twelveMonTrlYld']['scope'],'Exact share, trailing 12 months')
 def test_isolated_invalid_yield_and_recovery(self):
  from qualified_physical_allocation import contract_results
  from collect_qualified_exposures import qualify_yield_update
  old=self.collect()
  points=self.body['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']
  source=points['yieldToWorst']
  for invalid in [None,{},dict(source,value=True),dict(source,asOfDate=20270101),
                  dict(source,infoBubble='Currency-hedged yield'),dict(source,active=False),
                  dict(source,asOfDate=20261012),dict(source,value=source['value']+1)]:
   with self.subTest(invalid=invalid):
    points['yieldToWorst']=invalid
    candidate=self.collect()
    qualify_yield_update(candidate,old,self.config)
    self.assertTrue(candidate['yieldToWorstUnavailable'])
    self.assertEqual(candidate['metrics'],old['metrics'])
    self.assertEqual(candidate['countries'],old['countries'])
    result=contract_results([self.config],{'records':[candidate],'excluded':[]})
    self.assertEqual(result['errors'][0]['field'],'yieldToWorst')
    self.assertEqual(result['successes'][0]['id'],self.config['isin'])
  points.pop('yieldToWorst')
  fresh=self.collect()
  qualify_yield_update(fresh,None,self.config)
  result=contract_results([self.config],{'records':[fresh],'excluded':[]})
  self.assertIn('No prior yield',result['errors'][0]['error'])
  self.assertNotIn('yieldToWorst',fresh['metrics'])
  points['yieldToWorst']=source
  renewed=self.collect()
  qualify_yield_update(renewed,candidate,self.config)
  self.assertNotIn('yieldToWorstUnavailable',renewed)
  self.assertEqual(renewed['metrics'],old['metrics'])

 def test_missing_exact_yield_stays_failed_without_replacing_its_proof(self):
  from qualified_physical_allocation import contract_results
  old=self.collect()
  points=self.body['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']
  points['fxHedgedYield']=points.pop('yieldToWorst')
  candidate=self.collect()
  self.assertNotIn('yieldToWorst',candidate['metrics'])
  self.assertNotIn('fxHedgedYield',candidate['metrics'])
  with self.assertRaisesRegex(ValueError,'missing or observation date regressed'):
   retain_omitted_yield(copy.deepcopy(candidate),old,{})
  retain_omitted_yield(candidate,old,self.config)
  self.assertEqual(candidate['metrics']['yieldToWorst'],old['metrics']['yieldToWorst'])
  results=contract_results([self.config],{'records':[candidate],'excluded':[]})
  self.assertEqual([row['id'] for row in results['errors']],['qualified-yield:'+self.config['isin']])
  self.assertEqual([row['id'] for row in results['successes']],[self.config['isin']])
  regression=copy.deepcopy(old)
  regression['metrics']['yieldToWorst']['asOf']='2026-01-01'
  with self.assertRaisesRegex(ValueError,'missing or observation date regressed'):
   retain_omitted_yield(regression,old,self.config)

 def test_equity_metrics_keep_their_definition_and_reject_fractional_counts(self):
  points=self.body['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']
  points['numHoldings']={'value':24,'asOfDate':20261013,'infoBubble':'Excludes cash and derivatives'}
  points['priceEarnings']={'value':21.16,'asOfDate':20261013,'infoBubble':'Negative earnings excluded'}
  r=self.collect()
  self.assertEqual(r['metrics']['numHoldings']['unit'],'positions')
  self.assertEqual(r['metrics']['priceEarnings']['method'],'Negative earnings excluded')
  points['numHoldings']['value']=24.5
  with self.assertRaises(ValueError):self.collect()
 def test_other_share_is_rejected(self):
  self.config['isin']='IE00B441G979'
  with self.assertRaises(ValueError):self.collect()
 def test_bad_metric_cannot_replace_observation(self):
  m=self.body['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']['modelOad']
  for value in [True,float('nan'),-1,101]:
   m['value']=value
   with self.assertRaises(ValueError):self.collect()
  m['value']=5;m['asOfDate']=20271013
  with self.assertRaises(ValueError):self.collect()
 def test_signed_hedge_values_are_not_renormalised(self):
  points={k:{'value':v}for k,v in {'sectorName':['Information Technology','Financials','Cash'],'holdingPercent':[60,41,-1],'assetClass':['Equity','Equity','Forwards']}.items()}
  body={'componentsByNameMap':{'holdings':{'containersByNameMap':{'all':{'dataPointsByNameMap':points}}}}}
  rows=holdings_sectors(body,'2026-10-13')['rows']
  self.assertEqual([r['weightPct']for r in rows],[60,41,-1]);self.assertEqual(sum(r['weightPct']for r in rows),100)
  points['sectorName']['value'].pop()
  with self.assertRaises(ValueError):holdings_sectors(body,'2026-10-13')
 def test_wholly_absent_country_table_uses_exact_dated_holdings(self):
  p=self.body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap']['geography']['subContainersByNameMap']['countries']['dataPointsByNameMap']
  p['type']['value']=None;p['fund']['value']=None
  r=self.collect()
  self.assertTrue(r['countries']['rows'])
  self.assertEqual(r['countries']['asOf'],r['holdings']['asOf'])
  self.assertIn('Country of risk',r['countries']['method'])
  self.assertIsNone(p['type']['value'],'Raw issuer evidence must remain unchanged')
  p['type']['value']=['France']
  with self.assertRaises((ValueError,TypeError)):self.collect()
if __name__=='__main__':unittest.main()

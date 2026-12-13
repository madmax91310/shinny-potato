import copy,datetime as dt,gzip,json,unittest
from unittest.mock import patch
from pathlib import Path
from collect_etf_pilot import collect,parse_share,allocation
from apply_etf_collection import merge_collection
from ishares_sector_fallback import classified_position_allocation
ROOT=Path(__file__).resolve().parents[1];ISIN='IE00B6R52259';NOW=dt.datetime(2026,10,26,12,tzinfo=dt.timezone.utc)
class PartialAllocationRecovery(unittest.TestCase):
 def setUp(self):
  self.body=json.loads(gzip.decompress((ROOT/'reports/donnees-consolidees-2026-10-24/preuves/reprise-20261026/IE00B6R52259-exposures-primary.json.gz').read_bytes()))
  self.share=next(s for s in json.loads((ROOT/'scripts/etf-pilot.json').read_text())['instruments']if s['isin']==ISIN)
  self.baseline={ISIN:{'currency':'USD'}}
 def collect(self,body):return collect({'instruments':[self.share]},self.baseline,NOW,fetch=lambda *a,**k:json.dumps(body))
 def holdings(self,body):return body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
 def test_real_response_restores_allocations_without_certifying_unknown_security(self):
  report=self.collect(self.body);self.assertEqual(report['failures'],[]);r=report['shares'][0]
  self.assertTrue(r['performance']['years']);self.assertGreater(r['aum']['amount'],0)
  self.assertEqual({x['field']for x in r['collectionErrors']},{'countries-primary','sectors-primary'})
  self.assertTrue(all(x['fallbackQualified']for x in r['collectionErrors']))
  self.assertEqual(r['sectors']['positionCount'],1662);self.assertEqual(r['sectors']['unidentifiedSecurityCount'],1)
  self.assertAlmostEqual(r['sectors']['unidentifiedWeightPct'],.0001)
  for field in ['countries','countriesRisk','sectors']:
   self.assertAlmostEqual(sum(x['weightPct']for x in r[field]['rows']),99.99994)
   self.assertFalse(r[field]['overlapQualified'])
  self.assertEqual(r['aum']['scope'],'share-class')
 def test_bad_sector_preserves_its_old_values_and_dates_but_updates_other_fields(self):
  b=copy.deepcopy(self.body);self.holdings(b)['sectorName']['value'][0]='Unknown classification'
  report=self.collect(b);self.assertEqual(report['failures'],[]);r=report['shares'][0]
  self.assertFalse(r['sectors']['rows']);self.assertTrue(r['countries']['rows']);self.assertTrue(r['performance']['years'])
  old={'currency':'USD','productId':self.share['productId'],'sectors':{'asOf':'2026-10-19','checkedAt':'2026-10-20','rows':[{'name':'Information Technology','weightPct':100}]}}
  merged=merge_collection(report,{ISIN:old},self.baseline)[ISIN]
  self.assertEqual(merged['sectors'],old['sectors']);self.assertEqual(merged['aum']['checkedAt'],'2026-10-26')
  self.assertTrue(any(x['field']=='sectors-primary'and not x['fallbackQualified']for x in r['collectionErrors']))
 def test_financial_subindustry_is_exact_and_unknown_table_stays_unverified(self):
  isin='IE00B4JNQZ49'
  share=next(s for s in json.loads((ROOT/'scripts/etf-pilot.json').read_text())['instruments'] if s['isin']==isin)
  label='Commercial & Residential Mortgage Finance'
  sectors={'asOf':'2026-12-10','rows':[{'name':'Diversified Banks','weightPct':99.81},{'name':label,'weightPct':0.19}]}
  observation={'isin':isin,'productId':280523,'currency':'USD','rawComponents':{},'characteristics':{'distribution':'Accumulating'},'sectors':sectors,
               'performance':{'currency':'USD','basis':'fund','method':'calendar-year NAV total return, income reinvested, fund fees included','years':{'2025':14.6}}}
  def replay():
   with patch('collect_etf_pilot.fetch_product',return_value=({},'https://www.blackrock.com/',[])), \
        patch('collect_etf_pilot.parse_share_with_dated_holdings',return_value=copy.deepcopy(observation)), \
        patch('ishares_metrics.parse_metrics',return_value={}):
    return collect({'instruments':[{**share,'collectHoldings':False}]},{isin:{'currency':'USD'}},dt.datetime(2026,12,12,tzinfo=dt.timezone.utc))
  report=replay()
  self.assertFalse(report['failures'])
  first=merge_collection(report,{}, {})[isin]
  self.assertEqual(first['sectors']['rows'][-1],{'name':label,'label':label,'weightPct':0.19})
  report['shares'][0]['productId']=123
  with self.assertRaisesRegex(ValueError,'Unknown issuer sector'):
   merge_collection(report,{}, {})
  first['sectors']['checkedAt']='2026-12-10'
  first['performance']['checkedAt']='2026-12-10'
  sectors['rows'][-1]['name']='Unknown sub-industry'
  report=replay()
  self.assertFalse(report['shares'][0]['collectionErrors'][0]['fallbackQualified'])
  merged=merge_collection(report,{isin:first},{})[isin]
  self.assertEqual(merged['sectors'],first['sectors'])
  self.assertEqual(merged['performance']['checkedAt'],'2026-12-12')
 def test_partial_weight_count_date_and_scope_are_refused_for_allocations(self):
  for defect in ['count','weight','date','scope','duplicate']:
   b=copy.deepcopy(self.body);h=self.holdings(b)
   if defect=='count':b['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']['numHoldings']['value']+=1
   elif defect=='weight':h['holdingPercent']['value'][0]-=.1
   elif defect=='date':h['asOfDate']['value']=20261022
   elif defect=='scope':b['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']['productStructure']['value']='Synthetic'
   else:
    for key in ['isin','issueName','ticker','exchange','marketCurrencyCode']:h[key]['value'][1]=h[key]['value'][0]
   with self.subTest(defect=defect),self.assertRaises(ValueError):classified_position_allocation(b,self.share,NOW)
 def test_wrong_fund_or_currency_never_publishes_partial_values(self):
  for key,value in [('productId',1),('currencyCode','EUR')]:
   b=copy.deepcopy(self.body);b[key]=value;r=self.collect(b)
   self.assertEqual(r['shares'],[]);self.assertEqual(len(r['failures']),1)
class StaleCountriesKeepIndependentFields(unittest.TestCase):
 def setUp(self):
  self.body=json.loads(gzip.decompress((ROOT/'scripts/fixtures/ishares-stale-country-20261116/IE00B1FZS350.json.gz').read_bytes()))
  self.isin='IE00B1FZS350';self.now=dt.datetime(2026,11,16,12,tzinfo=dt.timezone.utc)
  self.share=next(s for s in json.loads((ROOT/'scripts/etf-pilot.json').read_text())['instruments']if s['isin']==self.isin)
  self.baseline={self.isin:{'currency':'USD'}}
 def collect(self,body):return collect({'instruments':[self.share]},self.baseline,self.now,fetch=lambda *a,**k:json.dumps(body))
 def test_stale_country_does_not_block_valid_calendar_and_other_fields(self):
  report=self.collect(self.body);self.assertEqual(report['failures'],[])
  r=report['shares'][0]
  self.assertEqual(r['countries']['asOf'],'2026-11-13')
  self.assertIn('Country of risk',r['countries']['method'])
  self.assertEqual(r['rawComponents']['exposureBreakdowns']['containersByNameMap']['geography']['subContainersByNameMap']['countries']['dataPointsByNameMap']['asOf']['value'],20261001)
  self.assertTrue(r['performance']['years']);self.assertGreater(r['aum']['amount'],0)
  self.assertTrue(r['sectors']['rows'])
  self.assertTrue(any(x['field']=='countries-primary' and x['fallbackQualified']for x in r['collectionErrors']))
  self.assertEqual(len(r['holdings']['rows']),10)
  self.assertIsNot(r['holdings'].get('complete'),True)
 def test_old_country_values_and_clocks_survive_independent_publication(self):
  b=copy.deepcopy(self.body)
  b['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']['holdingPercent']['value'].pop()
  report=self.collect(b);self.assertEqual(report['failures'],[])
  self.assertTrue(any(x['field']=='countries-primary' and not x['fallbackQualified']for x in report['shares'][0]['collectionErrors']))
  country=self.body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap']['geography']['subContainersByNameMap']['countries']
  old_country={**allocation(country,self.now-dt.timedelta(days=1)),'checkedAt':'2026-11-15'}
  old={'currency':'USD','productId':self.share['productId'],'countries':old_country}
  merged=merge_collection(report,{self.isin:old},self.baseline)[self.isin]
  self.assertEqual(merged['countries'],old_country)
  self.assertEqual(merged['performance']['checkedAt'],'2026-11-16')
  self.assertEqual(merged['aum']['checkedAt'],'2026-11-16')
 def test_date_limit_and_identity_and_return_currency_guards_remain(self):
  country=self.body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap']['geography']['subContainersByNameMap']['countries']
  self.assertEqual(allocation(country,self.now-dt.timedelta(days=1))['asOf'],'2026-10-01')
  with self.assertRaisesRegex(ValueError,'stale issuer snapshot'):allocation(country,self.now)
  for key,value in [('productId',1),('currencyCode','EUR')]:
   b=copy.deepcopy(self.body);b[key]=value;r=self.collect(b)
   self.assertEqual(r['shares'],[]);self.assertEqual(len(r['failures']),1)
  b=copy.deepcopy(self.body)
  calendar=b['componentsByNameMap']['performance']['containersByNameMap']['returns']['subContainersByNameMap']['calendar']['dataPointsByNameMap']
  calendar['returnsByCurrency']['value']['annualNav']='EUR'
  r=self.collect(b);self.assertEqual(r['shares'],[]);self.assertEqual(len(r['failures']),1)
  b=copy.deepcopy(self.body)
  facts=b['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
  facts['productStructure']['value']='Synthetic'
  facts['fundMethodologyTypeCode']['value']='Synthetic Replication'
  r=self.collect(b);self.assertEqual(r['shares'],[]);self.assertEqual(len(r['failures']),1)
 def test_all_six_observed_stale_country_failures_opt_in_to_existing_isolation(self):
  wanted={'IE00B1FZS350','IE00B3F81R35','IE00B4WXJJ64','IE00B66F4759','IE00BF3N7094','IE00BFZPF546'}
  selected=[s for s in json.loads((ROOT/'scripts/etf-pilot.json').read_text())['instruments']if s['isin']in wanted]
  self.assertEqual({s['isin']for s in selected},wanted)
  for share in selected:
   self.assertIs(share.get('isolateAllocationFailures'),True)
   self.assertEqual(share.get('expectedStructure'),'Physical')
class AdditionalStaleCountriesKeepIndependentFields(unittest.TestCase):
 def setUp(self):
  self.isin='IE00B2NPKV68';self.now=dt.datetime(2026,11,16,12,tzinfo=dt.timezone.utc)
  self.body=json.loads(gzip.decompress((ROOT/'scripts/fixtures/ishares-stale-country-20261116/IE00B2NPKV68.json.gz').read_bytes()))
  self.share=next(s for s in json.loads((ROOT/'scripts/additional-etf-sources.json').read_text())['instruments']if s['isin']==self.isin)
 def refresh(self,body,current=None):
  from refresh_additional_etf import refresh
  # Exercise the ordinary additional-issuer adapter; only transport is replayed.
  def replay(config,baseline,now=None):return collect(config,baseline,now,fetch=lambda *a,**k:json.dumps(body))
  with patch('collect_etf_pilot.collect',side_effect=replay):
   return refresh({'instruments':[self.share]},current or {},{self.isin:{'currency':'USD'}},self.now)
 def test_additional_adapter_records_fresh_fields_and_keeps_primary_failure(self):
  merged,report=self.refresh(self.body);r=report['shares'][0]
  self.assertEqual(r['status'],'validated')
  self.assertTrue(any(x['field']=='countries-primary' and x['fallbackQualified']for x in r['collectionErrors']))
  value=merged[self.isin]
  self.assertEqual(value['countries']['asOf'],'2026-11-13')
  self.assertIn('Country of risk',value['countries']['method'])
  self.assertEqual(value['performance']['checkedAt'],'2026-11-16')
  self.assertTrue(value['performance']['years'])
  self.assertEqual(len(value['holdings']['rows']),10)
  self.assertIsNot(value['holdings'].get('complete'),True)
 def test_double_failure_keeps_country_values_and_dates_while_calendar_updates(self):
  b=copy.deepcopy(self.body)
  b['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']['holdingPercent']['value'].pop()
  country=self.body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap']['geography']['subContainersByNameMap']['countries']
  old_country={**allocation(country,self.now-dt.timedelta(days=1)),'checkedAt':'2026-11-15'}
  old={self.isin:{'currency':'USD','productId':self.share['productId'],'countries':old_country}}
  merged,report=self.refresh(b,old)
  self.assertEqual(report['shares'][0]['status'],'validated')
  self.assertTrue(any(x['field']=='countries-primary' and not x['fallbackQualified']for x in report['shares'][0]['collectionErrors']))
  self.assertEqual(merged[self.isin]['countries'],old_country)
  self.assertEqual(merged[self.isin]['performance']['checkedAt'],'2026-11-16')
 def test_additional_identity_failure_never_records_other_values(self):
  b=copy.deepcopy(self.body);b['productId']=1
  merged,report=self.refresh(b)
  self.assertEqual(report['shares'][0]['status'],'failed');self.assertNotIn(self.isin,merged)
  b=copy.deepcopy(self.body)
  facts=b['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
  facts['productStructure']['value']='Synthetic'
  facts['fundMethodologyTypeCode']['value']='Synthetic Replication'
  merged,report=self.refresh(b)
  self.assertEqual(report['shares'][0]['status'],'failed');self.assertNotIn(self.isin,merged)
 def test_additional_stale_country_routes_use_existing_isolation(self):
  wanted={'IE00B2NPKV68','IE00BFM6T814','IE00B3F81K65','IE00BZ048462'}
  selected=[s for s in json.loads((ROOT/'scripts/additional-etf-sources.json').read_text())['instruments']if s['isin']in wanted]
  self.assertEqual({s['isin']for s in selected},wanted)
  for s in selected:
   self.assertIs(s.get('isolateAllocationFailures'),True)
   self.assertEqual(s.get('expectedStructure'),'Physical')
if __name__=='__main__':unittest.main()

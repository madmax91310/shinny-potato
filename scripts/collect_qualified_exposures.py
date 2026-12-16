"""Collect complete exact-share issuer records; no assisted or cached source handoff."""
import copy
import argparse, datetime as dt, hashlib, json, re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from collect_etf_pilot import product_data_url, parse_share_with_dated_holdings, source_date, replication_characteristics, read_blackrock_response, partial_holdings_response
from collect_etf_holdings import parse_holdings, collect_holdings, independent_holdings
from data_automation import get_text, UTC, write_json_atomic
from apply_etf_collection import merge_collection
ROOT=Path(__file__).resolve().parents[1]
MICS={'London Stock Exchange':'XLON','Deutsche Boerse Xetra':'XETR','Xetra':'XETR','Euronext Amsterdam':'XAMS','Nyse Euronext - Euronext Paris':'XPAR','Borsa Italiana':'ETFP','SIX Swiss Exchange':'XSWX'}
def holdings_sectors(body,as_of):
  points=body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
  sectors={}
  names=points['sectorName']['value'];weights=points['holdingPercent']['value'];kinds=points['assetClass']['value']
  if not names or not len(names)==len(weights)==len(kinds):raise ValueError('Truncated holdings sector columns')
  for name,weight,kind in zip(names,weights,kinds):
   label=name if kind=='Equity' else 'Cash and/or Derivatives'
   if not label:raise ValueError('Missing equity sector')
   sectors[label]=sectors.get(label,0)+weight
  return {'asOf':as_of,'method':'Sector of all published holdings, signed cash/derivatives included, no renormalisation','rows':[{'name':k,'weightPct':round(v,6)}for k,v in sectors.items()]}

def collect_one(config,now):
 audit={}
 try:return _collect_one(config,now,audit)
 except Exception as error:
  if audit.get('primaryAllocationChecks'):error.primaryAllocationChecks=audit['primaryAllocationChecks']
  if audit.get('sourceAttempts'):error.sourceAttempts=[*audit['sourceAttempts'],*getattr(error,'sourceAttempts',[])]
  raise

def _collect_one(config,now,audit):
 share={**config,'currency':config.get('currency','USD'),'collectHoldings':True,'requireFullHistory':False}
 url=product_data_url(share).replace('holdings.all','holdings.all%2Clistings%2CfundamentalsAndRisk')
 body,raw,attempts,url=read_blackrock_response(url,share,get_text)
 if attempts:audit['sourceAttempts']=attempts
 components=body['componentsByNameMap']
 facts=components['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
 v=lambda key:facts[key]['value']
 share['distribution']=v('useOfProfitsCode')
 # Hedged funds can publish gross exposure breakdowns. Use the complete signed
 # positions instead, without renormalising them or confusing exposure with NAV.
 from qualified_physical_allocation import prepare
 parse_body,allocation_evidence=prepare(body,share,now,url,raw,audit)
 if config.get('compositionFromHoldings'):parse_body=copy.deepcopy(parse_body)
 # A wholly unpublished country table is absent data, not a malformed one.
 # Preserve the raw response and use the exact dated holdings fallback below.
 published=parse_body.get('componentsByNameMap',{}).get('exposureBreakdowns',{}).get('containersByNameMap',{})
 country_points=published.get('geography',{}).get('subContainersByNameMap',{}).get('countries',{}).get('dataPointsByNameMap',{})
 if country_points and country_points.get('type',{}).get('value') is None and country_points.get('fund',{}).get('value') is None:
  parse_body=copy.deepcopy(parse_body)
  parse_body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap'].pop('geography',None)
 if config.get('compositionFromHoldings'):parse_body['componentsByNameMap'].pop('exposureBreakdowns',None)
 result=parse_share_with_dated_holdings(parse_body,share,now,fetch=get_text)
 if not result.get('performance',{}).get('years'):raise ValueError('No complete annual NAV total return yet')
 try:
  holdings,countries=parse_holdings(body,share,now) if isinstance(body,dict) else collect_holdings(components['holdings'],share,now)
 except (ValueError,KeyError,TypeError):
  if (not isinstance(body,dict) or config.get('compositionFromHoldings')
      or not partial_holdings_response(body,share['isin'],share['productId'],share['currency'])):
   raise
  holdings,countries,field_attempts=independent_holdings(share,now,get_text)
  attempts.extend(field_attempts);audit['sourceAttempts']=attempts
 result['holdings']=holdings
 if config.get('compositionFromHoldings'):
  result['sectors']=holdings_sectors(body,holdings['asOf'])
  result['countries']=countries
 if allocation_evidence:result.update(allocation_evidence)
 if not result['countries'].get('rows'):
  result['countries']=countries
  for error in result.get('collectionErrors',[]):
   if error.get('field')=='countries-primary':error['fallbackQualified']=True
 if any(not result[field].get('rows') for field in ['holdings','countries','sectors']):raise ValueError('Incomplete issuer composition')
 page_url=url
 name=body.get('fundName')
 if not name or not name.startswith('iShares '):raise ValueError('Missing official fund name')
 points=components['listings']['containersByNameMap']['default']['dataPointsByNameMap']
 keys=['exchange','ticker','currencyCode','listingDate','ric']
 arrays={key:points[key]['value']for key in keys}
 if len({len(a)for a in arrays.values()})!=1:raise ValueError('Misaligned listing columns')
 listings=[]
 for cells in zip(*(arrays[key]for key in keys)):
  exchange,ticker,currency,listing_date,ric=cells
  if exchange in MICS and currency in ['USD','EUR'] and ticker and ric:
   market=MICS[exchange]
   market_name={'XETR':'Xetra','XPAR':'Euronext Paris'}.get(market,exchange)
   listings.append(dict(ticker=ticker,exchange=market_name,excerpt=' | '.join(str(v)for v in cells),mic=market,currency=currency,symbol=ric,sourceUrl=url,checkedAt=now.date().isoformat(),evidenceId=f'{config["isin"]}-{market}-{ticker}-{currency}'))
 if not listings:raise ValueError('No fully identified official listing')
 # Prefer USD London for historical calculations; the sheet uses the same exact listing.
 listing=sorted(listings,key=lambda x:(x['currency']!='USD',x['mic']!='XLON',x['ticker']))[0]
 result.update(name=name,sourceUrl=url,listing=listing,listings=listings)
 result['characteristics']={'terPct':result['terPct'],'index':result['index'],'distribution':result['distribution'],'domicile':v('domicile'),**replication_characteristics(facts, combined=True),'inceptionDate':str(v(config.get('inceptionField','inceptionDate')))}
 if v('ucitsCompliantFlag')!='Yes' or v('assetClass')!=config.get('fundAssetClass',config.get('holdingsAssetClass','Equity')):raise ValueError('Unexpected UCITS/asset class')
 metrics=components.get('fundamentalsAndRisk',{}).get('containersByNameMap',{}).get('default',{}).get('dataPointsByNameMap',{})
 result['metrics']={}
 for field,label,unit,low,high in [('modelOad','Duration effective','ans',0,100),('weightedAvgLife','Maturité moyenne pondérée','ans',0,100),('yieldToWorst','Rendement actuariel moyen (YTM/YTW)','%',-20,100),('twelveMonTrlYld','Rendement des distributions sur 12 mois','%',0,100),('numHoldings','Nombre de positions hors liquidités et dérivés','positions',1,100000),('priceEarnings','PER du portefeuille selon l’émetteur','fois',0,1000),('priceBook','Cours / actif net comptable selon l’émetteur','fois',0,1000),('volatilitySourced3YrAnnualized','Volatilité annualisée sur 3 ans','%',0,200)]:
  try:
   point=metrics.get(field,{})
   if not isinstance(point,dict):raise ValueError('Malformed issuer metric')
   if point.get('value') is None:continue
   if field=='yieldToWorst' and config.get('isolateMissingYieldToWorst'):
    # Legacy issuer documents omit unit metadata. Never override an explicit
    # contradiction with the unit implied by the field name.
    if point.get('unit') not in (None, '%') or point.get('prefix') not in (None, ''):
     raise ValueError('Issuer yield unit changed')
    if point.get('formattedValue') is not None:
     from decimal import Decimal
     display=str(point['formattedValue']).strip()
     if not re.fullmatch(r'[+-]?[0-9]+(?:[.][0-9]+)?%', display):
      raise ValueError('Issuer yield display is not a percentage')
     shown=Decimal(display[:-1])
     if type(point['value']) not in (int,float) or not low<=point['value']<=high:
      raise ValueError('Invalid yield')
     if abs(shown-Decimal(str(point['value']))) > Decimal('0.5').scaleb(shown.as_tuple().exponent):
      raise ValueError('Issuer yield display disagrees with value')
    definition=point.get('infoBubble') or ''
    if (point.get('active') is False or not isinstance(definition,str)
        or not all(term in definition.lower() for term in ('yield-to-worst','net asset value','does not include fees'))):
     raise ValueError('Unqualified issuer yield definition')
   value=point['value']
   if isinstance(value,bool) or not isinstance(value,(int,float)) or not low<=value<=high or (field=='numHoldings' and value!=int(value)):raise ValueError('Invalid issuer metric: '+field)
   result['metrics'][field]={'value':value,'label':label,'unit':unit,'asOf':source_date(point['asOfDate'],now),'checkedAt':now.date().isoformat(),'sourceUrl':url,'method':point.get('infoBubble',''),'scope':'Fund portfolio' if field!='twelveMonTrlYld' else 'Exact share, trailing 12 months'}
  except (KeyError,ValueError,TypeError):
   if field!='yieldToWorst' or not config.get('isolateMissingYieldToWorst'):raise
   result['yieldToWorstRefusal']='Invalid issuer yieldToWorst value, method or economic date'
 if config.get('isolateMissingYieldToWorst') and 'yieldToWorst' not in result['metrics']:
  result['yieldToWorstUnavailable']=True
 if config.get('currencyHedge') is True and 'Hedged' not in result['index']:raise ValueError('Hedge benchmark changed')
 result['checkedAt']=now.isoformat();result['pageSha256']=hashlib.sha256(raw.encode()).hexdigest();result.pop('rawComponents',None)
 if attempts:result['sourceAttempts']=attempts
 return result

def retain_omitted_yield(record, previous, config):
 # A different issuer yield can include currency carry. Keep the original
 # metric's exact value and control date until the original field is available.
 before = (previous or {}).get('metrics', {})
 metrics = record.get('metrics', {})
 omitted = 'yieldToWorst' not in metrics
 if config.get('isolateMissingYieldToWorst') and omitted:
  record['yieldToWorstUnavailable'] = True
  if 'yieldToWorst' in before:
   record['metrics'] = {**metrics, 'yieldToWorst': copy.deepcopy(before['yieldToWorst'])}
 if any(key not in record.get('metrics', {}) or record['metrics'][key]['asOf'] < metric['asOf']
        for key, metric in before.items()):
  raise ValueError('Issuer metric missing or observation date regressed')


def qualify_yield_update(record, previous, config):
 # Compare only after the caller has checked share identity and currency.
 old=(previous or {}).get('metrics',{}).get('yieldToWorst')
 new=record.get('metrics',{}).get('yieldToWorst')
 if config.get('isolateMissingYieldToWorst') and old and new:
  if new['asOf'] < old['asOf'] or (new['asOf']==old['asOf'] and new['value']!=old['value']):
   record['yieldToWorstRefusal']='Older or conflicting issuer yieldToWorst'
   del record['metrics']['yieldToWorst']
 retain_omitted_yield(record,previous,config)


def retain_listing_evidence(archive, records, required_ids=None):
 result={isin:[dict(row) for row in rows] for isin,rows in archive.items()}
 for record in records:
  if not record:continue
  isin=record['isin'];rows={(row['mic'],row['ticker'],row['currency']):row for row in result.get(isin,[])}
  for listing in record.get('listings',[]):
   if required_ids is not None and listing.get('evidenceId') not in required_ids:continue
   row=dict(listing);row['sha256']=row.get('sha256') or record.get('pageSha256')
   if not row.get('sourceUrl','').startswith('https://') or not re.fullmatch('[a-f0-9]{64}',row.get('sha256') or '') or not row.get('checkedAt') or not row.get('evidenceId','').startswith(isin+'-'):
    raise ValueError('Listing archive requires exact dated issuer evidence')
   key=(row['mic'],row['ticker'],row['currency'])
   if key not in rows or row['checkedAt']>=rows[key]['checkedAt']:rows[key]=row
  result[isin]=list(rows.values())
 return result

def newer_compatible_aum(preferred, candidate):
 """Select only a genuinely later observation of the same financial amount.

 Existing captures retain every timestamp. Same-date contradictions, scope and
 currency differences are not resolved by retrieval time or registry order.
 """
 if not preferred:return copy.deepcopy(candidate)
 if not candidate:return copy.deepcopy(preferred)
 compatible=all(preferred.get(k)==candidate.get(k) for k in ('scope','currency'))
 if (compatible and preferred.get('scope') in ('fund','share-class')
     and re.fullmatch(r'\d{4}-\d{2}-\d{2}',candidate.get('asOf',''))
     and (candidate['asOf']>preferred.get('asOf','')
          or (candidate['asOf']==preferred.get('asOf') and candidate.get('amount')==preferred.get('amount')
              and candidate.get('checkedAt','')>preferred.get('checkedAt','')))):
  return copy.deepcopy(candidate)
 return copy.deepcopy(preferred)

def retain_existing_records(shared, qualified):
 """Join saved observations without certifying a new source consultation."""
 current=copy.deepcopy(shared);old=copy.deepcopy(qualified)
 for record in old.values():
  isin=record['isin'];saved=record['automatedRecord']
  active=current.setdefault(isin,copy.deepcopy(saved))
  if active.get('currency')!=saved.get('currency') or active.get('productId')!=saved.get('productId'):
   raise ValueError('Stored exact-share identity/currency conflict')
  a,b=saved.get('aum'),active.get('aum')
  chosen=newer_compatible_aum(a,b)
  if chosen:saved['aum']=chosen
  chosen=newer_compatible_aum(b,a)
  if chosen:active['aum']=chosen
 return current,old

def main():
 p=argparse.ArgumentParser();p.add_argument('--apply',action='store_true');p.add_argument('--output',type=Path,required=True);p.add_argument('--only',nargs='+');args=p.parse_args()
 configs=json.loads((ROOT/'scripts/qualified-exposure-sources.json').read_text())['instruments'];now=dt.datetime.now(UTC)
 if args.only:configs=[c for c in configs if c['id']in args.only]
 def one(c):
  try:return {'record':collect_one(c,now)}
  except Exception as e:return {'id':c['id'],'isin':c['isin'],'error':str(e),**({'primaryAllocationChecks':e.primaryAllocationChecks}if hasattr(e,'primaryAllocationChecks')else{}),**({'sourceAttempts':e.sourceAttempts}if hasattr(e,'sourceAttempts')else{})}
 with ThreadPoolExecutor(max_workers=4)as pool:rows=list(pool.map(one,configs))
 report={'checkedAt':now.isoformat(),'records':[x['record']for x in rows if 'record'in x],'excluded':[x for x in rows if 'record'not in x]}
 if args.apply:
  path=ROOT/'src/data/qualified-exposure-etfs.json';old=json.loads(path.read_text())if path.exists()else{}
  listing_path=ROOT/'src/data/qualified-listing-records.json';listing_archive=json.loads(listing_path.read_text())if listing_path.exists()else{}
  history_sources=json.loads((ROOT/'scripts/monthly-automation.json').read_text())['series']+json.loads((ROOT/'scripts/non-bond-monthly-sources.json').read_text())['series']
  required_listing_ids={source['listingEvidenceId'] for source in history_sources if source.get('listingEvidenceId')}
  current,old=retain_existing_records(json.loads((ROOT/'src/data/automated-etf.json').read_text()),old);valid=[]
  for r in report['records']:
   previous=old.get(r['id']);
   if previous and (previous['isin']!=r['isin']or previous['currency']!=r['currency']):raise ValueError('Share identity changed')
   try:
    config = next(c for c in configs if c['isin'] == r['isin'])
    merge_input = r
    qualify_yield_update(r, previous, config)
    if r.get('yieldToWorstUnavailable'):
     # Never pass a retained observation to the merge's fresh-source path.
     merge_input = {**r, 'metrics': {k:v for k,v in r['metrics'].items() if k != 'yieldToWorst'}}
    merged=merge_collection({'checkedAt':now.isoformat(),'shares':[merge_input]},current,{})
    if previous and any(r[field]['asOf']<previous[field]['asOf']for field in ['countries','sectors','holdings','aum']):raise ValueError('Observation date regressed')
    # A partial current list cannot erase the dated proof of an active history.
    listing_archive=retain_listing_evidence(listing_archive,[previous,r],required_listing_ids)
    current=merged;r['automatedRecord']=merged[r['isin']];old[r['id']]=r;valid.append(r)
   except (ValueError,KeyError,TypeError)as e:report['excluded'].append({'id':r['id'],'isin':r['isin'],'error':str(e),**({'primaryAllocationChecks':r['primaryAllocationChecks']}if r.get('primaryAllocationChecks')else{})})
  report['records']=valid
  current,old=retain_existing_records(current,old)
  # Refresh dated chart evidence separately from the native NAV tables.
  # A changed table cannot reuse an old proof (exact rows and date required).
  from verify_dca_signed import verify
  for isin, fund in current.items():
   try:
    proof=verify({isin:fund}, now).get(isin)
    if proof:fund['signedProof']=proof
   except (ValueError, KeyError, TypeError, OSError) as error:
    report.setdefault('signedEvidenceErrors', {})[isin]=str(error)
    print(f'::warning::Signed exposure verification failed for {isin}')
  write_json_atomic(path,old)
  write_json_atomic(listing_path,listing_archive)
  write_json_atomic(ROOT/'src/data/automated-etf.json',current)
 active=json.loads((ROOT/'src/data/qualified-exposure-etfs.json').read_text())if (ROOT/'src/data/qualified-exposure-etfs.json').exists()else{}
 for row in report['excluded']:row['active']=row['id']in active
 if any(c.get('allocationFallback') or c.get('isolateAllocationFailures') or c.get('isolateMissingYieldToWorst') for c in configs):
  from qualified_physical_allocation import contract_results
  report['contractResults']=contract_results(configs,report)
 write_json_atomic(args.output,report)
 print(json.dumps({'qualified':[r['id']for r in report['records']],'excluded':report['excluded']},ensure_ascii=False))
 # Unqualified launch candidates stay excluded; failure of an already active record is fatal.
 active=json.loads((ROOT/'src/data/qualified-exposure-etfs.json').read_text())if (ROOT/'src/data/qualified-exposure-etfs.json').exists()else{}
 if any(x['id']in active for x in report['excluded']):raise SystemExit(1)
if __name__=='__main__':__import__('producer_report_contract').run('collect_qualified_exposures', main)

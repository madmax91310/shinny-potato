"""Complete physical equity holdings, kept separately from editorial top tens."""
import argparse, datetime as dt, json, re, hashlib, copy, time
import http.client
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit, parse_qs, urlencode, parse_qsl
from data_automation import get_json, get_text, UTC, write_json_atomic, reject
from observation_status import holdings_status
from holding_fingerprint import economic_sha
from collect_etf_holdings import parse_holdings
from collect_etf_pilot import partial_holdings_response, read_blackrock_response, published_holdings_retry_url
from holdings_reconciliation import reconcile_positions, HoldingsPerimeterError, HoldingsSourceError
from qualified_cash_rights import cash_right_for_company_perimeter as qualified_cash_right
from qualified_corporate_identities import qualified_corporate_identity
ROOT=Path(__file__).resolve().parents[1]
EXPLICIT_OTHER_SECTOR_SHARES = {'IE00BF4RFH31', 'IE00BKM4GZ66', 'IE00BMG6Z448'}
def ranking_nav_downgrade(isin, previous, candidate, now):
    """Preserve a dated native book; a newer ranking cannot prove its NAV basis.

    This is retention, not new admission of the previous book: consumer identity,
    completeness and freshness checks remain mandatory on its original dates.
    """
    if candidate.get('weightBasis')!='issuer-fund-ranking-unqualified-nav-denominator':
        return None
    from wisdomtree_api_holdings import CLASS_CONFIG
    config=CLASS_CONFIG.get(isin)
    if not config or (previous.get('sourceUrl')!=f'https://www.wisdomtree.com/api/fund-holdings/{config["classId"]}'
            or previous.get('subjectIsin')!=isin or previous.get('scope')!='complete-equity-sleeve-with-published-cash'
            or previous.get('basis')!='fund' or previous.get('complete')is not True
            or previous.get('navReconciliation',{}).get('normalizationApplied')is not False):
        return None
    return {'kind':'unqualified-ranking-nav-denominator','subjectIsin':isin,
        'asOf':candidate['asOf'],'checkedAt':now.isoformat(),'sourceUrl':candidate['sourceUrl'],
        'sha256':candidate.get('sha256'),'financialDataQualified':False,'normalizationApplied':False,
        'weightBasis':candidate['weightBasis'],'rowCount':len(candidate['rows']),
        'publishedEquityWeightPct':sum(r['weightPct']for r in candidate['rows']),
        'retainedAsOf':previous.get('asOf'),'retainedSourceSha256':previous.get('sha256'),
        'accessAttempts':candidate.get('accessAttempts',[]),
        'reason':'Native book unavailable; Fund ranking has no qualified NAV denominator. Original dated native book retained; no source-success date renewed. '+next((str(a.get('error',''))[:800] for a in candidate.get('accessAttempts',[]) if a.get('status')=='unavailable' and a.get('sourceUrl')==previous.get('sourceUrl')),'')}


def collect_blackrock_complete(config,now,fetch=get_text,sleep=time.sleep, *, snapshot=None):
    """Collect the exact share, optionally replaying an issuer-published date for indices."""
    product=parse_qs(urlsplit(config['url']).query).get('portfolioId',[])
    if len(product)!=1:raise ValueError('Missing exact BlackRock product identifier')
    share={'isin':config['isin'],'productId':product[0],'currency':config.get('currency'),'collectHoldings':True}
    body,raw,attempts,url=read_blackrock_response(config['url'],share,fetch,sleep,25_000_000)
    if config.get('currency') and body.get('currencyCode') != config['currency']:
        raise ValueError('Wrong BlackRock currency')
    digest=hashlib.sha256(raw.encode()).hexdigest()
    partial=partial_holdings_response(body,config['isin'],product[0],config.get('currency'))
    identity_proof={}
    if snapshot and partial:
        raise ValueError('Incomplete identity response during index recovery')
    if partial or snapshot:
        if snapshot:
            requested=dt.date.fromisoformat(snapshot).strftime('%Y%m%d')
            route=urlsplit(url)
            query=dict(parse_qsl(route.query),component='holdings.all',asOfDate=requested)
            dated_url=route._replace(query=urlencode(query)).geturl()
        else:
            dated_url,requested=published_holdings_retry_url(body,url)
        if requested and dated_url!=url:
            # Only identity/classification references are reused. Every position,
            # weight, price, currency and exposure comes from ONE dated book.
            facts=body['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
            if snapshot and (facts['indexSeriesName']['value'] != config['benchmark']
                             or facts['isin']['value'] != config['isin']
                             or str(body['productId']) != product[0]
                             or body['currencyCode'] != config['currency']):
                raise ValueError('Dated index recovery identity mismatch')
            identity_proof={'identitySourceUrl':url,'identitySha256':digest,
                'identityMethod':'Exact share ISIN, physical structure and asset class from separate issuer product facts; dated holdings product and currency independently matched; no NAV or exposure table borrowed'}
            try:
                dated_raw=fetch(dated_url,('application/json',),25_000_000)
                dated=json.loads(dated_raw,parse_constant=lambda value:reject('Invalid JSON number: '+value))
                if str(dated.get('productId'))!=product[0] or dated.get('currencyCode')!=body['currencyCode']:
                    raise ValueError('Wrong exact product or currency in published dated holdings')
                stated_isin=dated.get('componentsByNameMap',{}).get('keyFundFacts',{}).get('containersByNameMap',{}).get('default',{}).get('dataPointsByNameMap',{}).get('isin',{}).get('value')
                if stated_isin is not None and stated_isin!=config['isin']:
                    raise ValueError('Wrong exact share in published dated holdings')
                positions=dated['componentsByNameMap']['holdings']
                stamp=positions['containersByNameMap']['all']['dataPointsByNameMap']['asOfDate']['value']
                if str(stamp)!=requested:
                    raise ValueError('Issuer did not return the requested published holdings snapshot')
                body={'productId':dated['productId'],'currencyCode':dated['currencyCode'],
                      'componentsByNameMap':{'holdings':positions,'keyFundFacts':{'containersByNameMap':{
                          'default':{'dataPointsByNameMap':{key:copy.deepcopy(facts[key])for key in ('isin','productStructure','assetClass')}}}}}}
                raw=dated_raw;url=dated_url;digest=hashlib.sha256(raw.encode()).hexdigest()
                attempts.append({'url':url,'attempt':3,'status':'received-dated-holdings',
                                 'requestedAsOfDate':requested,'sha256':digest})
                partial=None
            except Exception as error:
                error.sourceAttempts=attempts
                raise
    if partial:
        state='absent' if partial=='missing-holdings-component' else 'empty'
        raise ValueError('BlackRock exact-share holdings component '+state+' after two bounded attempts: '+json.dumps(attempts))
    try:
        record,securities=parse_complete(body,config['isin'],url,now,config.get('fundAssetClass','Equity'))
    except HoldingsPerimeterError as error:
        error.diagnostic.update(subjectIsin=config['isin'],sourceUrl=url,sha256=digest,checkedAt=now.isoformat())
        raise
    record['sha256']=digest
    # The digest belongs to the actual holdings response, which may be
    # different from the identity response. Bind only after the final fetch.
    if config.get('bindIndexBook', True):
        bind_index_book(record,share['isin'],product[0],body['currencyCode'])
    if identity_proof:
        record.update(identity_proof)
        attempts[-1]['status']='validated'
    if attempts:record['sourceAttempts']=attempts
    return record,securities


def bind_index_book(record,isin,product,currency):
    record.update(subjectIsin=isin,productId=product,currency=currency)
    if 'compositionFacts' in record:
        composition=record['compositionFacts']
        for field in ('countries','sectors'):
            composition[field].update({k:record[k] for k in
                ('subjectIsin','productId','currency','basis','sourceUrl','sha256')})

def physical_ssga_page(page):
    from bs4 import BeautifulSoup
    soup=BeautifulSoup(page,'html.parser')
    values=[]
    for row in soup.select('tr'):
        label=row.find('th');value=row.find('td')
        if label and value and label.get_text(' ',strip=True) in ('Replication Method','Méthode de Réplication','Méthode de réplication','Replikationsmethode'):
            values.append(value.get_text(' ',strip=True))
    return len(values)==1 and values[0] in ('Replicated','Optimised','Optimized','Optimisé','Optimisée','Réplication','Optimiert')

def parse_complete(body,isin,url,now,fund_asset_class="Equity"):
    localized=False
    facts=body['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
    if facts['isin']['value']!=isin:raise ValueError('Wrong exact share identity')
    if facts.get('productStructure',{}).get('value')=='Physisch' and facts.get('assetClass',{}).get('value')=='Aktien':
        # Literal issuer translations only; no geographic/sector translation is inferred.
        localized=True;body=copy.deepcopy(body)
        facts=body['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
        facts['productStructure']['value']='Physical';facts['assetClass']['value']='Equity'
        points=body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
        points['assetClass']['value']=[{'Aktien':'Equity','Geldmarkt':'Cash'}.get(v,v) for v in points['assetClass']['value']]
    if fund_asset_class not in ('Equity','Real Estate') or facts.get('productStructure',{}).get('value')!='Physical' or facts.get('assetClass',{}).get('value')!=fund_asset_class:raise ValueError('Only explicitly qualified physical equity or listed real-estate funds are supported')
    product=parse_qs(urlsplit(url).query)['portfolioId'][0]
    h,_=parse_holdings(body,{'productId':product,'currency':body['currencyCode']},now)
    p=body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
    keys=['isin','issueName','holdingPercent','assetClass','countryOfRisk','sectorName','ticker','marketCurrencyCode','exchange']
    cols=[p[k]['value'] for k in keys]
    if len({len(c) for c in cols})!=1:raise ValueError('Misaligned holdings')
    # Reuse only the literal issuer labels already qualified for this exact
    # German share. The allocations use the holdings' own date and weights.
    translated_allocations = localized and isin == 'DE0002635307'
    if translated_allocations:
        from collect_ishares_german import COUNTRIES, SECTORS
    rows=[]; securities=[]; allocations={'countries':{},'sectors':{}}; classified=True
    positions=[];selected=[];qualified_excluded=[];qualified_identities=[]
    for security,name,weight,kind,country,sector,ticker,currency,exchange in zip(*cols):
        positions.append({'isin':security,'name':name,'weightPct':weight,'assetClass':kind,
                          'ticker':ticker,'currency':currency,'exchange':exchange,'country':country})
        if kind=='Equity' and (isinstance(weight,bool) or not isinstance(weight,(int,float)) or not __import__('math').isfinite(weight) or weight<0):raise ValueError('Invalid or short equity position')
        if kind!='Equity' or weight==0:continue
        cash_right=qualified_cash_right(positions[-1],h['asOf'])
        if cash_right:
            # Retain this valued source position and the publisher's original
            # Equity class in the NAV reconciliation; exclude only the claim
            # from the company-share perimeter, without inventing an ISIN.
            qualified_excluded.append(cash_right)
            continue
        identity=qualified_corporate_identity(positions[-1],h['asOf'],isin,now)
        if identity:
            qualified_identities.append(identity)
            security=identity['qualifiedIsin']
            positions[-1]['sourceIsin']=positions[-1]['isin']
            positions[-1]['isin']=security
        selected.append(len(positions)-1)
        rows.append({'isin':security,'name':name,'weightPct':weight})
        if translated_allocations:
            country = COUNTRIES.get(country.strip()) if isinstance(country,str) else None
            sector = SECTORS.get(sector.strip()) if isinstance(sector,str) else None
        # BlackRock explicitly puts some valued equity lines in its « Other »
        # sector bucket. Keep their weights unclassified in the fund breakdown;
        # this does not assign the securities a sector or admit a missing label.
        sector_bucket = 'Non classé' if isin in EXPLICIT_OTHER_SECTOR_SHARES and not localized and sector == 'Other' else sector
        if (localized and not translated_allocations) or not all(isinstance(v,str) and v.strip() and v.strip().casefold() not in ('-', 'unknown', 'other') for v in (country,sector_bucket)):
            classified=False
        else:
            for field,label in [('countries',country),('sectors',sector_bucket)]:
                allocations[field][label]=allocations[field].get(label,0)+weight
        if not localized and re.fullmatch(r'[A-Z]{2}[A-Z0-9]{9}[0-9]',security or ''):
            securities.append({'isin':security,'name':name,'country':None if localized else country,'sector':None if localized else sector,'ticker':ticker,'currency':currency,'exchange':exchange})
    total=sum(r['weightPct'] for r in rows)
    if not rows:raise ValueError('No physical equity composition')
    reconciliation=reconcile_positions(positions,selected,h['asOf'])
    if total>100.5:
        raise HoldingsPerimeterError(f'Equity NAV weights {total:.6f}% exceed the existing 100.5% limit; published net NAV {reconciliation["publishedNetWeightPct"]:.6f}%; excluded classes {json.dumps(reconciliation["excludedWeightPctByType"],sort_keys=True)}; unsupported gross/net perimeter, no renormalisation',
            {'kind':'unsupported-gross-net-perimeter','subjectIsin':isin,'asOf':h['asOf'],
             'benchmark':facts.get('indexSeriesName',{}).get('value'),
             'navReconciliation':reconciliation,'financialDataQualified':False})
    record={'asOf':h['asOf'],'basis':'fund','sourceUrl':url,'complete':True,'rows':rows,'navReconciliation':reconciliation,'method':'Complete physical equity holdings from the exact BlackRock share; original NAV weights, non-equity positions excluded, no renormalisation'}
    if qualified_excluded:
        record['qualifiedExcludedPositions']=qualified_excluded
        record['method']+='; documented contingent cash rights retained outside company shares with their original value and source classification'
    if qualified_identities:
        record['qualifiedIdentityPositions']=qualified_identities
        record['method']+='; exact issuer corporate-action identity references retained separately from original source positions'
    # Attributes and equity weights come from these exact dated holdings, never
    # the independently dated exposure tables or a later security lookup.
    if classified and total <= 100:
        record['compositionFacts']={'asOf':h['asOf'],'basis':'fund','method':'same-snapshot-equity-country-of-risk-and-sector',
            **{field:{'asOf':h['asOf'],'rows':[{'name':label,'weightPct':weight} for label,weight in sorted(values.items(),key=lambda item:-item[1])]}
               for field,values in allocations.items()}}
    return record,securities

def attach_composition(book, allocations, method, source_url, digest):
    fields = ('countries', 'sectors')
    if all(allocations.get(field, {}).get('asOf') == book['asOf'] and
           allocations[field].get('rows') for field in fields):
        book['compositionFacts'] = {
            'asOf': book['asOf'], 'basis': 'fund', 'method': method,
            **{field: {**allocations[field], 'sourceUrl': source_url, 'sha256': digest}
               for field in fields},
        }
    return book


ACWI_ALTERNATE = ('https://www.ssga.com/ch/en_gb/institutional/etfs/'
                  'state-street-spdr-msci-all-country-world-ucits-etf-acc-spyy-gy')

ACWI_IMI_ALTERNATE = ('https://www.ssga.com/it/en_gb/institutional/etfs/'
                      'state-street-spdr-msci-all-country-world-investable-market-ucits-etf-acc-spyi-gy')
ACWI_ROUTES = {
    'IE00B44Z5B48': ('en-CH', ACWI_ALTERNATE, 'MSCI ACWI (All Country World Index) Index', 'Accumulation'),
    'IE00B3YLTY66': ('en-IT', ACWI_IMI_ALTERNATE,
                     'MSCI ACWI IMI (All Country World Investable Market Index) Index', 'Thesaurierend'),
}


def dated_acwi_allocations(book, share, page, primary, now, fetch):
    """Only for a dated lag. Never change the book, or mix two allocation pages."""
    fields = ('countries', 'sectors')
    route = ACWI_ROUTES.get(share['isin'])
    if route is None:
        return
    locale, alternate, benchmark, distribution = route
    if (share['currency'] != 'USD'
            or book.get('compositionFacts') or not book.get('complete')
            or primary.get('index') != benchmark
            or primary.get('distribution') != distribution
            or not all(primary.get(k, {}).get('rows') and
                       primary[k].get('asOf') and primary[k]['asOf'] < book['asOf'] for k in fields)
            or primary['countries']['asOf'] != primary['sectors']['asOf']):
        return
    from bs4 import BeautifulSoup
    from urllib.parse import urljoin
    from collect_ssga_etf import Inputs, parse_page
    links = BeautifulSoup(page, 'html.parser').select(f'link[rel~=alternate][hreflang={locale}]')
    if len(links) != 1 or links[0].get('href') != alternate:
        return
    attempt = {'url': alternate, 'status': 'unavailable',
               'primaryUrl': book['identitySourceUrl'], 'primarySha256': book['identitySha256'],
               'primaryAsOf': primary['countries']['asOf']}
    book.setdefault('sourceAttempts', []).append(attempt)
    try:
        body = fetch(alternate, ('text/html',), 6_000_000)
        attempt['sha256'] = hashlib.sha256(body.encode()).hexdigest()
        result, path = parse_page(body, {**share, 'collectComposition': True}, now)
        inputs = Inputs()
        inputs.feed(body)
        if (not path or urljoin(alternate, path) != book['sourceUrl']
                or result['index'] != primary['index'] or result['distribution'] != 'Accumulation'
                or inputs.data['fund-quick-info']['attrs']['fund-assetclass-en']['value'] != 'Equity'
                or not physical_ssga_page(body)):
            raise ValueError('Different ACWI identity or holdings link')
        if not all(result.get(k, {}).get('asOf') == book['asOf'] and
                   result[k].get('basis') == 'fund' and result[k].get('rows') for k in fields):
            raise ValueError('Different ACWI allocation dates or scope')
    except (ValueError, KeyError, TypeError, OSError, http.client.HTTPException) as error:
        attempt['reason'] = type(error).__name__ + ': ' + str(error)[:160]
        return
    attach_composition(book, result, 'same-date-state-street-published-allocations',
                       alternate, attempt['sha256'])
    book.update(identitySourceUrl=alternate, identitySha256=attempt['sha256'])
    attempt.update(status='validated', asOf=book['asOf'])


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--apply',action='store_true');ap.add_argument('--only',nargs='+');ap.add_argument('--output',type=Path,required=True);args=ap.parse_args()
    config={**json.loads((ROOT/'scripts/dca-complete-holdings-sources.json').read_text()),**json.loads((ROOT/'scripts/generated-holdings-sources.json').read_text())};now=dt.datetime.now(UTC)
    path=ROOT/'src/data/dca-complete-holdings.json';previous=json.loads(path.read_text()) if path.exists() else {}
    if args.only:
        if set(args.only)-set(config):raise ValueError('Unknown complete holdings selection')
        config={k:v for k,v in config.items() if k in args.only}
    errors={};fresh={};evidence={};rejected={}
    proxy_isins = {proxy['isin'] for proxy in json.loads(
        Path(__file__).with_name('index-company-sources.json').read_text())['physicalProxies'].values()}
    identities={**json.loads((ROOT/'scripts/dca-equity-identities.json').read_text()),**json.loads((ROOT/'scripts/dca-equity-extra-identities.json').read_text())}
    wanted=set(identities.values())
    def one(item):
        isin,c=item
        try:
            from collect_physical_holdings import COLLECTORS
            if c.get('parser') in COLLECTORS:
                return isin, (COLLECTORS[c['parser']](c, now), []), None
            if c.get('parser') == 'ssga':
                from collect_ssga_etf import allocation, parse_page, parse_holdings, get_xlsx, Inputs
                from urllib.parse import urljoin
                from bs4 import BeautifulSoup
                page=get_text(c['sourceUrl'],('text/html',),6_000_000)
                page_hash=hashlib.sha256(page.encode()).hexdigest()
                result,path=parse_page(page,c,now)
                inputs=Inputs();inputs.feed(page)
                if inputs.data['fund-quick-info']['attrs'].get('fund-assetclass-en',{}).get('value')!='Equity':raise ValueError('Only equity State Street funds are qualified')
                if not physical_ssga_page(page):raise ValueError('Physical State Street replication not confirmed')
                if not path:raise ValueError('Missing State Street holdings download')
                url=urljoin(c['sourceUrl'],path)
                raw=get_xlsx(url)
                h=parse_holdings(raw,c,now,complete=True);h.update(sourceUrl=url,sha256=hashlib.sha256(raw).hexdigest(),identitySourceUrl=c['sourceUrl'],identitySha256=page_hash,method='Complete physical equity securities published in the issuer workbook; cash excluded, no renormalisation')
                if isin in proxy_isins:
                    for field, component in [('countries', 'fund-geographical-breakdown'), ('sectors', 'fund-sector-breakdown')]:
                        if field not in result and component in inputs.data:
                            try:
                                result[field] = allocation(inputs.data[component], now)
                            except (KeyError, TypeError, ValueError):
                                # An incomplete page breakdown must not discard the validated book.
                                pass
                    attach_composition(h, result, 'same-date-state-street-published-allocations', c['sourceUrl'], page_hash)
                    dated_acwi_allocations(h, c, page, result, now, get_text)
                return isin,(h,[]),None
            if c.get('parser') == 'dws':
                from collect_dws_etf import parse_product, parse_holdings
                product = parse_product(json.loads(get_text(c['sourceUrl'], ('application/json',), 3_000_000)), c, now,
                                        portfolio_only=isin not in proxy_isins)
                if product.get('replication') != 'Direct Replication (physically)':
                    raise ValueError('Only physical DWS portfolios are qualified')
                url = c['sourceUrl'].rsplit('/', 1)[0] + '/holdings'
                body = json.loads(get_text(url, ('application/json',), 25_000_000))
                from dws_liquidity_funds import qualify_held_fund, SOURCES as LIQUIDITY_FUNDS, EQUITY_FUNDS
                fund_isins={p['header']['value'] for table in body.get('tables',[]) for p in table.get('values',[])
                            if p.get('column_5',{}).get('value')=='Mutual Fund' or p.get('header',{}).get('value') in (LIQUIDITY_FUNDS.keys()|EQUITY_FUNDS.keys())}
                qualifications={fund_isin:qualify_held_fund(fund_isin,now) for fund_isin in fund_isins}
                result = parse_holdings(body, c, now, url, complete=True, non_equity_funds=qualifications)
                h = result['completeHoldings']
                if isin in proxy_isins:
                    attach_composition(h, result, 'same-dws-holdings-payload-allocations', url, h['sha256'])
                return isin, (h, []), None
            return isin,collect_blackrock_complete({**c,'isin':isin,'bindIndexBook':isin in proxy_isins},now),None
        except Exception as e:return isin,None,e
    direct={isin:c for isin,c in config.items() if c.get('parser')!='lifestrategy-lookthrough'}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for isin,result,error in pool.map(one,direct.items()):
            if error:
                errors[isin]=str(error)
                if isinstance(error,HoldingsSourceError):rejected[isin]=error.diagnostic
                continue
            h,securities=result
            if (h.get('sourcePartial') and previous.get(isin,{}).get('complete') is True
                    and previous[isin].get('rows')
                    and all(re.fullmatch(r'[A-Z]{2}[A-Z0-9]{9}[0-9]',r.get('isin') or '') for r in previous[isin]['rows'])):
                errors[isin]='New partial source cannot replace the previously complete identified book'
                rejected[isin]=h['partialSourceProof']
                continue
            downgrade=ranking_nav_downgrade(isin,previous.get(isin,{}),h,now)
            if downgrade:
                errors[isin]=downgrade['reason']
                rejected[isin]=downgrade
                continue
            if previous.get(isin,{}).get('asOf','')>h['asOf']:
                errors[isin]='Date regression'+('; access attempts: '+json.dumps(h['accessAttempts'])[:2400] if h.get('accessAttempts') else '')
                rejected[isin]={'kind':'older-source-observation','subjectIsin':isin,
                    'asOf':h['asOf'],'checkedAt':now.isoformat(),
                    'retainedAsOf':previous[isin]['asOf'],
                    'sourceUrl':h['sourceUrl'],'sha256':h.get('sha256'),
                    'accessAttempts':h.get('accessAttempts',[]),'sourceAttempts':h.get('sourceAttempts',[]),
                    'financialDataQualified':False,'normalizationApplied':False}
                continue
            fresh[isin]={**h,'checkedAt':now.isoformat()}
            if h.get('sourcePartial'):
                # The subset can be renewed; the expected complete book still
                # fails, keeping the previous full-source-success clock.
                errors[isin]=h['partialSourceError']
                rejected[isin]=h['partialSourceProof']
            for r in securities:
                if r['isin'] not in wanted:continue
                if r['isin'] not in evidence or evidence[r['isin']]['asOf']<h['asOf']:evidence[r['isin']]={**r,'asOf':h['asOf'],'checkedAt':now.isoformat(),'sourceUrl':h['sourceUrl']}
    # Retain exact prior monthly books before a new source photograph replaces
    # them. No source clock or latest observation is changed by this cache.
    from lifestrategy_retained_holdings import carry_snapshots
    for isin,h in list(fresh.items()):
        try:fresh[isin]=carry_snapshots(isin,previous.get(isin,{}),h,now)
        except Exception as error:
            # One invalid retained input must not discard other sources.
            errors[isin]='Retained snapshot validation failed: '+str(error)
            fresh.pop(isin)
    restored_dependency_snapshots=[]
    derived={isin:c for isin,c in config.items() if c.get('parser')=='lifestrategy-lookthrough'}
    if derived:
        from lifestrategy_holdings import derive
        records=json.loads((ROOT/'src/data/lifestrategy.json').read_text())
        from lifestrategy_retained_holdings import restore_dependencies
        try:
            restored,restored_dependency_snapshots,restoration_errors=restore_dependencies({**previous,**fresh},records,derived,now,ROOT)
            # Only archival children change. Latest books and source-control
            # dates stay untouched; these are not fresh source observations.
            for key,h in restored.items():
                if key in fresh:fresh[key]=h
                else:previous[key]=h
        except Exception as error:
            # Individual derivations still run and keep their precise refusal;
            # a recovery failure is attached to them, never treated as a success.
            restoration_errors={key:str(error) for key in derived}
        for isin in derived:
            try:
                h=derive(isin,records[isin],{**previous,**fresh},errors,now)
                if previous.get(isin,{}).get('asOf','')>h['asOf']:raise ValueError('Date regression')
                # The derivation did not fetch its parent fund documents.
                # Keep the oldest real dependency control and its own validation clock.
                fresh[isin]=h
            except Exception as e:errors[isin]=str(e)+(('; retained snapshot recovery: '+restoration_errors[isin]) if isin in restoration_errors else '')
    if args.apply:
        write_json_atomic(path,{**previous,**fresh})
        ep=ROOT/'src/data/dca-security-classifications.json';old=json.loads(ep.read_text()) if ep.exists() else {}
        for isin,r in evidence.items():
            if r['asOf']>=old.get(isin,{}).get('asOf',''):old[isin]=r
        write_json_atomic(ep,old)
        status_path=ROOT/'src/data/dca-holdings-status.json'
        status=json.loads(status_path.read_text()) if status_path.exists() else {}
        for isin in config:
            old=status.get(isin,{})
            status[isin]=holdings_status(old,previous.get(isin,{}),fresh.get(isin),errors.get(isin),now)
            # Keep the rejected source's own clock separate from retained data.
            # A transport failure must not renew this diagnostic either.
            diagnostic=rejected.get(isin) or (old.get('lastRejectedObservation') if isin not in fresh else None)
            if diagnostic:status[isin]['lastRejectedObservation']=diagnostic
        write_json_atomic(status_path,status)
    # Bounded proof in the ordinary producer artifact, including PR runs that
    # deliberately do not commit or publish their acquired observations.
    observations={isin:{**{key:h[key] for key in ['positionDateSource','sourceStructure','weightBasis','accessAttempts','sourceAttempts','asOf','checkedAt','validatedAt','basis','scope','sourceUrl','sourceUrls','sha256','method','identitySourceUrl','identitySha256','identityAsOf','identityMethod','shareSourceUrl','shareAsOf','shareSha256','shareDiscoverySourceUrl','shareDiscoverySha256','shareDocumentAdvertisedAsOf','shareDocumentPublicationDate','shareCatalogueReferenceDate','shareSourceAttempts','settlementCashProof','qualifiedExcludedPositions','qualifiedIdentityPositions','sourcePartial','partialSourceProof','unvaluedPositions'] if key in h},
        'economicSha256V1':economic_sha(isin,h),
        'priorEconomicSha256V1':economic_sha(isin,previous[isin]) if previous.get(isin,{}).get('rows') else None,
        'priorSourceSha256':previous.get(isin,{}).get('sha256'),
        'completeFile':h.get('complete') is True,'rows':len(h['rows']),
        'publishedEquityWeightPct':sum(r['weightPct'] for r in h['rows']),
        'identifiedEquityWeightPct':sum(r['weightPct'] for r in h['rows'] if re.fullmatch(r'[A-Z]{2}[A-Z0-9]{9}[0-9]',r.get('isin') or ''))}
        for isin,h in fresh.items()}
    write_json_atomic(args.output,{'restoredDependencySnapshots':restored_dependency_snapshots,'observations':observations,'rejectedObservations':rejected,'updated':list(fresh),'successes':[{'id':'dca-holdings:'+isin} for isin in fresh if not fresh[isin].get('sourcePartial')],'errors':[{'id':'dca-holdings:'+isin,'field':'Composition complète','error':error,**({'phase':'validation','sourceAttempted':False,'scope':'equity-lookthrough'} if isin in derived else {'phase':'validation','sourceAttempted':True,'partialObservationPrepared':True} if rejected.get(isin,{}).get('knownSecurityWeightsQualified') is True else {})} for isin,error in errors.items()]})
    # Audit each success even if an unrelated support fails later in this run.
    # Only bounded public-source metadata; never the thousands of holding rows.
    for isin,entry in observations.items():
        fields=['sourceAttempts','asOf','checkedAt','basis','scope','sourceUrl','sha256','rows','publishedEquityWeightPct','identifiedEquityWeightPct']
        print(('Validated known positions (partial source): ' if entry.get('sourcePartial') else 'Validated holdings observation: ')+json.dumps({'isin':isin,**{key:entry[key]for key in fields if key in entry}},sort_keys=True))
    print(f'Complete holdings: {sum(not h.get("sourcePartial") for h in fresh.values())}/{len(config)}; partial sources: {sum(bool(h.get("sourcePartial")) for h in fresh.values())}; identified securities: {len(evidence)}; errors: {errors}')
    if errors:raise SystemExit(1)
if __name__=='__main__':__import__('producer_report_contract').run('collect_dca_complete_holdings', main)


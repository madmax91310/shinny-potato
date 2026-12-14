"""Collect issuer-embedded structured data for catalog shares; with optional validated application."""
import argparse
import re
import copy
from concurrent.futures import ThreadPoolExecutor
import datetime as dt
from html.parser import HTMLParser
import json
import hashlib
import math
import os
import pathlib
import time
import urllib.error
from urllib.parse import urlencode, urlsplit, parse_qsl

from data_automation import UTC, get_text, number, reject, write_json_atomic, ResponseFormatError


def partial_holdings_response(body, isin, product_id, currency=None):
    """Recognise only the observed absent/entirely-null issuer component.

    Validate the exact response identity before retrying. Populated, stale,
    contradictory or structurally changed books still undergo normal validation.
    """
    components = body.get('componentsByNameMap', {})
    reason = None
    if 'holdings' not in components:
        reason = 'missing-holdings-component'
    else:
        points = components['holdings'].get('containersByNameMap', {}).get('all', {}).get('dataPointsByNameMap', {})
        keys = ('asOfDate', 'issueName', 'holdingPercent', 'isin', 'countryOfRisk', 'assetClass')
        if all(isinstance(points.get(key), dict) and 'value' in points[key]
               and points[key]['value'] is None for key in keys):
            reason = 'empty-holdings-snapshot'
    if reason:
        facts = components.get('keyFundFacts', {}).get('containersByNameMap', {}).get('default', {}).get('dataPointsByNameMap', {})
        if (str(body.get('productId')) != str(product_id)
                or facts.get('isin', {}).get('value') != isin
                or not isinstance(body.get('currencyCode'), str) or not body['currencyCode']
                or (currency is not None and body['currencyCode'] != currency)):
            reject('Wrong BlackRock identity in partial holdings response')
    return reason


def published_holdings_retry_url(body, url):
    """Select only a date explicitly published for this exact holdings book.

    Never change an already requested date, borrow an AUM date, or guess today.
    Existing storage/consumer guards still reject regressing photographs.
    """
    route = urlsplit(url)
    query = list(parse_qsl(route.query))
    requested = [value for key, value in query if key == 'asOfDate']
    if requested:
        if len(requested) != 1 or len(requested[0]) != 8 or not requested[0].isdigit():
            reject('Ambiguous requested holdings date')
        dt.datetime.strptime(requested[0], '%Y%m%d')
        return url, requested[0]
    dates = body.get('componentsByNameMap', {}).get('holdings', {}).get('containersByNameMap', {}).get('all', {}).get('dataPointsByNameMap', {}).get('dateList', {}).get('value')
    if dates is None:
        return url, None
    if not isinstance(dates, list) or not dates:
        reject('Invalid published holdings date list')
    normalized = []
    for value in dates:
        if isinstance(value, bool) or not isinstance(value, (int, str)):
            reject('Invalid published holdings date')
        date = str(value)
        if len(date) != 8 or not date.isdigit():
            reject('Invalid published holdings date')
        dt.datetime.strptime(date, '%Y%m%d')
        normalized.append(date)
    if len(set(normalized)) != len(normalized):
        reject('Duplicate published holdings date')
    selected = max(normalized)
    # Historical dates are supported by holdings, not listings/exposure tables.
    query = [(key, value) for key, value in query if key != 'component']
    return route._replace(query=urlencode([*query, ('component', 'holdings.all'), ('asOfDate', selected)])).geturl(), selected


def read_blackrock_response(url, share, fetch, sleep=time.sleep, limit=20_000_000):
    """Acquire a coherent response, with one bounded empty-component retry."""
    attempts = []
    requested = [value for key, value in parse_qsl(urlsplit(url).query) if key == 'asOfDate']
    if len(requested) > 1:
        reject('Ambiguous requested holdings date')
    requested_date = requested[0] if requested else None
    for attempt in range(2):
        try:
            raw = fetch(url, ('application/json',), limit)
        except (urllib.error.URLError, TimeoutError, ResponseFormatError) as error:
            error.sourceAttempts = attempts
            error.sourceUrl = url
            raise
        body = json.loads(raw, parse_constant=lambda value: reject(f'Invalid JSON number: {value}'))
        partial = (partial_holdings_response(body, share['isin'], share['productId'], share.get('currency'))
                   if share.get('collectHoldings') else None)
        if partial:
            attempts.append({'url': url, 'attempt': attempt + 1, 'status': partial,
                             'sha256': hashlib.sha256(raw.encode()).hexdigest()})
            if attempt == 0:
                sleep(2)
                continue
        else:
            if requested_date:
                actual = body['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']['asOfDate']['value']
                if str(actual) != requested_date:
                    reject('Issuer did not return the requested published holdings snapshot')
            if attempts:
                attempts.append({'url': url, 'attempt': attempt + 1, 'status': 'validated',
                                 'sha256': hashlib.sha256(raw.encode()).hexdigest()})
        # Each caller still validates every requested field. Never splice
        # holdings from this response into another photograph's facts.
        return body, raw, attempts, url


def fetch_product(share, fetch, sleep=time.sleep):
    """The current official HTML is a transport fallback to the embedded API."""
    url = product_data_url(share)
    limit = 20_000_000 if share.get('holdingsAssetClass') == 'Fixed Income' else 6_000_000
    try:
        body, _, attempts, url = read_blackrock_response(url, share, fetch, sleep, limit)
        return body, url, attempts
    except (urllib.error.URLError, TimeoutError, ResponseFormatError) as error:
        from issuer_documents import public_page
        page_url = f'https://www.ishares.com/uk/individual/en/products/{share["productId"]}/?siteEntryPassthrough=true&switchLocale=y'
        text = public_page(page_url, ('text/html',), 6_000_000)
        return text, page_url, [*getattr(error, 'sourceAttempts', []), {'url': getattr(error, 'sourceUrl', url), 'reason': str(error)},
                                {'url': page_url, 'status': 'validated'}]


class Components(HTMLParser):
    def __init__(self):
        super().__init__()
        self.components = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'walrus-render-on-client' and 'componentprops' in attrs:
            value = json.loads(attrs['componentprops'])
            key = value.get('componentId')
            if key in ('keyFundFacts', 'performance', 'exposureBreakdowns', 'holdings', 'fundamentalsAndRisk'):
                if key == 'holdings' and 'context' not in value:
                    return
                if key in self.components:
                    reject(f'Duplicate issuer component: {key}')
                self.components[key] = value


def source_date(value, now):
    if not re.fullmatch(r'[0-9]{8}',str(value)):
        reject('Missing or malformed issuer economic date')
    parsed = dt.datetime.strptime(str(value), '%Y%m%d').date()
    if parsed > now.date() or (now.date() - parsed).days > 45:
        reject(f'Missing, future or stale issuer snapshot: {parsed.isoformat()}, age {(now.date() - parsed).days} days')
    return parsed.isoformat()


def allocation(container, now, signed_holdings=None, *, signed_asset_class='Fixed Income'):
    points = container['dataPointsByNameMap']
    labels, weights = points['type']['value'], points['fund']['value']
    if not isinstance(labels, list) or not labels or len(labels) != len(weights) or len(set(labels)) != len(labels):
        reject('Invalid allocation labels')
    maximum = 100
    if signed_holdings is not None:
        # Explicit net-assets convention: independently reconcile ALL positions,
        # including money-market instruments and signed cash, on the same date.
        p = signed_holdings['dataPointsByNameMap']
        if p['asOfDate']['value'] != points['asOf']['value']:
            reject('Signed allocation and holdings dates disagree')
        names, kinds, values = (p[k]['value'] for k in ('sectorName', 'assetClass', 'holdingPercent'))
        if not names or len(names) != len(kinds) or len(names) != len(values):
            reject('Truncated signed allocation holdings')
        totals = {}
        for name, kind, value in zip(names, kinds, values):
            if (name not in labels or isinstance(value, bool) or not isinstance(value, (int, float))
                    or not math.isfinite(value) or not -100 <= value <= 100
                    or (name != 'Cash and/or Derivatives' and (kind != signed_asset_class or value < 0))
                    or (name == 'Cash and/or Derivatives' and kind not in ('Cash', 'Money Market', 'Cash Collateral and Margins', 'FX', 'Futures', 'Forwards'))):
                reject('Invalid signed allocation holding')
            totals[name] = totals.get(name, 0) + value
        if (set(totals) != set(labels) or not 99 <= sum(values) <= 101
                or any(isinstance(w, bool) or not isinstance(w, (int, float)) or not math.isfinite(w)
                       or abs(totals[name] - w) > .02 for name, w in zip(labels, weights))):
            reject('Signed sector allocation disagrees with complete holdings')
        maximum = 100 + max(0, -totals.get('Cash and/or Derivatives', 0)) + .02
    for label, weight in zip(labels, weights):
        # A net cash/derivative balance is signed, unlike a security exposure.
        # Keep the exact published label and value; never clip or renormalise.
        if (isinstance(weight, bool) or not isinstance(weight, (int, float))
                or not math.isfinite(weight) or not -100 <= weight <= maximum
                or (weight < 0 and label != 'Cash and/or Derivatives')):
            reject(f'Invalid allocation weight for {label}: {weight!r}')
    if not 99 <= sum(weights) <= 101:
        reject('Incomplete allocation')
    return {'asOf': source_date(points['asOf']['value'], now),
            'rows': [{'name': name, 'weightPct': weight} for name, weight in zip(labels, weights)]}


def replication_characteristics(facts, combined=False):
    """Preserve each producer display convention and the exact two API inputs."""
    structure = facts.get('productStructure', {}).get('value')
    method = facts.get('fundMethodologyTypeCode', {}).get('value')
    raw = {'productStructure': structure, 'fundMethodologyTypeCode': method}
    parts = [v for v in (structure, method) if isinstance(v, str) and v.strip()]
    if not parts:
        return {}
    label = f'{structure} ({method})' if combined and len(parts) == 2 else (method if isinstance(method, str) and method.strip() else parts[0])
    return {'replicationMethod': label, 'replicationMethodRaw': raw,
            **({'productStructure': structure} if isinstance(structure, str) and structure.strip() else {})}


def parse_share(body, share, now):
    if isinstance(body, dict):
        if str(body['productId']) != str(share['productId']) or body['currencyCode'] != share['currency']:
            reject('Unexpected API product or currency')
        components = body['componentsByNameMap']
    else:
        parser = Components()
        parser.feed(body)
        components = parser.components
    facts = components['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
    value = lambda key: facts[key]['value']
    if share.get('physicalMetal'):
        if (value('productStructure') != 'Physical metal' or value('ucitsCompliantFlag') != 'No'
                or value('fundMethodologyTypeCode') != 'Physical Replication'):
            reject('Unexpected physical ETC structure')
    if value('isin') != share['isin'] or value(share.get('currencyField','seriesBaseCurrencyCode')) != share['currency']:
        reject('Unexpected share identity or currency')
    if value('useOfProfitsCode') != share.get('distribution', 'Accumulating'):
        reject('Unexpected distribution policy')
    # Explicit contracts for new admissions; a strategy change needs review of
    # the editorial description before it can replace the qualified observation.
    for expected, field in [('expectedIndex', 'indexSeriesName'),
                            ('expectedAssetClass', 'assetClass'),
                            ('expectedStructure', 'productStructure'),
                            ('expectedUcits', 'ucitsCompliantFlag')]:
        if expected in share and value(field) != share[expected]:
            reject('Exact-share contract changed: ' + field)
    # Keep exact issuer characteristics in the shared record, not only in config.
    identity = {'distribution': value('useOfProfitsCode'), 'index': None if share.get('physicalMetal') else value('indexSeriesName')}
    for target, source in [('domicile','domicile'), ('inceptionDate',share.get('inceptionField','inceptionDate'))]:
        published = facts.get(source, {}).get('value')
        if isinstance(published, (str, int)) and not isinstance(published, bool) and str(published).strip():
            identity[target] = str(published)
    identity.update(replication_characteristics(facts, combined=share.get('combinedReplication', False)))
    ter = number(value('emeaMgt'), positive=False)
    if ter > 5:
        reject('Invalid TER')
    aum_field = share.get('aumField', 'totalNetAssets')
    aum = facts.get(aum_field)
    if not isinstance(aum, dict) or aum.get('value') is None:
        reject(f'Official iShares AUM unavailable: {aum_field}; previous validated record preserved')
    prefix = aum.get('prefix')
    if not isinstance(prefix, str) or not prefix.strip():
        reject(f'Official iShares AUM currency unavailable: {aum_field}; previous validated record preserved')
    if aum.get('asOfDate') is None:
        reject(f'Official iShares AUM date unavailable: {aum_field}; previous validated record preserved')
    if prefix.strip() != share['currency']:
        reject('Share AUM currency mismatch')
    exposure = components.get('exposureBreakdowns', {}).get('containersByNameMap', {})
    # Single-country funds may omit this component. Never invent a 100% allocation.
    allocation_errors=[]
    try:
        countries = (allocation(exposure['geography']['subContainersByNameMap']['countries'], now)
                     if 'geography' in exposure else {'status':'not-published','rows':[]})
    except ValueError as error:
        if not share.get('isolateAllocationFailures'):raise
        countries={'status':'collection-error','rows':[]}
        allocation_errors.append({'field':'countries-primary','url':product_data_url(share),'reason':str(error),'fallbackQualified':False})
    sector_failure=None
    signed_sectors=False
    try:
        if share.get('collectSectors', True) and 'sector' in exposure:
            weights = exposure['sector']['dataPointsByNameMap']['fund']['value']
            # Reconcile the exceptional signed/net table only. An ordinary
            # positive table keeps its own publication date, independently of
            # the holdings snapshot; no signed reconciliation is then claimed.
            signed_sectors = (share.get('sectorAllocationConvention') == 'signed-net-assets-reconciled-holdings'
                              and any(type(w) in (int, float) and math.isfinite(w) and (w < 0 or w > 100)
                                      for w in weights))
            sectors = allocation(exposure['sector'], now,
                components['holdings']['containersByNameMap']['all'] if signed_sectors else None,
                signed_asset_class=share.get('holdingsAssetClass', 'Fixed Income'))
        else:
            sectors = {'status': 'not-published', 'rows': []}
    except ValueError as error:
        try:
            if str(error)!='Incomplete allocation' or not isinstance(body,dict):raise error
            if share.get('sectorFallback')=='complete-physical-holdings':
                from ishares_sector_fallback import sectors_from_complete_holdings as fallback
            elif share.get('sectorFallback')=='physical-portfolio-allocation':
                from ishares_sector_fallback import sectors_from_classified_positions as fallback
            else:raise error
            sectors=fallback(body,share,now,exposure['sector'])
            sectors['sourceUrl']=product_data_url(share)
            sector_failure={'field':'sectors-primary','url':product_data_url(share),'reason':'Published sector table is all zero; separately qualified physical-position aggregation used without scaling','sha256':sectors['sha256'],'fallbackQualified':True}
        except ValueError as fallback_error:
            if not share.get('isolateAllocationFailures'):raise
            sectors={'status':'collection-error','rows':[]}
            sector_failure={'field':'sectors-primary','url':product_data_url(share),'reason':str(error)+'; independent allocation unqualified: '+str(fallback_error),'fallbackQualified':False}
    if sector_failure:allocation_errors.append(sector_failure)
    if sectors.get('rows') and signed_sectors:
        sectors['weightConvention'] = share['sectorAllocationConvention']

    if countries.get('rows'): countries['sourceComponent'] = 'exposureBreakdowns.geography.countries'
    if sectors.get('rows'): sectors.setdefault('sourceComponent','exposureBreakdowns.sector')
    calendar = components.get('performance', {}).get('containersByNameMap', {}).get('returns', {}).get('subContainersByNameMap', {}).get('calendar', {}).get('dataPointsByNameMap', {})
    types = calendar.get('returnTypes', {}).get('value', [])
    if not types and not share.get('requireFullHistory', True):
        return {**share, 'characteristics': {**identity, 'terPct': ter}, 'terPct': ter, 'index': None if share.get('physicalMetal') else value('indexSeriesName'), 'distribution': value('useOfProfitsCode'),
            'aum': {'amount': number(aum['value']), 'currency': share['currency'], 'scope': share.get('aumScope','share-class'), 'asOf': source_date(aum['asOfDate'], now)},
            'countries': countries, 'sectors': sectors, 'rawComponents': components, **({'collectionErrors':allocation_errors} if allocation_errors else {})}
    if not isinstance(types, list) or types.count('annualNav') != 1:
        reject('Calendar NAV total return missing or ambiguous')
    position = types.index('annualNav')
    if calendar['returnsByCurrency']['value'].get('annualNav') != share['currency']:
        reject('Performance currency changed')
    returns = {}
    for key in ('oneYear', 'twoYear', 'threeYear', 'fourYear', 'fiveYear', 'sixYear',
                'sevenYear', 'eightYear', 'nineYear', 'tenYear'):
        point = calendar.get(key)
        if not point or not point.get('active'):
            continue
        stamp = str(point['asOfDate'])
        date = dt.datetime.strptime(stamp, '%Y%m%d').date()
        if date.month != 12 or date.day != 31 or date.year >= now.year or str(date.year) in returns:
            reject('Duplicate or incomplete calendar year')
        values = point['value']
        if not isinstance(values, list) or len(values) != len(types):
            reject('Performance columns changed')
        inception = facts.get(share.get('inceptionField', 'inceptionDate'), {}).get('value')
        if inception and f'{date.year}0101' < str(inception):
            continue
        result = float(values[position])
        if not -100 < result < 1000:
            reject('Invalid annual return')
        returns[str(date.year)] = round(result, 2)
    if share.get('requireFullHistory', True) and not any(all(str(year) in returns for year in range(end-5,end+1)) for end in range(now.year-1,2019,-1)):
        reject('Missing six complete calendar years')
    return {**share, 'characteristics': {**identity, 'terPct': ter}, 'terPct': ter, 'index': None if share.get('physicalMetal') else value('indexSeriesName'),
            'distribution': value('useOfProfitsCode'),
            'aum': {'amount': number(aum['value']), 'currency': share['currency'],
                    'scope': share.get('aumScope','share-class'), 'asOf': source_date(aum['asOfDate'], now)},
            'countries': countries, 'sectors': sectors,
            'performance': {'currency': share['currency'], 'basis': 'fund',
                            'method': 'calendar-year NAV total return, income reinvested, fund fees included',
                            'years': dict(sorted(returns.items()))},
            'rawComponents': components, **({'collectionErrors':allocation_errors} if allocation_errors else {})}



def parse_share_with_dated_holdings(body, share, now, fetch=None):
    """Reconcile a signed sector table only against its exact official snapshot.

    The primary page and current holdings keep their own dates. The dedicated
    all-holdings endpoint supports asOfDate; it must actually return that date,
    product and currency. No fallback after identity or financial disagreement.
    """
    try:
        primary = parse_share(body, share, now)
    except ValueError as error:
        if (str(error) != 'Signed allocation and holdings dates disagree'
                or not isinstance(body, dict)
                or share.get('sectorAllocationConvention') != 'signed-net-assets-reconciled-holdings'
                or share.get('holdingsAssetClass') != 'Fixed Income'):
            raise
    else:
        # With field isolation, a date mismatch is recorded instead of raised.
        failure = next((e for e in primary.get('collectionErrors', [])
                        if e['field'] == 'sectors-primary' and e['reason'].split(';')[0]
                        == 'Signed allocation and holdings dates disagree'), None)
        if (not failure or share.get('holdingsAssetClass') != 'Fixed Income'
                or share.get('sectorAllocationConvention') != 'signed-net-assets-reconciled-holdings'):
            return primary
        try:
            return reconcile_dated_sectors(body, share, now, fetch)
        except (ValueError, KeyError, TypeError, OSError) as error:
            failure['reason'] += f'; dated holdings failed: {error}'
            return primary
    return reconcile_dated_sectors(body, share, now, fetch)


def reconcile_dated_sectors(body, share, now, fetch):
    components = body['componentsByNameMap']
    sector = components['exposureBreakdowns']['containersByNameMap']['sector']
    requested = sector['dataPointsByNameMap']['asOf']['value']
    stamp = source_date(requested, now)
    route = urlsplit(product_data_url(share))
    query = dict(parse_qsl(route.query))
    query.update(component='holdings.all', asOfDate=str(requested))
    url = route._replace(query=urlencode(query)).geturl()
    text = (fetch or get_text)(url, ('application/json',), 20_000_000)
    dated = json.loads(text, parse_constant=lambda value: reject(f'Invalid JSON number: {value}'))
    if str(dated['productId']) != str(share['productId']) or dated['currencyCode'] != share['currency']:
        reject('Dated sector reconciliation has a different product or currency')
    historical = dated['componentsByNameMap']['holdings']['containersByNameMap']['all']
    if source_date(historical['dataPointsByNameMap']['asOfDate']['value'], now) != stamp:
        reject('Dated sector reconciliation did not return the requested holdings snapshot')
    # The very same allocation() gate checks every original signed position,
    # complete net total, class/sector scope and each published sector weight.
    allocation(sector, now, historical)
    aligned = copy.deepcopy(body)
    aligned['componentsByNameMap']['holdings'] = dated['componentsByNameMap']['holdings']
    result = parse_share(aligned, share, now)
    result['rawComponents'] = components  # all other consumers retain the current native book
    evidence = {'sourceUrl': url, 'asOf': stamp, 'sha256': hashlib.sha256(text.encode()).hexdigest(),
                'sourceComponent': 'holdings.all', 'method': 'Official all-holdings query with explicit asOfDate matching the published signed sector table; original weights, no scaling',
                'latestHoldingsAsOf': source_date(components['holdings']['containersByNameMap']['all']['dataPointsByNameMap']['asOfDate']['value'], now)}
    result['sectors']['reconciliationSource'] = evidence
    result.setdefault('sourceAttempts', []).append({'url': url, 'status': 'validated', 'fields': ['sectors'],
                                                   'asOf': stamp, 'sha256': evidence['sha256']})
    return result


def collect(config, baseline, now=None, fetch=get_text):
    now = now or dt.datetime.now(UTC)
    def collect_one(share):
        # This public endpoint is published in the official product-page components.
        # Fetch the latest structured snapshot directly, without the HTML consent page.
        body, url, attempts = fetch_product(share, fetch)
        result = parse_share_with_dated_holdings(body, share, now, fetch=fetch)
        if share.get('isolateAllocationFailures') and result.get('sectors', {}).get('rows'):
            from apply_etf_collection import issuer_sector_names
            names = issuer_sector_names(result)
            unknown = [row['name'] for row in result['sectors']['rows'] if row['name'] not in names]
            if unknown:
                # Reject the entire snapshot, never rescale the remaining weights.
                result['sectors'] = {'status': 'collection-error', 'rows': []}
                result.setdefault('collectionErrors', []).append({
                    'field': 'sectors-primary', 'url': url, 'fallbackQualified': False,
                    'reason': 'Unknown issuer sector: ' + ', '.join(unknown)})
        from ishares_metrics import parse_metrics
        try:
            result['metrics'] = parse_metrics(result['rawComponents'], now, url)
        except (ValueError, KeyError, TypeError) as error:
            result.setdefault('collectionErrors', []).append({'field': 'metrics', 'url': url, 'reason': str(error)})
        if attempts: result.setdefault('sourceAttempts', []).extend(attempts)
        if share.get('collectHoldings'):
            from collect_etf_holdings import parse_holdings, collect_holdings, independent_holdings
            try:
                if share.get('sectorFallback')=='physical-portfolio-allocation':
                    if not isinstance(body,dict):raise ValueError('Structured classified-position response required')
                    from ishares_sector_fallback import classified_position_allocation
                    result['holdings'],holdings_countries,_=classified_position_allocation(body,share,now)
                elif isinstance(body, dict):
                    try:
                        result['holdings'], holdings_countries = parse_holdings(body, share, now)
                    except (ValueError, KeyError, TypeError):
                        if not partial_holdings_response(body, share['isin'], share['productId'], share['currency']):
                            raise  # Never seek a different answer after a financial contradiction.
                        result['holdings'], holdings_countries, field_attempts = independent_holdings(share, now, fetch)
                        result.setdefault('sourceAttempts', []).extend(field_attempts)
                else:
                    result['holdings'], holdings_countries = collect_holdings(result['rawComponents']['holdings'], share, now)
                if isinstance(body,dict):
                    for observation in (result['holdings'], holdings_countries):observation.setdefault('sourceUrl', url)
                # Keep a common holdings-based geography alongside the issuer table.
                # DCA can combine this exact method across funds without conflating taxonomies.
                result['countriesRisk'] = {**holdings_countries, 'basis': 'fund'}
                if not result['countries'].get('rows'):
                    result['countries'] = holdings_countries
                    for issue in result.get('collectionErrors',[]):
                        if issue.get('field')=='countries-primary':issue['fallbackQualified']=True
            except (ValueError, KeyError, TypeError, urllib.error.URLError, TimeoutError) as error:
                result.setdefault('sourceAttempts', []).extend(getattr(error,'sourceAttempts',[]))
                result.setdefault('collectionErrors', []).append({'field': 'holdings', 'url': getattr(error,'sourceUrl',url), 'reason': str(error)})
        for field in share.get('requiredFields', []):
            observation = result.get(field, {})
            if not observation or (field in ('countries', 'sectors', 'holdings') and not observation.get('rows')):
                reject('Required automated ETF field missing: ' + field)
        if share.get('requiredFields') and result.get('collectionErrors'):
            reject('Incomplete newly qualified ETF holdings')
        active = baseline[share['isin']]
        if active.get('currency') and active['currency'] != share['currency']:
            reject('Active baseline has a different currency')
        result['sourceUrl'] = url
        if share.get('sourceProof'):
            # Hash of the canonical structured response, also retained in the
            # replay fixtures. Never borrow the AUM date for undated facts.
            digest = hashlib.sha256(json.dumps(body, ensure_ascii=False).encode()).hexdigest()
            for field in ('characteristics', 'aum', 'countries', 'sectors', 'countriesRisk', 'holdings', 'performance'):
                if field in result:
                    if not (result[field].get('sourceUrl') and result[field].get('sha256')):
                        result[field].update(sourceUrl=url, sha256=digest)
            performance = result.get('performance')
            if performance and performance.get('years'):
                performance['asOf'] = max(performance['years']) + '-12-31'
                performance['yearEvidence'] = {year: {'asOf': year+'-12-31', 'sourceUrl': url, 'sha256': digest}
                                               for year in performance['years']}
        result['comparison'] = [
            {'year': year, 'active': (active.get('values') or [None] * 6)[year - 2020],
             'issuer': result['performance']['years'][str(year)],
             'differencePp': round(result['performance']['years'][str(year)] - active['values'][year - 2020], 4) if (active.get('values') or [None]*6)[year - 2020] is not None else None}
            for year in range(2020, 2026) if str(year) in result.get('performance', {}).get('years', {})]
        return result
    def observed(share):
        try:
            return {'share': collect_one(share)}
        except Exception as error:
            return {'failure': {'isin': share['isin'], 'sourceUrl': product_data_url(share), 'reason': str(error)}}
    with ThreadPoolExecutor(max_workers=4) as pool:
        observations = list(pool.map(observed, config['instruments']))
    shares = [o['share'] for o in observations if 'share' in o]
    failures = [o['failure'] for o in observations if 'failure' in o]
    return {'schemaVersion': 1, 'status': 'observation-only', 'checkedAt': now.isoformat(),
            'automaticConnectionAllowed': False, 'shares': shares, 'failures': failures}


def product_data_url(share):
    return 'https://www.blackrock.com/varnish-api/uk-retail01-product-data/product-data/api/v2/get-product-data?' + urlencode({
        'appSubType': 'ISHARES', 'appType': 'PRODUCT_PAGE',
        'component': 'keyFundFacts,performance,exposureBreakdowns,fundamentalsAndRisk' + (',holdings.all' if share.get('collectHoldings') else ''),
        'locale': 'en_GB', 'portfolioId': share['productId'], 'targetSite': 'ishares-uk',
        'userType': 'individual', 'excludeContent': 'true', 'includeConfig': 'true'})


def apply_valid_shares(report, destination, baseline):
    from apply_etf_collection import apply_valid_shares as apply
    return apply(report, destination, baseline)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', required=True, type=pathlib.Path)
    parser.add_argument('--output', required=True, type=pathlib.Path)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    config = json.loads(pathlib.Path(__file__).with_name('etf-pilot.json').read_text())
    baseline = json.loads(args.baseline.read_text())
    report = collect(config, baseline)
    write_json_atomic(args.output, report)
    if args.apply:
        changed = apply_valid_shares(report, pathlib.Path(__file__).resolve().parents[1] / 'src/data/automated-etf.json', baseline)
        report.update(status='applied' if changed else 'unchanged', automaticConnectionAllowed=True)
    write_json_atomic(args.output, report)
    print(str(len(report['shares'])) + ' shares validated: exact ISIN, share AUM, published allocations and annual NAV total returns. Application mode: ' + report['status'] + '.')
    for failure in report['failures']:
        print(f"Source failed: {failure['isin']} — {failure['reason']}")
    for share in report['shares']:
        if share.get('sourceAttempts'):
            print(f"Source recovered: {share['isin']} — {share['sourceUrl']}")
        for error in share.get('collectionErrors', []):
            print(f"Source field failed: {share['isin']} {error['field']} — {error['reason']}")
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        rows = ['## Actualisation iShares du catalogue', '',
                '| ISIN | Encours daté | Géographie | Écart maximal 2020–2025 (points) |',
                '|---|---|---|---:|']
        for share in report['shares']:
            delta = max((abs(row['differencePp']) for row in share['comparison'] if row['differencePp'] is not None), default=0)
            geography = 'Collectée' if share['countries']['rows'] else 'Non publiée sur cette page'
            rows.append(f"| {share['isin']} | {share['aum']['asOf']} | {geography} | {delta:.4f} |")
        for failure in report['failures']:
            rows.append(f"| {failure['isin']} | Échec : {failure['reason']} | Conservée | — |")
        for share in report['shares']:
            if share.get('sourceAttempts'):
                rows.append(f"\nSource de secours utilisée pour {share['isin']} : {share['sourceUrl']}")
            for error in share.get('collectionErrors', []):
                rows.append(f"\nÉchec partiel {share['isin']} {error['field']} : {error['reason']}")
        rows += ['', f"Mode : {report['status']}. Devise de chaque part, part exacte, NAV total return ; aucune performance d’indice substituée."]
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write('\n'.join(rows) + '\n')
    if report['failures'] or any(s.get('collectionErrors') for s in report['shares']):
        raise SystemExit(1)


if __name__ == '__main__':
    __import__('producer_report_contract').run('collect_etf_pilot', main)

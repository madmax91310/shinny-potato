"""Revalidate an exposure transaction; never promote a cache or an old run."""
import argparse
import datetime as dt
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
from urllib.parse import urlsplit

from producer_report_contract import validate_contract

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = 'src/data/exposure-etf-expansion-records.json'
# Refusals42668435788 and43640391298: two independent publication outputs,
# the coordination journal and two 13F-only validator/test files. Every other
# changed path remains refused, including all acquisition dependencies. Keep
# this scope local: the shared ETF guard must not inherit these permissions.
INDEPENDENT = {'src/data/anniversary-levels.json',
               'src/data/purchasing-power-observations.json',
               'docs/data-operations-coordination.md',
               'scripts/test_investor_refresh.py',
               'scripts/validate-investor-publication.py'}
CUSTOM_COLLECTOR = 'scripts/collect_exposure_expansion.py'
# The collector checks the publication fallback before staging its record.
# The check only reads the collected receipts, the original record and issuer
# routes. Precision reconciliation reads only the two in-memory records.
# Amundi book recovery reads only the same share configuration and issuer API.
# The independent paths above are still outside acquisition.
CUSTOM_SHA256 = '774ae398546ceaf0f0fd5768b52b6079974df5f7208943aaaa44c807f08dc47a'


def git_bytes(root, ref, path):
    return subprocess.check_output(['git', '-C', str(root), 'show', ref + ':' + path],
                                   stderr=subprocess.DEVNULL)


def inputs(root, base, upstream):
    previous = Path.cwd()
    try:
        os.chdir(root)
        changed = sorted(filter(None, subprocess.check_output(
            ['git', 'diff', '--name-only', '--no-renames', '-z', base, upstream],
            text=True).split('\0')))
        # Exact local scope only; never widen the shared ETF guard. Acquisition
        # and all its dependencies are unchanged because every other path fails.
        if set(changed) - INDEPENDENT:
            raise ValueError('Unqualified exposure input changed; recollect from master')
        if changed:
            for ref in (base, upstream):
                if hashlib.sha256(git_bytes(root, ref, CUSTOM_COLLECTOR)).hexdigest() != CUSTOM_SHA256:
                    raise ValueError('Custom exposure acquisition changed; requalify its independence')
        return changed
    finally:
        os.chdir(previous)


def load(data):
    def invalid(value):
        raise ValueError('Non-finite JSON value: ' + value)
    return json.loads(data, parse_constant=invalid)


def instant(value):
    if not isinstance(value, str):
        raise ValueError('Missing source-control timestamp')
    stamp = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    if stamp.tzinfo is None:
        raise ValueError('Ambiguous source-control timezone')
    return stamp


def qualified_transport_fallback(row, outcome, configured, checked):
    """A failed primary transport stays failed; only fresh qualified fields may write.

    The ordinary issuer collector already validates this exact-share response.
    Its transport evidence must independently cover every field that accounts
    for the failed composite outcome. This is not a source-success outcome.
    """
    if (configured.get('parser') != 'wisdomtree-html'
            or outcome.get('status') != 'failed'
            or outcome.get('operationAttempted') is not True
            or outcome.get('sourceAttempted') is False):
        return False
    errors = row.get('collectionErrors', [])
    if not errors or any(e.get('field') not in {'rankings-primary-http', 'aum-primary-http'}
                         or e.get('phase') != 'acquisition'
                         or e.get('qualifiedFallbackAvailable') is not True for e in errors):
        return False
    if len({e['field'] for e in errors}) != len(errors):
        return False
    if outcome.get('field') != ', '.join(sorted(e['field'] for e in errors)):
        return False
    attempts = row.get('sourceAttempts', [])
    record = row.get('record', {})
    for error in errors:
        url = error.get('url', '')
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'dataspanapi.wisdomtree.com':
            return False
        if error['field'] == 'aum-primary-http':
            from issuer_routes import ROUTES
            if url != ROUTES['wisdomtree']['fundDirectory']:
                return False
            fields = {'aum'}
        else:
            if parsed.path != '/funddetails/rankings/':
                return False
            fields = set(error.get('qualifiedFields', []))
            retained = {f['field'] for f in row.get('retainedFields', [])}
            if not fields or not fields <= {'countries', 'sectors', 'holdings'}:
                return False
            if {'countries', 'sectors', 'holdings'} - fields - (retained & {'countries'}):
                return False
        validated = [a for a in attempts if (a.get('url') or a.get('sourceUrl')) == url
                     and a.get('status') == 'validated' and set(a.get('fields', [])) == fields]
        if len(validated) != 1:
            return False
        transports = attempts + validated[0].get('transportAttempts', [])
        if not any((a.get('url') or a.get('sourceUrl')) == url
                   and a.get('status') == 'downloaded'
                   and a.get('transport') in {'browser', 'ordinary-public-browser'} for a in transports):
            return False
        for name in fields:
            field = record.get(name, {})
            if (field.get('sourceUrl') != url
                    or field.get('checkedAt') != checked.date().isoformat()
                    or not re.fullmatch(r'[0-9a-f]{64}', str(field.get('sha256', '')))):
                return False
    return True


def qualified_pdf_with_retained_allocations(row, outcome, configured, checked, previous):
    """Verify independent PDF and directory fields after a rankings rejection."""
    allocation_fields = {'countries', 'sectors', 'holdings'}
    if (configured.get('parser') != 'wisdomtree-html'
            or outcome.get('status') != 'failed'
            or outcome.get('operationAttempted') is not True
            or outcome.get('sourceAttempted') is False):
        return False
    record = row.get('record', {})
    errors = row.get('collectionErrors', [])
    rejected = [error for error in errors if error.get('field') in allocation_fields]
    other = [error for error in errors if error.get('field') not in allocation_fields]
    if (len(rejected) != 3 or {error['field'] for error in rejected} != allocation_fields
            or any(error.get('phase') != 'validation'
                   or error.get('networkAttempted') is not True
                   or error.get('reason') != 'Missing/duplicate rankings security identifiers'
                   or urlsplit(error.get('url', '')).netloc != 'dataspanapi.wisdomtree.com'
                   or urlsplit(error.get('url', '')).path != '/funddetails/rankings/'
                   for error in rejected)):
        return False
    if outcome.get('field') != ', '.join(sorted(error['field'] for error in errors)):
        return False
    if any(record.get(field) != previous.get(field) for field in allocation_fields):
        return False
    permitted = {'aum', 'characteristics', 'characteristicChecks', 'performance'}
    if any(record.get(field) != previous.get(field) for field in
           (record.keys() | previous.keys()) - permitted):
        return False
    if len(other) != 1 or other[0].get('field') != 'aum-primary-http':
        return False
    directory_outcome = {**outcome, 'field': 'aum-primary-http'}
    if not qualified_transport_fallback({**row, 'collectionErrors': other},
                                        directory_outcome, configured, checked):
        return False
    pdf_url = ('https://dataspanapi.wisdomtree.com/pdr/documents/FACTSHEET/UCITS/EU/EN-GB/'
               + configured['isin'])
    if not any(attempt.get('url') == pdf_url and attempt.get('status') == 'validated'
               for attempt in row.get('sourceAttempts', [])):
        return False
    characteristics, performance = (record.get(field, {}) for field in ('characteristics', 'performance'))
    for field in (characteristics, performance):
        if (field.get('sourceUrl') != pdf_url or field.get('checkedAt') != checked.date().isoformat()
                or not re.fullmatch(r'[0-9a-f]{64}', str(field.get('sha256', '')))):
            return False
    if (characteristics['sha256'] != performance['sha256']
            or characteristics.get('asOf') != performance.get('asOf')
            or performance.get('basis') != 'fund'
            or performance.get('currency') != record.get('currency')
            or performance.get('method') != 'calendar-year exact-share NAV return, net of fees'):
        return False
    expected_check = {'checkedAt': characteristics['checkedAt'], 'sourceUrl': pdf_url,
                      'asOf': characteristics['asOf']}
    return record.get('characteristicChecks') == {'terPct': expected_check}


RANKINGS = ('countries', 'sectors', 'holdings')


def renewed_wtai_identity(old, new, performance):
    # The PDF identifies the share. It supplies no ranking weights. Require
    # the identical API receipt and an independently parsed newer factsheet.
    pdf = 'https://dataspanapi.wisdomtree.com/pdr/documents/FACTSHEET/UCITS/EU/EN-GB/IE00BDVPNG13'
    api = 'https://dataspanapi.wisdomtree.com/funddetails/rankings/?ticker=WTAI%20LN&isoCode=en-GB'
    if (new.get('sourceUrl') != api or not old.get('rows')
            or new.get('identitySourceUrl') != pdf or performance.get('sourceUrl') != pdf
            or not re.fullmatch('[a-f0-9]{64}', str(new.get('identitySha256')))
            or new['identitySha256'] != performance.get('sha256')
            or new['identitySha256'] == old.get('identitySha256')
            or new.get('identityAsOf') != performance.get('asOf')
            or new.get('modifiedAt') != new.get('checkedAt') or performance.get('checkedAt') != new.get('checkedAt')):
        return False
    try:
        if not (dt.date.fromisoformat(old['identityAsOf']) < dt.date.fromisoformat(new['identityAsOf'])
                <= dt.date.fromisoformat(new['checkedAt'])):
            return False
    except (ValueError, KeyError, TypeError):
        return False
    return {**old, **{k: new[k] for k in ('identityAsOf', 'identitySha256', 'modifiedAt', 'checkedAt')}} == new


def prefer_precise_rankings(candidate, previous):
    """Keep the original API receipt when the page only rounds the very same book."""
    if candidate.get('isin') != 'IE00BDVPNG13':
        return
    record = candidate['record']
    for key in RANKINGS:
        old, new = previous.get(key, {}), record.get(key, {})
        # A fresh receipt of the identical API book is not a rounded
        # product-page substitute. Keep its own verified control time.
        if (old.get('rankClassificationID') is not None
                and new.get('sourceUrl','').startswith('https://dataspanapi.wisdomtree.com/funddetails/rankings/?')
                and re.fullmatch('[a-f0-9]{64}',str(new.get('sha256')))
                and new.get('checkedAt','') > old.get('checkedAt','')
                and ({**old, 'checkedAt':new['checkedAt']} == new
                     or renewed_wtai_identity(old, new, record.get('performance', {})))):
            continue
        if (old.get('rankClassificationID') is not None and
                old.get('asOf') == new.get('asOf') and old != new):
            candidate.setdefault('pageRankings', {})[key] = new
            record[key] = old


def corroborates_precise_book(old, page_field, configured):
    if (not old.get('rows') or old.get('basis') != 'fund' or page_field.get('basis') != 'fund'
            or old.get('asOf') != page_field.get('asOf')
            or old.get('identitySourceUrl') != configured['factsheetUrl']
            or not re.fullmatch('[a-f0-9]{64}', str(old.get('sha256')))
            or len(old['rows']) != len(page_field.get('rows', []))):
        return False
    for prior, shown in zip(old['rows'], page_field['rows']):
        if (not prior.get('name') or prior['name'] != shown.get('name')
                or type(prior.get('weightPct')) not in (int, float)
                or type(shown.get('weightPct')) not in (int, float)
                or shown['weightPct'] not in (prior['weightPct'], round(prior['weightPct'], 2))):
            return False
    return True


def qualified_wisdomtree_fields(row, outcome, configured, checked, previous):
    """No AUM fallback. Only fresh independent issuer fields after a proven disagreement."""
    if (configured.get('isin') not in {'IE00BKLF1R75', 'IE00BDVPNG13'} or configured.get('parser') != 'wisdomtree-html'
            or outcome.get('status') != 'failed' or outcome.get('field') != 'aum'
            or outcome.get('operationAttempted') is not True or outcome.get('sourceAttempted') is False):
        return False
    isin = configured['isin']
    if (row.get('isin') != isin or outcome.get('instrument', isin) != isin
            or previous.get('productId') != isin or previous.get('currency') != 'USD'
            or previous.get('provider') != 'WisdomTree'):
        return False
    errors = row.get('collectionErrors', [])
    if (len(errors) != 1 or errors[0].get('field') != 'aum' or errors[0].get('phase') != 'validation'
            or errors[0].get('retainedPrimary') is not False):
        return False
    attempts = [a for a in row.get('sourceAttempts', []) if a.get('status') == 'quarantined']
    if len(attempts) != 1 or attempts[0].get('fields') != ['aum']:
        return False
    from issuer_routes import ROUTES
    directory_url = ROUTES['wisdomtree']['fundDirectory']
    pair = attempts[0].get('comparison', {})
    page, directory = pair.get('primary', {}), pair.get('directory', {})
    if not (pair.get('amountsCompared') is True and page.get('sourceUrl') == configured['sourceUrl']
            and directory.get('sourceUrl') == attempts[0].get('url') == errors[0].get('url') == directory_url
            and page.get('asOf') == directory.get('asOf') and page.get('amount') != directory.get('amount')):
        return False
    import math
    for proof in (page, directory):
        if (proof.get('scope') != 'fund' or proof.get('currency') != 'USD'
                or not re.fullmatch('[a-f0-9]{64}', str(proof.get('sha256')))
                or type(proof.get('amount')) not in (float, int)
                or not math.isfinite(proof['amount']) or proof['amount'] <= 0):
            return False
    record = row.get('record', {})
    if (not previous.get('aum') or record.get('aum') != previous['aum']
            or record.get('currency') != 'USD' or record.get('productId') != configured['isin']
            or record.get('sourceUrl') != configured['sourceUrl'] or record.keys() != previous.keys()
            or record.get('provider') != previous.get('provider')):
        return False
    day = checked.date().isoformat()
    supplementary = row.get('pageRankings', {})
    if supplementary and (isin != 'IE00BDVPNG13' or not set(supplementary) <= set(RANKINGS)):
        return False
    for key in (*RANKINGS, 'characteristics', 'performance'):
        field = record.get(key, {})
        if key in supplementary:
            if (field != previous.get(key)
                    or not corroborates_precise_book(field, supplementary[key], configured)):
                return False
            field = supplementary[key]
        elif (isin == 'IE00BDVPNG13' and key in RANKINGS
              and previous.get(key, {}).get('rankClassificationID') is not None
              and field.get('asOf') == previous[key]['asOf'] and field != previous[key]):
            return False
        if (field.get('checkedAt') != day or not field.get('asOf')
                or not previous.get(key, {}).get('asOf', '') <= field['asOf'] <= day):
            return False
        if key == 'performance':
            if (field.get('sourceUrl') != configured['factsheetUrl'] or field.get('basis') != 'fund'
                    or field.get('currency') != 'USD' or not re.fullmatch('[a-f0-9]{64}', str(field.get('sha256')))
                    or field.get('method') != 'calendar-year exact-share NAV return, net of fees'
                    or field.get('years') != previous['performance']['years']):
                return False
        elif any(field.get(k) != page.get(k) for k in ('sourceUrl','sha256','asOf')):
            return False
    expected = dict(checkedAt=day, sourceUrl=page['sourceUrl'], asOf=page['asOf'])
    return record.get('characteristicChecks') == {'terPct': expected}


def verify_aum_pair(value, old, share, checked):
    """Second check on the exact bytes proposed for publication."""
    if (share['isin'] not in {'IE00BKLF1R75','IE00BDVPNG13'} or checked.date() < dt.date(2026,12,10)
            or value.get('aum') == old.get('aum')):
        return
    from issuer_routes import ROUTES
    import math
    a = value.get('aum', {})
    b = a.get('directoryProof', {})
    if not (a.get('sourceUrl') == share['sourceUrl']
            and b.get('sourceUrl') == ROUTES['wisdomtree']['fundDirectory']
            and a.get('currency') == b.get('currency') == 'USD'
            and a.get('scope') == b.get('scope') == 'fund'
            and type(a.get('amount')) in (int,float) and math.isfinite(a['amount'])
            and a['amount'] == b.get('amount') and a['amount'] > 0
            and a.get('checkedAt') == checked.date().isoformat()
            and a.get('asOf') == b.get('asOf')
            and '2026-12-11' < a.get('asOf','') <= a['checkedAt']
            and a['asOf'] >= old.get('aum',{}).get('asOf','')
            and all(re.fullmatch('[a-f0-9]{64}', str(x.get('sha256'))) for x in (a,b))):
        raise ValueError('Missing concordant WisdomTree AUM proofs')


def isolated_pdf(row, outcome, configured, checked, old):
    """Only for the two affected funds. Never promote the disputed AUM."""
    isin = configured['isin']
    if (isin not in {'IE00BKLF1R75','IE00BDVPNG13'} or row.get('isin') != isin
            or outcome.get('instrument',isin) != isin or outcome.get('status') != 'failed'
            or outcome.get('operationAttempted') is not True or outcome.get('sourceAttempted') is False):
        return False
    errors = row.get('collectionErrors', [])
    aum = [e for e in errors if e.get('field')=='aum']
    allocations = [e for e in errors if e.get('field') in RANKINGS]
    if (len(aum)!=1 or aum[0].get('retainedPrimary') is not False
            or aum[0].get('phase')!='validation' or len(errors)!=1+len(allocations)
            or outcome.get('field')!=', '.join(sorted(e['field'] for e in errors))):
        return False
    from issuer_routes import ROUTES
    url = ROUTES['wisdomtree']['fundDirectory']
    attempts = row.get('sourceAttempts', [])
    if aum[0].get('url')!=url or not any(a.get('url')==url and a.get('status')=='quarantined'
            and a.get('fields')==['aum'] and a.get('directory') for a in attempts):
        return False
    value = row.get('record', {})
    pdf = configured['factsheetUrl']
    if (not pdf.endswith('/'+isin) or value.get('sourceUrl')!=pdf
            or value.get('productId')!=isin or value.get('currency')!='USD'
            or not any(a.get('url')==pdf and a.get('status')=='validated' for a in attempts)
            or any(value.get(k)!=old.get(k) for k in (old.keys()|value.keys())
                   - {'sourceUrl','performance','characteristicChecks',*RANKINGS})):
        return False
    perf=value.get('performance',{})
    day=checked.date().isoformat()
    if (perf.get('checkedAt')!=day or perf.get('sourceUrl')!=pdf
            or not re.fullmatch('[a-f0-9]{64}', str(perf.get('sha256')))
            or perf.get('currency')!='USD' or perf.get('basis')!='fund'
            or perf.get('method')!='calendar-year exact-share NAV return, net of fees'
            or not perf.get('years') or perf['years']!=old.get('performance',{}).get('years')):
        return False
    if value.get('characteristicChecks')!=old.get('characteristicChecks'):
        fees=value.get('characteristicChecks',{})
        fee=fees.get('terPct',{})
        if (set(fees)!={'terPct'} or fee.get('sourceUrl')!=pdf or fee.get('checkedAt')!=day
                or fee.get('sha256')!=perf['sha256'] or fee.get('sourceAsOf')!=perf.get('asOf')
                or fee.get('controlMethod')!='unchanged-fee-corroboration'
                or fee.get('asOf')!=old.get('characteristics',{}).get('asOf')):
            return False
    if allocations:
        return (len(allocations)==3 and {e['field'] for e in allocations}==set(RANKINGS)
                and all(e.get('reason')=='Missing/duplicate rankings security identifiers'
                        and e.get('networkAttempted') is True and e.get('phase')=='validation' for e in allocations)
                and all(value.get(k)==old.get(k) for k in RANKINGS))
    ticker = 'VOLT' if isin=='IE00BKLF1R75' else 'WTAI'
    api = 'https://dataspanapi.wisdomtree.com/funddetails/rankings/?ticker='+ticker+'%20LN&isoCode=en-GB'
    books = [value.get(k,{}) for k in RANKINGS]
    return (any(a.get('url')==api and a.get('status')=='validated' and set(a.get('fields',[]))==set(RANKINGS)
                for a in attempts)
            and len({(b.get('asOf'),b.get('sha256')) for b in books})==1
            and all(b.get('sourceUrl')==api and b.get('checkedAt')==day and b.get('rows')
                    and re.fullmatch('[a-f0-9]{64}',str(b.get('sha256')))
                    and b.get('identitySourceUrl')==pdf and b.get('identitySha256')==perf['sha256']
                    and b.get('identityAsOf')==perf.get('asOf') for b in books))


def qualified_publication_fallback(row, outcome, configured, checked, previous):
    return (qualified_transport_fallback(row, outcome, configured, checked)
            or qualified_wisdomtree_fields(row, outcome, configured, checked, previous)
            or isolated_pdf(row, outcome, configured, checked, previous)
            or qualified_pdf_with_retained_allocations(row, outcome, configured, checked, previous))


def audit(root, report, started, base, *, only=None, run_id=None, attempt=None, now=None):
    # Determine the requested instruments from inputs before examining results.
    config = load((root / 'scripts/exposure-etf-expansion.json').read_bytes())['instruments']
    configured = {s['isin']: s for s in config}
    requested = list(configured) if only is None else only
    if len(requested) != len(set(requested)) or set(requested) - set(configured):
        raise ValueError('Unknown or duplicated requested exposure instrument')
    wanted = set(requested)
    contract = validate_contract(report['resultContract'])
    plan_contract = validate_contract(started['resultContract'])
    plan = contract.get('inputPlan')
    if not plan or plan != plan_contract.get('inputPlan'):
        raise ValueError('Observation and pre-acquisition plan disagree')
    if plan.get('producer') != 'collect_exposure_expansion' or plan.get('reportStem') != 'exposure-expansion':
        raise ValueError('Wrong producer plan')
    if plan.get('codeSha') != base:
        raise ValueError('Report belongs to another acquisition revision')
    if not run_id or not attempt or str(plan.get('runId')) != str(run_id) or str(plan.get('attempt')) != str(attempt):
        raise ValueError('Report belongs to another GitHub run or attempt')
    scope = contract['scope']
    prefix = 'etf-exposure-expansion-'
    if set(scope['expectedIds']) != {prefix + isin for isin in configured}:
        raise ValueError('Expected instrument universe differs from configured inputs')
    if set(scope['requestedIds']) != {prefix + isin for isin in wanted}:
        raise ValueError('Report selection differs from requested instruments')
    now = now or dt.datetime.now(dt.timezone.utc)
    checked = instant(report['checkedAt'])
    if not instant(plan['declaredAt']) <= checked <= now:
        raise ValueError('Invalid acquisition/control chronology')
    rows = report['shares']
    ids = [r['isin'] for r in rows]
    if len(ids) != len(set(ids)) or set(ids) != wanted:
        raise ValueError('Missing, duplicate or unselected native exposure result')
    current = load((root / REGISTRY).read_bytes())
    previous = load(git_bytes(root, base, REGISTRY))
    if set(current) != set(previous):
        raise ValueError('Exposure publication cannot add or remove instruments')
    outcomes = {r['instrument']: r for r in contract['outcomes']}
    from collect_exposure_expansion import qualify, qualify_refresh
    for row in rows:
        isin = row['isin']
        old, value = previous[isin], current[isin]
        if row.get('status') == 'failed':
            if value != old or outcomes[isin]['status'] != 'failed':
                raise ValueError('Failed source changed its last valid record: ' + isin)
            continue
        outcome = outcomes[isin]
        source_success = (outcome['status'] in ('succeeded', 'unchanged-verified')
                          and outcome.get('sourceAttempted') is True
                          and not row.get('collectionErrors'))
        verify_aum_pair(value, old, configured[isin], checked)
        fallback = qualified_publication_fallback(row, outcome, configured[isin], checked, old)
        if row.get('status') != 'validated' or not (source_success or fallback):
            raise ValueError('A missing result or cache cannot certify source success: ' + isin)
        if value != row['record']:
            raise ValueError('Registry differs from validated source record: ' + isin)
        if any(value.get(k) != old.get(k) for k in ('currency', 'productId')):
            raise ValueError('Exact instrument identity changed: ' + isin)
        # Reuse the actual producer's qualification on the normalized observation.
        # The operation's exact ISIN is bound above to the declared input plan.
        qualify({**value, 'isin': isin}, configured[isin])
        retained = row.get('retainedFields', [])
        for field in retained:
            name = field['field']
            if name != 'countries' or value.get(name) != old.get(name):
                raise ValueError('Retained field changed value, date or proof: ' + isin)
            candidate = {**value, 'isin': isin, 'unavailable': row.get('unavailable', [])}
            candidate.pop(name, None)
            if not qualify_refresh(candidate, configured[isin], old, now):
                raise ValueError('Retained country scope is no longer qualified: ' + isin)
        for name in ('countries', 'sectors', 'holdings', 'performance'):
            field = value.get(name)
            if not isinstance(field, dict):
                continue
            for key in ('asOf', 'checkedAt'):
                stamp = field.get(key)
                prior_field = old.get(name)
                old_stamp = prior_field.get(key) if isinstance(prior_field, dict) else None
                if stamp and (dt.date.fromisoformat(stamp[:10]) > now.date() or old_stamp and stamp < old_stamp):
                    raise ValueError('Financial/control date regressed or is future: ' + isin + ' ' + name)
    for isin in set(previous) - wanted:
        if current[isin] != previous[isin]:
            raise ValueError('Targeted collection changed an unselected instrument: ' + isin)
    return len(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=('inputs', 'validate'))
    parser.add_argument('--base', required=True)
    parser.add_argument('--upstream', default='HEAD^')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--plan', type=Path)
    parser.add_argument('--only', nargs='*')
    args = parser.parse_args()
    if args.mode == 'inputs':
        print('Independent publication outputs:', inputs(ROOT, args.base, args.upstream))
    else:
        if not args.report or not args.plan:
            parser.error('--report and --plan are required')
        count = audit(ROOT, load(args.report.read_bytes()), load(args.plan.read_bytes()), args.base,
                      only=args.only, run_id=os.environ.get('GITHUB_RUN_ID'),
                      attempt=os.environ.get('GITHUB_RUN_ATTEMPT'))
        print('Exposure source results and unchanged/retained records verified:', count)


if __name__ == '__main__':
    main()

"""Private index, public-source data only. Never check out a remote candidate tree."""
import argparse
import datetime as dt
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from zoneinfo import ZoneInfo
from urllib.parse import urlsplit, parse_qs, unquote

UTC = dt.timezone.utc
LEVELS = 'src/data/anniversary-levels.json'
EQUITIES = 'src/data/global-equities.json'
CONFIG = 'scripts/monthly-automation.json'
POLICY = 'src/data/freshness-policy.json'
SCOPE = {
    'exposure-expansion': ['exposure-etf-expansion-records'],
    'publication': ['anniversary-levels', 'anniversary-index-history', 'purchasing-power-observations'],
    'pilot': ['automated-etf', 'automated-indices', 'annual-fx', 'official-performance-currencies'],
    'economic-data': ['automated-economic'],
    'regulatory-data': ['automated-regulatory', 'automated-broker-tariffs'],
    'scpi': ['automated-scpi'],
    'insurance': ['automated-insurance'],
    'instrument-metadata': ['automated-instrument-metadata'],
    'practical-sheets': ['automated-practical-sheets'],
    'presentation-actors': ['automated-presentation-actors'],
    'lifestrategy': ['lifestrategy', 'vanguard-equity-underliers', 'dca-complete-holdings'],
    'non-bond-expansion': ['non-bond-etf-records', 'non-bond-qualified-records', 'non-bond-monthly-records', 'non-bond-levels'],
    'bitcoin-monthly': ['bitcoin-yahoo-monthly', 'automated-indices'],
    'qualified-exposures': ['dca-complete-holdings', 'exposure-sleeves', 'qualified-exposure-etfs'],
}


def encode(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, allow_nan=False,
                      separators=(',', ':')).encode()


def digest(x):
    return hashlib.sha256(encode(x)).hexdigest()


def registry():
    sources = {x['id']:x for x in load(CONFIG)['series']}
    identities = {}
    for identity in load(EQUITIES):
        key = identity['id']
        spec = sources[key]
        if (spec['parser'] != 'yahoo' or any(spec[k] != identity[k] for k in ('currency','symbol'))
                or spec.get('isin',identity['isin']) != identity['isin']):
            raise ValueError('Unmatched equity '+key)
        identities[key] = {**identity, 'source':spec}
    return identities


def eligible(row, identity, now):
    """Same exact unconverted daily close only. No fallback for NAV, FX or indices."""
    try:
        checked = dt.datetime.fromisoformat(row['checkedAt'])
        day = dt.date.fromisoformat(row['asOf'])
        url = urlsplit(row['sourceUrl'])
        query = parse_qs(url.query)
        return (type(row['value']) in (int, float) and math.isfinite(row['value'])
                and row['value'] > 0 and row['parser'] == 'yahoo'
                and row['method'] == 'Dernière séance terminée ; cours brut'
                and row['maxAgeDays'] == 7 and row.get('variant') is None
                and row.get('indexCode') is None and not row.get('valuationBasis')
                and set(row) <= {'value','asOf','currency','parser','symbol','indexCode','variant',
                                 'sourceUrl','sha256','method','maxAgeDays','isin','checkedAt','ticker','listingEvidenceId','mic'}
                and all(row[k] == identity[k] for k in ('currency','symbol'))
                and all(row.get(k) == identity['source'].get(k) for k in ('isin','ticker','listingEvidenceId','mic'))
                and url.scheme == 'https' and url.netloc in ('query1.finance.yahoo.com','query2.finance.yahoo.com')
                and unquote(url.path) == '/v8/finance/chart/' + row['symbol']
                and query.get('interval') == ['1d'] and query.get('events') == ['splits']
                and re.fullmatch('[0-9a-f]{64}', row['sha256']) is not None
                and day.isoformat() == row['asOf'] and checked.tzinfo is not None
                and day < checked.astimezone(ZoneInfo(identity['source']['timezone'])).date() and checked <= now
                and now <= dt.datetime.combine(day, dt.time(), UTC) + dt.timedelta(days=7))
    except (ValueError, KeyError, TypeError, OverflowError, AttributeError):
        return False


def newer(row, old):
    if not old:
        return True
    # Same-date revisions require a fresh collector and review, never a replay.
    return (row['asOf'] > old['asOf'] or (row['asOf'] == old['asOf']
            and row['value'] == old['value'])) and (
        dt.datetime.fromisoformat(row['checkedAt']) > dt.datetime.fromisoformat(old['checkedAt']))


def equity_batch(levels, identities, report, now):
    result = {}
    seen = set()
    for item in report.get('outcomes', []):
        key = item['id'].removeprefix('anniversary-')
        if key not in identities:
            continue
        if key in seen:
            raise ValueError('Duplicate outcome ' + key)
        seen.add(key)
        row = levels.get(key, {})
        if (item.get('sourceAttempted') is True and item['status'] in ('succeeded','unchanged-verified')
                and eligible(row, identities[key], now)
                and item.get('responseSha256') == row['sha256']
                and all(item.get(k) == row[k] for k in ('checkedAt','asOf','sourceUrl'))):
            result[key] = row
    return result


def reconcile(previous, incoming, identities, now, rules, source):
    merged = {}
    for key, entry in previous.items():
        row = entry['observation']
        if digest(row) != entry['digest']:
            raise ValueError('Damaged candidate ' + key)
        if entry['rules'] == rules and eligible(row, identities.get(key, {}), now):
            merged[key] = entry
    for key, row in incoming.items():
        if eligible(row, identities.get(key, {}), now) and newer(row, merged.get(key, {}).get('observation')):
            merged[key] = dict(observation=row, digest=digest(row), rules=rules, source=source, isin=identities[key]['isin'])
    return merged


def git(*args, data=None, env=None):
    return subprocess.run(['git', *args], input=data, stdout=subprocess.PIPE,
                          check=True, env=env, timeout=100).stdout.rstrip(b'\n').decode()


def load(path):
    return json.loads(Path(path).read_bytes())


def fingerprint():
    return digest({p: git('rev-parse', 'HEAD:' + p) for p in [
        EQUITIES, POLICY, 'scripts/financial_candidates.py', 'scripts/refresh_anniversary_levels.py',
        'scripts/refresh_monthly_history.py', 'scripts/monthly-automation.json',
        'scripts/market_transport.py', 'src/data/anniversary-levels.js']})


def head(ref):
    remote = git('ls-remote','--heads','origin',ref)
    if not remote:
        return None
    git('fetch','--no-tags','--depth=1','--no-write-fetch-head','origin',ref)
    # Fetch may have raced a writer. Read exactly the advertised commit or retry.
    oid = remote.split()[0]
    git('cat-file','-e',oid+'^{commit}')
    return oid


def read_batch(oid, family):
    if not oid:
        return {}
    manifest = json.loads(git('show', oid+':capture.json'))
    if manifest.get('schema') != 1 or manifest.get('family') != family:
        raise ValueError('Unknown candidate format')
    if family != 'publication':
        return {}
    payload = git('show', oid+':equities.json').encode()
    if (manifest.get('status') != 'quarantined' or
            hashlib.sha256(payload).hexdigest() != manifest['hashes']['equities.json']):
        raise ValueError('Damaged candidate manifest')
    return json.loads(payload)


def commit_tree(parent, files):
    # Build from an empty index: neither working files nor remote code can enter implicitly.
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp)/'index'),
                   GIT_AUTHOR_NAME='github-actions[bot]', GIT_COMMITTER_NAME='github-actions[bot]',
                   GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com',
                   GIT_COMMITTER_EMAIL='41898282+github-actions[bot]@users.noreply.github.com')
        git('read-tree','--empty',env=env)
        for path, data in files.items():
            oid = git('hash-object','-w','--stdin',data=data)
            git('update-index','--add','--cacheinfo','100644',oid,path,env=env)
        tree = git('write-tree',env=env)
        if parent and tree == git('rev-parse',parent+'^{tree}'):
            return parent
        return git('commit-tree',tree,*(['-p',parent] if parent else []),
                   '-m','Financial evidence only — no publication authority',env=env)


def persist(family, files, batch, identities, rules, source, now):
    if family not in SCOPE:
        raise ValueError('Unknown producer')
    ref = 'refs/heads/finance-candidates/' + family
    for attempt in range(4):
        try:
            parent = head(ref)
            previous = read_batch(parent, family)
            selected = reconcile(previous, batch, identities, now, rules, source)
            payload = dict(files)
            if family == 'publication':
                payload['equities.json'] = encode(selected)
                if selected and not public_payload(payload['equities.json']):
                    raise ValueError('Restricted equity evidence')
            manifest = dict(schema=1, family=family, source=source, rules=rules,
                            status='quarantined', hashes={k: hashlib.sha256(v).hexdigest()
                                                         for k,v in payload.items()})
            # Avoid duplicate commits on retries of an unchanged generation.
            if parent:
                old = json.loads(git('show',parent+':capture.json'))
                if (old['hashes'] == manifest['hashes'] and old['rules'] == rules
                        and old['source'].get('invalidRegisters') == source.get('invalidRegisters')):
                    return parent, selected
            payload['capture.json'] = encode(manifest)
            oid = commit_tree(parent, payload)
            if parent != oid:
                git('push','--porcelain','origin',oid+':'+ref)
            return oid, selected
        except subprocess.CalledProcessError:
            if attempt == 3:
                raise
            time.sleep(2**attempt)


# Only normalized repository data. Never copy a response body or a signed URL
# into the public evidence branch. The exception list is conservative.
PRIVATE = re.compile(
    r'(?i)bearer\s+|-----BEGIN [^"]*PRIVATE KEY|github_pat_|gh[pousr]_|'
    r'(?i:password|authorization|access[_-]?token|api[_-]?key|client[_-]?secret|cookie)"\s*:|'
    r'[?&](?:token|key|auth|signature|sig|x-amz-signature|x-goog-signature|access[_-]?token|api[_-]?key)\s*='
    r'|"(?:token|secret|clientSecret|private[_-]?key|session[_-]?(?:token|id)|refresh[_-]?token|'
    r'auth[_-]?token|x-api-key|set-cookie|credential|raw[_-]?body|raw[_-]?responses?|response[_-]?body|(?:request|response)[_-]?headers)"\s*:'
    r'|[?&](?:awsaccesskeyid|x-amz-security-token|x-amz-credential|x-goog-credential|key-pair-id|jwt)='
    r'|https?://[^/\s"]+@|(?<![\w.+-])[\w.+-]+@[\w.-]+\.[a-z]{2,}')
# Compressed responses are opaque. Free-form diagnostics can carry private
# transport details even when they do not contain a recognizable credential.
RESTRICTED = re.compile(
    r'(?i)downloadconstituentsweights|trackinsight|etfexpress|'
    r'"(?:(?:source[_-]?)?responses?(?:[_-]?gzip)?(?:[_-]?base64)?|(?:collection[_-]?)?errors?|'
    r'failures?|exceptions?|messages?|warnings?|diagnostics?)"\s*:\s*(?!null\b|\[\]|\{\}|"")')


# Public widget identifier published in CoinShares' client scripts (see
# collect_coinshares_aum). Match only the registered read-only product URLs.
PUBLIC_WIDGET = re.compile(
    r'"https://www-api\.coinshares\.com/api/v2/Widgets\?ApiKey=(?P<widget>[A-Z0-9-]{36})&names='
    r'ISIN_(?:GRAPH|DYNKEYSTATISTICS)_(GB00BLD4Z(?:L17|M24))(?:%40%25)?,'
    r'ISIN_(?:KEYSTATS|STATMETADATA)_\2"')


def public_widget_match(match):
    # A new identifier requires verification before archival.
    if hashlib.sha256(match['widget'].encode()).hexdigest() != '002465c25c31d7963fff1285c32f45351f98bf073ad10078df0c62d81828667a':
        raise ValueError('Unverified public widget')
    return '"public-widget"'


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError('Ambiguous data register')
    return result


# Only this locally generated, numeric warning can accompany an actor
# snapshot. Keep the actual warning and its digest, never arbitrary messages.
ACTOR_DURATION_WARNING = re.compile(
    r'Pages officielles divergentes : présentation [0-9]{1,3} mois, schéma [0-9]{1,3} mois\. '
    r'Confirmer la durée dans les conditions de l’offre choisie\.')


def public_payload(data, *, actor_register=False):
    parsed = json.loads(data, object_pairs_hook=unique_object)
    if not isinstance(parsed, (list, dict)) or not parsed:
        raise ValueError('Empty or invalid data register')
    if actor_register:
        # Scan a copy with the allowlisted diagnostics removed. Never mutate
        # or reserialize the bytes which will actually be archived.
        def scan(obj):
            if isinstance(obj, dict):
                if (isinstance(obj.get('warnings'), list) and len(obj['warnings']) == 1
                        and isinstance(obj['warnings'][0], str)
                        and ACTOR_DURATION_WARNING.fullmatch(obj['warnings'][0])):
                    del obj['warnings']
                for value in obj.values():
                    scan(value)
            elif isinstance(obj, list):
                for value in obj:
                    scan(value)
        scan(parsed)
    normalized = PUBLIC_WIDGET.sub(public_widget_match, encode(parsed).decode())
    # Diagnostics can embed an encoded URL or a serialized error object.
    # Inspect decoded copies only. Never log the input or alter the digest.
    restricted = False
    for _ in range(4):
        if PRIVATE.search(normalized):
            raise ValueError('Unpublishable content')
        restricted = restricted or bool(RESTRICTED.search(normalized))
        decoded = unquote(normalized).replace(r'\"', '"')
        if decoded == normalized:
            return not restricted
        normalized = decoded
    raise ValueError('Excessively encoded content')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('family', choices=SCOPE)
    args = parser.parse_args()
    family = args.family
    if (os.getenv('GITHUB_REF') != 'refs/heads/master'
            or os.getenv('GITHUB_EVENT_NAME') not in ('schedule','push','workflow_dispatch')
            or os.getenv('GITHUB_REPOSITORY') != 'madmax91310/shinny-potato'):
        raise RuntimeError('Only trusted master producers may write candidates')
    if os.getenv('FINANCIAL_CANDIDATES') != 'true':
        raise RuntimeError('Capture requires explicit activation')
    now = dt.datetime.now(UTC)
    source = {'commit':git('rev-parse','HEAD'), 'run':os.environ['GITHUB_RUN_ID'],
              'attempt':os.environ['GITHUB_RUN_ATTEMPT']}
    files = {}
    rejected = []
    withheld = {}
    paths = ['src/data/' + name + '.json' for name in SCOPE[family]]
    paths += {
        'publication': ['scripts/source-snapshots/anniversary-indices.json'],
        'bitcoin-monthly': ['scripts/source-snapshots/bitcoin-automated.json'],
        'non-bond-expansion': ['scripts/source-snapshots/non-bond-monthly-active.json'],
        'lifestrategy': ['src/data/dca-holdings-status.json','src/data/dca-security-classifications.json'],
        'qualified-exposures': ['src/data/' + name + '.json' for name in (
            'dca-holdings-status','dca-security-classifications','vanguard-equity-underliers',
            'dca-equity-exposures','automated-etf','qualified-listing-records')],
    }.get(family, [])
    seed = set()
    if family == 'bitcoin-monthly':
        from bitcoin_archive import SERIES, SNAPSHOT, verify_closed_history
        # Identical provider observations normally generate no Git diff.
        # Bootstrap once from the already published register, retaining its
        # actual control date. Never copy the raw source into this branch.
        changed = git('diff','--name-only','HEAD','--', SERIES, SNAPSHOT)
        if changed or not head('refs/heads/finance-candidates/bitcoin-monthly'):
            current = verify_closed_history(load(SERIES), load(SNAPSHOT), now)
            if changed and not current:
                raise ValueError('Refuse an obsolete Bitcoin update')
            if current:
                seed = {SERIES, SNAPSHOT}
    for path in paths:
        if path not in seed and not git('diff','--name-only','HEAD','--',path):
            continue
        p = Path(path)
        if p.is_symlink() or not p.is_file() or p.stat().st_size > 32_000_000:
            rejected.append(path)
            continue
        # Whole source registries remain quarantined. No reconstruction from loose values.
        data = p.read_bytes()
        try:
            if path.startswith('scripts/source-snapshots/') or not public_payload(
                    data, actor_register=family == 'presentation-actors' and path == 'src/data/automated-presentation-actors.json'):
                withheld[path] = hashlib.sha256(data).hexdigest()
                continue
        except (ValueError, RecursionError):
            withheld[path] = hashlib.sha256(data).hexdigest()
            rejected.append(path)
            continue
        files[path] = data
    identities = registry()
    batch = {}
    if family == 'publication':
        try:
            report = load(Path(os.environ['RUNNER_TEMP'])/'anniversary-observation.json')
            levels = load(LEVELS)
            batch = equity_batch(levels, identities, report, now)
            if batch and not public_payload(encode(batch)):
                batch = {}
                rejected.append('equity redistribution')
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            batch = {}
            rejected.append('equity evidence')
    if withheld:
        files['withheld.json'] = encode(withheld)
        print('Restricted data omitted, digests only:', sorted(withheld))
    if not files and not batch and not rejected and family != 'publication':
        print('No changed financial input')
        return
    if rejected:
        source['invalidRegisters'] = rejected
    oid, selected = persist(family, files, batch, identities, fingerprint(), source, now)
    if rejected:
        raise ValueError('Incomplete capture, rejected: ' + ', '.join(rejected))
    print(f'{family}: {oid}, {len(files)} quarantined registers, {len(batch)} confirmed closes')
    if family == 'publication':
        print('Still eligible at this execution:', len(selected))
        # Never change collection outcomes or suppress original supplier failures.
        # Recovery is opt-in and limited to failed transport of unchanged raw-close contracts.
        if os.environ.get('RECOVER_EQUITY_CLOSES') == 'true':
            restored = recover(levels, identities, report, selected, dt.datetime.now(UTC))
            if restored:
                from data_automation import write_json_atomic
                write_json_atomic(Path(LEVELS), levels)
                print('Retained dated candidates for ordinary full validation:', sorted(restored))


def recover(levels, identities, report, selected, now):
    restored = []
    for item in report.get('errors', []):
        key = item['id'].removeprefix('anniversary-')
        if key not in selected or key not in levels:
            continue
        if not re.fullmatch(r'(?:The read operation timed out|timed out|HTTP Error (?:429|5\d\d): [^\[]+)(?: \[source: [^\]]+\])?',item.get('error','')):
            continue
        row = selected[key]['observation']
        old = levels[key]
        if (eligible(row, identities[key], now) and newer(row, old)
                and all(old.get(k)==row.get(k) for k in ('symbol','currency','isin','method','parser','maxAgeDays','ticker','listingEvidenceId','mic'))):
            levels[key] = row
            restored.append(key)
    return restored


if __name__ == '__main__':
    main()

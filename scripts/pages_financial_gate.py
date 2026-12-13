"""Last check under pages-production, using the uploaded tar and exact data checkout."""
import datetime as dt
import hashlib
import json
import math
import re
from pathlib import Path
import subprocess
import sys
import tarfile
from urllib.parse import parse_qs, urlsplit

UTC = dt.timezone.utc
DAY = dt.timedelta(days=1)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def artifacts(path):
    names = {'build-info.json', 'data/publication-manifest.json', 'data/asset-field-coverage.json'}
    found = {}
    bundle = {}
    public = {}
    sheets = {}
    with tarfile.open(path, 'r:*') as archive:
        for member in archive:
            name = member.name.removeprefix('./')
            if name == 'index.html' or (name.startswith('assets/') and name.endswith('.js')):
                require(member.isfile() and name not in bundle, 'Invalid bundle entry')
                bundle[name] = hashlib.file_digest(archive.extractfile(member), 'sha256').hexdigest()
            if name.startswith('data/') and not member.isdir():
                require(member.isfile() and name not in public, 'Invalid data entry')
                body = archive.extractfile(member).read()
                public[name] = blob(body)
                if name.startswith('data/etf-sheets/'):
                    sheets[name] = hashlib.sha256(body).hexdigest()
            if name in names or name == 'anniversary-clock.json':
                require(member.isfile() and name not in found and member.size < 64000000,
                        'Unexpected Pages evidence ' + name)
                found[name] = archive.extractfile(member).read()
    require(names <= found.keys(), 'Incomplete Pages artifact')
    found['bundle'] = bundle
    found['public'] = public
    found['sheets'] = sheets
    return found


def blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


def verify_clock(files, levels):
    if 'anniversary-clock.json' not in files:
        return False
    clock = json.loads(files['anniversary-clock.json'])
    bundle = files['bundle']
    require(clock['version'] == 1 and clock['files'] == bundle and 'index.html' in bundle
            and any(k.endswith('.js') for k in bundle)
            and clock['levels'] == hashlib.sha256(levels).hexdigest(), 'Invalid runtime seal')
    return True


def check_identity(key, row, equities, now):
    checked = dt.datetime.fromisoformat(row['checkedAt'])
    require(row['maxAgeDays'] == 7 and type(row['value']) in (int, float)
            and 0 < row['value'] < math.inf and checked.date().isoformat() >= row['asOf']
            and checked <= now and re.fullmatch('[a-f0-9]{64}', row['sha256'])
            and row['sourceUrl'].startswith('https://'), 'Invalid level '+key)
    if key in equities:
        from financial_candidates import eligible
        require(eligible(row, equities[key], checked), 'Invalid close '+key)
    elif key == 'nasdaq100':
        require(row['symbol'] in ('XNDX','^XNDX') and row['variant']=='TOTAL'
                and row['currency']=='USD', 'Wrong Nasdaq convention')
    else:
        eur = key == 'etfLU1737652823Nav'
        require(row['isin'] == key[3:-3] and row['currency']=='EUR'
                and row['nativeCurrency']==('EUR' if eur else 'USD')
                and row['valuationBasis']==('fund-nav-price' if eur else 'fund-nav-total-return')
                and row['parser']=='official-nav' and row['nativeValue']>0 and row['fxFactor']>0
                and (row['fxFactor']==1 if eur else row['fxAsOf'] <= row['asOf'])
                and math.isclose(row['value'], row['nativeValue']*row['fxFactor']), 'Wrong NAV '+key)


FLOT = 'IE00BZ048462'


def annual_scope(rows, now, seal, source, sheets, policy):
    matches = [r for r in rows if r['id'] == FLOT and r['field'] == 'performance']
    require(len(matches) == 1, 'Missing FLOT proof')
    cert = matches[0]
    if not seal:
        require(cert['state'] == 'current', 'Missing FLOT proof')
        return False
    require(seal['isin'] == FLOT and seal['path'] in sheets
            and sheets[seal['path']] == seal['digest'], 'Unsealed FLOT sheet')
    share = source('automated-etf')[FLOT]
    perf = share['performance']
    require(str(share['productId']) == '288500' and share['characteristics']['distribution'] == 'Distributing'
            and perf['basis'] == 'fund' and perf['currency'] == 'USD'
            and 'NAV total return, income reinvested, fund fees included' in perf['method']
            and cert['present'] is True and cert['sourceUrl'] == perf['sourceUrl']
            and cert['checkedAt'] == perf['checkedAt'], 'Invalid FLOT identity')
    years = perf['years']
    require(years and all(re.fullmatch('[0-9]{4}', y) for y in years) and max(map(int, years)) < now.year
            and set(map(str, range(2018, max(2025, max(map(int, years))) + 1))) == set(years) and cert['asOf'] == max(years)
            and perf['asOf'] == max(years)+'-12-31', 'Incomplete FLOT calendar')
    for year, value in years.items():
        evidence = perf['yearEvidence'][year]
        url = urlsplit(evidence['sourceUrl'])
        require(type(value) in (float, int) and -100 < value < math.inf
                and evidence['asOf'] == year+'-12-31'
                and url.scheme == 'https' and url.netloc == 'www.blackrock.com'
                and parse_qs(url.query).get('portfolioId') == ['288500']
                and re.fullmatch('[a-f0-9]{64}', evidence['sha256']), 'Invalid FLOT evidence '+year)
    checked = dt.date.fromisoformat(perf['checkedAt'])
    require(dt.date.fromisoformat(perf['asOf']) <= checked <= now.date(), 'Invalid FLOT date')
    overdue = (now.date()-checked).days > policy['checkDays']
    if overdue:
        require(cert['state'] == 'check-overdue' and seal['historicalOnly'] is True,
                'FLOT not isolated')
    else:
        require(cert['state'] == 'current' and
                (now.date()-dt.date.fromisoformat(perf['asOf'])).days <= policy['dataDays'],
                'Missing FLOT proof')
    return overdue


def validate(files, code, data, now, read=lambda path: Path(path).read_bytes()):
    info = json.loads(files['build-info.json'])
    require(info['sha'] == code and info.get('dataSha', code) == data, 'Wrong code or data revision')
    built = dt.datetime.fromisoformat(info['builtAt'].replace('Z', '+00:00'))
    require(built <= now and built.year == now.year, 'Future build or calendar rollover')
    manifest = json.loads(files['data/publication-manifest.json'])['files']
    for path, digest in manifest.items():
        if path.startswith('public/data/') and 'public' in files:
            require(files['public'].get(path[7:]) == digest, 'Unsealed public file '+path)
    raw = files['data/asset-field-coverage.json']
    require(blob(raw) == manifest['public/data/asset-field-coverage.json'], 'Unsealed certificates')
    coverage = json.loads(raw)
    # The report qualifies fields per UTC day. If midnight passed, a fresh
    # qualification is required, including secondary fields represented as current.
    require(coverage['checkedAt'] == now.date().isoformat(), 'Rebuild required after UTC midnight')
    def source(name):
        path = 'src/data/' + name + '.json'
        body = read(path)
        require(blob(body) == manifest[path], 'Unsealed financial input ' + path)
        return json.loads(body)
    required = {r['id'] for r in source('global-equities')}
    required.update(('etfLU1737652823Nav','etfCH0454664001Nav','nasdaq100'))
    levels = source('anniversary-levels')
    extra = source('non-bond-levels')
    require(not (required & extra.keys()), 'Priority level overridden')
    require(required <= levels.keys(), 'Missing priority observation')
    isolated = verify_clock(files, read('src/data/anniversary-levels.json'))
    suspended = []
    if isolated:
        from financial_candidates import registry
        equities = registry()
        require(set(equities) == required - {'etfLU1737652823Nav','etfCH0454664001Nav','nasdaq100'},
                'Equity scope mismatch')
    for key, row in {**levels, **extra}.items():
        date = row['asOf']
        stamp = dt.datetime.fromisoformat(date+'-01' if len(date)==7 else date).replace(tzinfo=UTC)
        expires = stamp + DAY*row['maxAgeDays']
        if isolated and key in required:
            check_identity(key, row, equities, now)
            if now > expires:
                suspended.append(key)
                continue
        if key in required or stamp <= built <= expires:
            require(stamp <= now <= expires, 'Level expired before publication: '+key)
    policy = source('freshness-policy')
    seal = json.loads(files['anniversary-clock.json']).get('annual') if isolated else None
    if seal:
        require(seal['registry'] == hashlib.sha256(read('src/data/automated-etf.json')).hexdigest(),
                'FLOT registry changed')
    historical = annual_scope(coverage['rows'], now, seal, source, files.get('sheets', {}),
                    policy['fields']['etf.performance'] if seal else None)
    warn_suspensions(historical, suspended)
    return sorted(suspended)


def warn_suspensions(historical, suspended):
    if historical:
        print('::warning::FLOT verification overdue. Only dated closed years retained.')
    if suspended:
        print('::warning::Automatic anniversaries suspended: '+', '.join(sorted(suspended)))


if __name__ == '__main__':
    tar, code, data = sys.argv[1:]
    require(subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==data,
            'Deployment checkout changed')
    validate(artifacts(tar),code,data,dt.datetime.now(UTC))
    print('Pages artifact, snapshot and current financial clocks verified')

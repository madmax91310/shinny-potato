"""Last check under pages-production, using the uploaded tar and exact data checkout."""
import datetime as dt
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tarfile

UTC = dt.timezone.utc
DAY = dt.timedelta(days=1)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def artifacts(path):
    names = {'build-info.json', 'data/publication-manifest.json', 'data/asset-field-coverage.json'}
    found = {}
    with tarfile.open(path, 'r:*') as archive:
        for member in archive:
            name = member.name.removeprefix('./')
            if name in names:
                require(member.isfile() and name not in found and member.size < 64000000,
                        'Unexpected Pages evidence ' + name)
                found[name] = archive.extractfile(member).read()
    require(set(found) == names, 'Incomplete Pages artifact')
    return found


def blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


def validate(files, code, data, now, read=lambda path: Path(path).read_bytes()):
    info = json.loads(files['build-info.json'])
    require(info['sha'] == code and info.get('dataSha', code) == data, 'Wrong code or data revision')
    built = dt.datetime.fromisoformat(info['builtAt'].replace('Z', '+00:00'))
    require(built <= now and built.year == now.year, 'Future build or calendar rollover')
    manifest = json.loads(files['data/publication-manifest.json'])['files']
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
    for key, row in {**levels, **extra}.items():
        date = row['asOf']
        stamp = dt.datetime.fromisoformat(date+'-01' if len(date)==7 else date).replace(tzinfo=UTC)
        expires = stamp + DAY*row['maxAgeDays']
        if key in required or stamp <= built <= expires:
            require(stamp <= now <= expires, 'Level expired before publication: '+key)
    require(any(r['id']=='IE00BZ048462' and r['field']=='performance' and r['state']=='current'
                for r in coverage['rows']), 'Missing FLOT proof')
    source('freshness-policy')


if __name__ == '__main__':
    tar, code, data = sys.argv[1:]
    require(subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==data,
            'Deployment checkout changed')
    validate(artifacts(tar),code,data,dt.datetime.now(UTC))
    print('Pages artifact, snapshot and current financial clocks verified')

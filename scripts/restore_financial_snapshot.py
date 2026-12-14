"""Offline recovery into a NEW directory. No checkout, network or live promotion.

A trusted local Git revision is the recovery target. Copy archive bytes only
when identical to that revision (including dates and provenance). A digest
can verify an independent Git copy but is never a recovered archive payload.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

from financial_candidates import SCOPE, unique_object


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', *args],
                                   env={**os.environ, 'GIT_NO_LAZY_FETCH': '1'},
                                   stderr=subprocess.DEVNULL)


def read_json(raw):
    obj = json.loads(raw, object_pairs_hook=unique_object)
    check(isinstance(obj, dict) and obj, 'Invalid register')
    return obj


def get(oid, path):
    key = oid + ':' + path
    check(git('cat-file', '-t', key).strip() == b'blob'
          and int(git('cat-file', '-s', key)) <= 32000000, 'Invalid object')
    return git('cat-file', 'blob', key)


def scope(family):
    extra = {'lifestrategy': ['dca-holdings-status','dca-security-classifications'],
             'qualified-exposures': ['dca-holdings-status','dca-security-classifications',
                'vanguard-equity-underliers','dca-equity-exposures','automated-etf','qualified-listing-records']}
    return {'src/data/'+k+'.json' for k in SCOPE[family]+extra.get(family, [])}


def restore(family, oid, target, destination):
    destination = Path(destination)
    check(not destination.exists() and not destination.is_symlink(), 'Destination exists')
    for ref in (oid, target):
        check(re.fullmatch('[a-f0-9]{40}', ref), 'Expected pinned SHA')
        check(git('cat-file', '-t', ref).strip() == b'commit', 'Expected commit')
    manifest = read_json(get(oid, 'capture.json'))
    source = manifest['source']
    check(manifest['schema'] == 1 and manifest['family'] == family
          and manifest['status'] == 'quarantined' and not source.get('invalidRegisters')
          and re.fullmatch('[a-f0-9]{40}', source['commit'])
          and re.fullmatch('[a-f0-9]{64}', manifest['rules'])
          and str(source['run']).isdigit(), 'Untrusted capture')
    allowed = scope(family)
    result = dict(family=family, snapshot=target, archive=oid, source=source,
                  status='historical-only', restored={}, withheld=[], different=[])
    if family == 'bitcoin-monthly':
        from bitcoin_archive import SERIES, SNAPSHOT, verify_closed_history
        import datetime as dt
        if SERIES in manifest['hashes']:
            series = read_json(get(oid, SERIES))
            # The evidence copy belongs to the pinned target, never the network.
            proof = read_json(get(target, SNAPSHOT))
            verify_closed_history(series, proof, dt.datetime.now(dt.timezone.utc))
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        stage = Path(tmp)/'snapshot'
        stage.mkdir()
        for name, digest in manifest['hashes'].items():
            check(name in allowed or name == 'withheld.json'
                  or (name == 'equities.json' and family == 'publication'), 'Unknown path')
            raw = get(oid, name)
            check(hashlib.sha256(raw).hexdigest() == digest, 'Corrupt payload '+name)
            # persist() always serializes the publication equity sidecar,
            # including {} on a cold start with only NAV/index observations.
            # It is never a register to restore. Keep path and hash checks
            # above, reject all other empty registers and malformed payloads.
            if family == 'publication' and name == 'equities.json' and raw == b'{}':
                continue
            obj = read_json(raw)
            if name == 'withheld.json':
                check(all(re.fullmatch('[a-f0-9]{64}', h) for h in obj.values()), 'Invalid digest')
                result['withheld'] = sorted(obj)
                continue
            if name == 'equities.json':
                # Recovery of each live quote stays exclusively in financial_candidates.
                continue
            if get(target, name) != raw:
                result['different'].append(name)
                continue
            out = stage/name
            out.parent.mkdir(exist_ok=True, parents=True)
            out.write_bytes(raw)
            check(hashlib.sha256(out.read_bytes()).hexdigest() == digest, 'Incomplete write')
            result['restored'][name] = dict(sha256=digest, keys=len(obj))
        if not result['restored']:
            result['status'] = 'no-matching-payload'
            return result
        (stage/'recovery.json').write_text(json.dumps(result, sort_keys=True))
        # Same filesystem. A second writer cannot replace a non-empty snapshot.
        stage.rename(destination)
    return result


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('family', choices=SCOPE)
    cli.add_argument('oid')
    cli.add_argument('target')
    cli.add_argument('destination')
    report = restore(**vars(cli.parse_args()))
    print(json.dumps(report))
    if not report['restored'] or report['different'] or report['withheld']:
        raise SystemExit(2)

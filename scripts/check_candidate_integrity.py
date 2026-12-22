"""Read-only daily check. Never execute, check out or promote candidate content."""
import argparse
import hashlib
import os
import tempfile
from pathlib import Path
from restore_financial_snapshot import scope
import json
import re
import subprocess
from financial_candidates import SCOPE, unique_object


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', *args],
                                   stderr=subprocess.DEVNULL, timeout=120,
                                   env={**os.environ, "GIT_NO_LAZY_FETCH":"1"})


def require(ok):
    if not ok:
        raise ValueError('Invalid financial archive')


def unpack(lane, oid, destination):
    """Reconstruct only candidate bytes in a fresh quarantine, never read HEAD."""
    require(not destination.exists() and not destination.is_symlink())
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        stage = Path(tmp)/'snapshot'
        stage.mkdir()
        result = recover(lane, oid, stage)
        stage.rename(destination)
        return result


def recover(lane, oid, stage):
    def read(name):
        key = oid + ':' + name
        require(git('cat-file','-t',key).strip()==b'blob' and
                0 < int(git('cat-file','-s',key)) <= 32000000)
        return git('cat-file','blob',key)
    require(lane in SCOPE and re.fullmatch('[a-f0-9]{40}', oid))
    data = json.loads(read('capture.json'), object_pairs_hook=unique_object)
    source = data['source']
    require(data['schema']==1 and data['family']==lane and data['status']=='quarantined'
            and re.fullmatch('[a-f0-9]{64}', data['rules']) and not source.get('invalidRegisters')
            and re.fullmatch('[a-f0-9]{40}',source['commit']) and str(source['run']).isdigit()
            and 0 < len(data['hashes']) <= 24)
    require(isinstance(data['hashes'], dict))
    registers = {}
    withheld = 0
    for name, digest in data['hashes'].items():
        require(name in scope(lane) or name=='withheld.json'
                or lane=='publication' and name=='equities.json')
        raw = read(name)
        require(hashlib.sha256(raw).hexdigest()==digest)
        body = json.loads(raw, object_pairs_hook=unique_object)
        require(isinstance(body,dict) and (body or name=='equities.json' and raw==b'{}'))
        require(json.dumps(body, allow_nan=False))
        if name=='withheld.json':
            require(all(re.fullmatch('[a-f0-9]{64}',v) for v in body.values()))
            withheld += len(body)
        elif name!='equities.json':
            out = stage/name
            out.parent.mkdir(exist_ok=True, parents=True)
            out.write_bytes(raw)
            saved = out.read_bytes()
            require(saved == raw and json.loads(saved, object_pairs_hook=unique_object)==body)
            registers[name] = digest
    return registers, withheld


def coverage(lane, registers, withheld, different):
    # A capture contains a delta, not necessarily every required register.
    # Neither a source digest nor another family's file fills a missing slot.
    missing = sorted(scope(lane) - registers.keys())
    if not registers or missing or withheld:
        return 'incomplète', missing
    return ('divergente' if different else 'octets conformes'), missing


def inspect(lane, oid, *, details=False):
    with tempfile.TemporaryDirectory() as tmp:
        registers, withheld = unpack(lane, oid, Path(tmp)/'isolated')
        # Compare identities only after reconstruction. A mismatch may be a
        # newer, unpublished candidate. Never recover directly into master.
        same = sum(git('rev-parse','HEAD:'+name).strip()==git('rev-parse',oid+':'+name).strip()
                   for name in registers)
        different = len(registers)-same
        if details:
            return same, different, withheld, *coverage(lane, registers, withheld, different)
        return same, different, withheld


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true',
                        help='Use only previously fetched origin refs and require a complete match to HEAD')
    offline = parser.parse_args().offline
    prefix = ('refs/remotes/origin/' if offline else 'refs/heads/') + 'finance-candidates/'
    lines = (git('for-each-ref', '--format=%(objectname) %(refname)', prefix)
             if offline else git('ls-remote', '--heads', 'origin', prefix+'*'))
    refs = {ref[len(prefix):]: sha for sha, ref in
            (line.split() for line in lines.decode().splitlines())
            if ref.startswith(prefix) and ref[len(prefix):] in SCOPE}
    require(refs)
    if not offline:
        git('fetch','--no-tags','--depth=1','--no-write-fetch-head','origin',*(prefix+k for k in refs))
    print('### Restauration hors réseau après récupération Git · sans publication')
    failed = []
    for lane in sorted(SCOPE):
        if lane not in refs:
            print('-',lane,'· branche absente')
            failed.append(lane)
            continue
        try:
            same, other, withheld, status, missing = inspect(lane, refs[lane], details=True)
            if offline and status != 'octets conformes':
                failed.append(lane)
            print('-', lane, '· restauration', status, '· registres absents', ', '.join(missing) or 'aucun')
            print('-',lane,refs[lane][:12],'· identiques à HEAD',same,'· distincts',other,'· empreintes seules',withheld)
        except (ValueError, KeyError, TypeError, AttributeError, OSError, subprocess.SubprocessError):
            print('-',lane,'· capture non vérifiable')
            failed.append(lane)
    if failed:
        raise SystemExit('Archives absentes, invalides ou restauration stricte non conforme : '+', '.join(failed))


if __name__ == '__main__':
    main()

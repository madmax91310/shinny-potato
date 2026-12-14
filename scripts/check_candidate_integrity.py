"""Read-only daily check. Never execute, check out or promote candidate content."""
import hashlib
import json
import re
import subprocess
from financial_candidates import SCOPE, unique_object


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', *args],
                                   stderr=subprocess.DEVNULL, timeout=120)


def require(ok):
    if not ok:
        raise ValueError('Invalid financial archive')


def inspect(lane, oid):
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
    restored = other = withheld = 0
    for name, digest in data['hashes'].items():
        require(re.fullmatch('src/data/[a-zA-Z0-9_-]+[.]json|withheld[.]json',name)
                or lane=='publication' and name=='equities.json')
        raw = read(name)
        require(hashlib.sha256(raw).hexdigest()==digest)
        body = json.loads(raw, object_pairs_hook=unique_object)
        require(isinstance(body,dict) and (body or name=='equities.json' and raw==b'{}'))
        if name=='withheld.json':
            require(all(re.fullmatch('[a-f0-9]{64}',v) for v in body.values()))
            withheld += len(body)
        elif name!='equities.json':
            if git('rev-parse','HEAD:'+name).strip()==git('rev-parse',oid+':'+name).strip():
                restored += 1
            else:
                other += 1
    return restored, other, withheld


def main():
    prefix = 'refs/heads/finance-candidates/'
    refs = {ref[len(prefix):]: sha for sha, ref in
            (line.split() for line in git('ls-remote','--heads','origin',prefix+'*').decode().splitlines())
            if ref.startswith(prefix) and ref[len(prefix):] in SCOPE}
    require(refs)
    git('fetch','--no-tags','--depth=1','--no-write-fetch-head','origin',*(prefix+k for k in refs))
    print('### Archives en quarantaine · intégrité uniquement, sans publication')
    failed = []
    for lane in sorted(SCOPE):
        if lane not in refs:
            print('-',lane,'· branche absente')
            failed.append(lane)
            continue
        try:
            same, other, withheld = inspect(lane, refs[lane])
            print('-',lane,refs[lane][:12],'· identiques à master',same,'· distincts',other,'· empreintes seules',withheld)
        except (ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError):
            print('-',lane,'· capture non vérifiable')
            failed.append(lane)
    if failed:
        raise SystemExit('Archives absentes ou invalides : '+', '.join(failed))


if __name__ == '__main__':
    main()

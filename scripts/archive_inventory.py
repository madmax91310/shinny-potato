"""Inventaire en lecture seule de l'arbre HEAD, sans lire les liens du checkout."""
import collections
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys


# Paires examinées manuellement. Aucun élargissement automatique du lot.
PILOT = {
    f'reports/investor-orbit-2026-11-16/{name}-before.png':
    f'reports/investor-redesign-2026-11-16/{name}-after.png'
    for name in ('berkshire', 'tepper')
}


def git(*args):
    return subprocess.check_output(['git', *args])


def blobs(entries):
    """Lire chaque objet une fois. Le texte est partagé par toutes ses occurrences."""
    cache = {}
    with subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as proc:
        for entry in entries[:-1]:
            header, raw = entry.split(b'\t', 1)
            mode, kind, oid = header.decode().split()
            path = raw.decode('utf8', 'surrogateescape')
            if kind != 'blob':
                raise ValueError(f'Sous-module à inventorier séparément : {path}')
            if oid not in cache:
                proc.stdin.write(oid.encode() + b'\n')
                proc.stdin.flush()
                size = int(proc.stdout.readline().split()[2])
                data = proc.stdout.read(size)
                if len(data) != size or proc.stdout.read(1) != b'\n':
                    raise IOError(path)
                cache[oid] = size, hashlib.sha256(data).hexdigest()
                if b'\0' not in data:
                    yield path, mode, oid, cache[oid], data.decode('utf8', 'replace')
                    continue
            yield path, mode, oid, cache[oid], None
        proc.stdin.close()
        proc.stdout.close()
        if proc.wait():
            raise IOError('git cat-file')


def classify(row, paths):
    path = row['path']
    if not path.startswith('reports/'):
        return 'indispensable', 'hors périmètre, conserver par précaution'
    if re.search('donnees-consolidees|financial|suivi|dila|amf|recovery|reliquat|data-review'
                 '|corrections-2026|dca-roadmap|investor-series|gdx-window|compositions|distributions|dividend|validated-data|nav-|monthly', path, re.I):
        return 'indispensable', 'preuve historique ou reprise protégée'
    # Les deux liens de cette version vérifiée visent les homonymes de redesign.
    doc = 'docs/investor-redesign-2026-11-16.md'
    refs = set(row['references'])
    if paths.get(doc, {}).get('blob') == '0c27d1741313c8a6279813e805c3ef07da7c7004':
        refs.discard(doc)
    if path in PILOT and row['mode'] == '100644' and not refs:
        other = paths.get(PILOT[path])
        if other and other['mode'] == row['mode'] and other['sha256'] == row['sha256']:
            return 'candidat', 'capture identique conservée dans ' + PILOT[path]
    if row['references']:
        return 'à confirmer', 'mention du nom à qualifier, conserver'
    if path.endswith(('.png', '.jpg', '.webp')):
        return 'à confirmer', 'rendu daté sans reproduction démontrée, conserver'
    return 'à confirmer', 'usage ou provenance à établir, conserver'


def inventory():
    commit = git('rev-parse', 'HEAD').decode().strip()
    rows = []
    directories = collections.Counter()
    groups = collections.defaultdict(list)
    sources = collections.defaultdict(list)
    tokens = collections.defaultdict(set)
    unique = {}
    entries = git('ls-tree', '--full-tree', '-rz', commit).split(b'\0')
    # Indexer uniquement les termes recherchés, même dans les gros JSON.
    terms = collections.defaultdict(set)
    for entry in entries[:-1]:
        parts = os.fsdecode(entry.split(b'\t', 1)[1]).split('/')
        for term in {parts[-1], parts[1] if parts[0] == 'reports' and len(parts) > 1 else parts[0]}:
            words = re.findall(r'[\w.-]+', term)
            if words and len(max(words, key=len)) >= 4:
                terms[max(words, key=len)].add(term)
    for path, mode, oid, (size, digest), content in blobs(entries):
        p = PurePosixPath(path)
        family = '/'.join(p.parts[:2]) if p.parts[0] == 'reports' else p.parts[0]
        for parent in p.parents:
            if parent != PurePosixPath('.'):
                directories[str(parent)] += size
        groups[digest].append(path)
        sources[oid].append(path)
        unique[oid] = size
        if content is not None:
            seen = set()
            for match in re.finditer(r'[\w.-]+', content):
                word = match[0]
                if word in terms and word not in seen:
                    seen.add(word)
                    for term in terms[word]:
                        if term in content:
                            tokens[term].add(oid)
        rows.append(dict(path=path, mode=mode, blob=oid, bytes=size, sha256=digest,
                         family=family))
    families = {}
    paths = {r['path']: r for r in rows}
    for row in rows:
        path, family = row['path'], row['family']
        name = PurePosixPath(path).name
        refs = {src for oid in tokens.get(name, ()) for src in sources[oid] if src != path}
        row['references'] = sorted(refs)
        row['access'] = 'public Pages' if path.startswith('public/') else 'restreint par défaut'
        decision, reason = classify(row, paths)
        row.update(decision=decision, reason=reason)
        if family not in families:
            matches = tokens.get(family.split('/')[-1], ())
            families[family] = dict(bytes=0, files=0, decisions=collections.Counter(),
                                    mentions=sorted(s for oid in matches for s in sources[oid]
                                                    if not s.startswith(family + '/')))
        stats = families[family]
        stats['bytes'] += row['bytes']
        stats['files'] += 1
        stats['decisions'][decision] += 1
    # Distinguer les copies internes des doublons avec le reste du dépôt.
    # Les chemins et les groupes sont stables dans l'ordre de ls-tree.
    report_duplicates = {}
    report_excess = 0
    for digest, members in groups.items():
        reports = [name for name in members if name.startswith('reports/')]
        if len(reports) > 1:
            report_duplicates[digest] = reports
            report_excess += (len(reports) - 1) * paths[reports[0]]['bytes']
    duplicates = {k: v for k, v in groups.items() if len(v) > 1}
    total = sum(r['bytes'] for r in rows)
    return dict(commit=commit, shallow=git('rev-parse', '--is-shallow-repository').strip() == b'true',
                commits=int(git('rev-list', '--count', commit)), trackedBytes=total,
                uniqueBlobs=len(unique), blobBytes=sum(unique.values()),
                duplicateBytes=total-sum(unique.values()), duplicates=duplicates,
                reportDuplicateBytes=report_excess, reportDuplicates=report_duplicates,
                reportBytes=directories['reports'], trackedFiles=len(rows),
                top20=directories.most_common(20), families=families, files=rows)


def main(target):
    roots = [Path(os.fsdecode(field[9:])).resolve()
             for field in git('worktree', 'list', '--porcelain', '-z').split(b'\0')
             if field.startswith(b'worktree ')]
    target = Path(target)
    parent = target.parent.resolve(strict=True)
    common = Path(os.fsdecode(git('rev-parse', '--git-common-dir').rstrip(b'\n'))).resolve()
    if any(parent.is_relative_to(root) for root in [common, *roots]):
        raise ValueError('Destination externe obligatoire')
    result = inventory()
    with (parent / target.name).open('x', encoding='utf8') as out:
        json.dump(result, out, indent=1)


if __name__ == '__main__':
    os.umask(0o077)
    main(sys.argv[1])

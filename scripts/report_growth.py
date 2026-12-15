"""Comparer deux arbres GitHub complets, sans télécharger les rapports."""
from collections import Counter
import json
from pathlib import Path
import sys


def files(tree):
    if tree.get('truncated', True):
        raise ValueError('Arbre incomplet, mesure indisponible')
    return {f['path']: (f['sha'], f['size']) for f in tree['tree'] if f['type'] == 'blob'}


def measure(before, after):
    old, new = files(before), files(after)

    def reports(snapshot):
        return {p: v for p, v in snapshot.items() if p.startswith('reports/')}

    def excess(snapshot):
        # Une copie de référence demeure, de préférence hors de reports/.
        counts = Counter(snapshot.values())
        inside = Counter(reports(snapshot).values())
        return {v: min(n, counts[v] - 1) for v, n in inside.items()}

    def total(snapshot):
        return sum(size for _, size in reports(snapshot).values())

    previous = excess(old)
    added = {v: n - previous.get(v, 0) for v, n in excess(new).items()
             if n > previous.get(v, 0)}
    return dict(delta=total(new) - total(old), copies=sum(added.values()),
                duplicate_bytes=sum(size * count for (_, size), count in added.items()),
                groups=sorted(sha for sha, _ in added))


def main(base, head):
    stats = measure(*(json.loads(Path(p).read_bytes()) for p in (base, head)))
    print(json.dumps(stats))
    if stats['delta'] > 0 or stats['copies']:
        print(f"::warning::reports/ {stats['delta']:+d} octets, "
              f"{stats['copies']} copie(s) supplémentaire(s) "
              f"({stats['duplicate_bytes']} octets). Documenter les preuves nécessaires.")


if __name__ == '__main__':
    main(*sys.argv[1:])

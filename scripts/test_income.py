import datetime as dt
import json
from pathlib import Path
import tempfile
import time
import sys
import collect_income as ci

today = dt.date(2026, 12, 20)
urls = [ci.HCSF, ci.BDF + '2026-10']
sample = ['''"dateModified": "jeu 17/09/2026" "datePublished": "ven 27/09/2024"
le taux d’effort des emprunteurs est limité à 35 % ; la maturité ne doit pas excéder 25 ans (2 ans de différé pour ce crédit).''',
          '''Crédits aux particuliers - 2026-10 Mise en ligne le 7 Décembre 2026
Taux des crédits nouveaux (taux effectif au sens étroit) oct- 2026 (p)
dont crédits à l'habitat hors renégociations 3,09 3,32 3,32 3,37''']


def offline(url):
    raise TimeoutError()


def test_replay():
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'snapshot.json'
        sources = dict(zip(urls, sample))
        assert ci.collect(path, sources.get, today)
        saved = path.read_bytes()
        stamp = path.stat().st_mtime_ns
        assert ci.collect(path, offline, today)
        assert ci.collect(path, sources.get, today, True)
        assert path.stat().st_mtime_ns == stamp
        for failure in (offline, lambda url: 'corrompu', lambda url: sources[url].replace('3,37', '99,99')):
            assert not ci.collect(path, failure, today, True)
            assert json.loads(path.read_bytes()) == dict(json.loads(saved), warning=True)
            assert ci.collect(path, sources.get, today)
            assert path.read_bytes() == saved


if __name__ == '__main__':
    test_replay()
    print('Cache, rejeu, panne, corruption, incohérence et reprise OK')
    if '--live' in sys.argv:
        snapshots = []
        for i in range(2):
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / 'snapshot.json'
                start = time.monotonic()
                assert ci.collect(path)
                snapshots.append(path.read_bytes())
                print(round(time.monotonic() - start, 2), 's', len(snapshots[-1]), 'octets')
        assert snapshots[0] == snapshots[1] == ci.OUT.read_bytes()

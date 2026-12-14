"""One atomic snapshot of published annual INSEE indices. No monthly fallback."""
import argparse
import datetime as dt
import json
import math
import os
from pathlib import Path
import tempfile
import urllib.request
import xml.etree.ElementTree as ET

PATH = Path(__file__).resolve().parents[1] / 'src/data/annual-ipc.json'
URL = ('https://bdm.insee.fr/series/sdmx/data/IPC-2025/'
       'A.IPC.SO.00+01+03+073+09+1111+121+SO.SO+4007.INDICE.ENSEMBLE.FE.SO.BRUT.2025.FALSE?startPeriod=2010')
SCOPE = dict(FREQ='A', INDICATEUR='IPC', MENAGES_IPC='ENSEMBLE', REF_AREA='FE',
             BASIND='2025', SERIE_ARRETEE='FALSE', CORRECTION='BRUT', NATURE='INDICE',
             UNIT_MULT='0', UNIT_MEASURE='SO', **{'FORME-VENTE': 'SO'})
SERIES = {
    '011814260': ('SO', 'Énergie'),
    '011814639': ('00', 'Nomenclature Coicop : 00 - Ensemble'),
    '011814669': ('01', 'Nomenclature Coicop : 01 - Produits alimentaires et boissons non alcoolisées'),
    '011815451': ('03', 'Nomenclature Coicop : 03 - Articles d’habillement et chaussures'),
    '011817717': ('1111', 'Nomenclature Coicop : 11.1.1 - Restaurants, cafés et similaires (S)'),
    '011817822': ('121', 'Nomenclature Coicop : 12.1 - Assurance'),
    '011816725': ('073', 'Nomenclature Coicop : 07.3 - Services de transport de passagers'),
    '011817101': ('09', 'Nomenclature Coicop : 09 - Loisirs, sport et culture'),
}
PREFIX = 'Indice annuel des prix à la consommation - Base 2025 - Ensemble des ménages - France - '


class Pending(Exception):
    pass


def parse(body, last):
    data = {}
    pending = []
    for s in ET.fromstring(body).iter():
        if s.tag.split('}')[-1] != 'Series':
            continue
        key = s.get('IDBANK')
        if key in data or key not in SERIES:
            raise ValueError(f'Série inattendue ou dupliquée {key}')
        code, name = SERIES[key]
        expected = dict(SCOPE, COICOP2018=code, TITLE_FR=PREFIX + name,
                        PRIX_CONSO='4007' if code == 'SO' else 'SO')
        for field, value in expected.items():
            if s.get(field) != value:
                raise ValueError(f'{key} changement de {field}')
        values = data[key] = {}
        for obs in s:
            year = obs.attrib['TIME_PERIOD']
            number = float(obs.attrib['OBS_VALUE'])
            if (year in values or len(year) != 4 or not year.isdigit()
                    or not 2010 <= int(year) <= last or not math.isfinite(number) or number <= 0):
                raise ValueError(f'{key} observation invalide ou dupliquée {year}')
            status, quality = obs.get('OBS_STATUS'), obs.get('OBS_QUAL')
            if status not in ('A', 'P') or quality not in ('DEF', 'P') or obs.get('OBS_TYPE') != 'A':
                raise ValueError(f'{key} statut inconnu {year}')
            if 'P' in (status, quality):
                pending.append(f'{key} provisoire {year}')
            values[year] = number
        if not values or any(str(y) not in values for y in range(2010, int(max(values))+1)):
            raise ValueError(f'{key} historique incomplet')
        if int(max(values)) < last:
            pending.append(f'{key} arrêté en {max(values)}')
    if data.keys() != SERIES.keys():
        raise ValueError(f'Séries manquantes {SERIES.keys() - data.keys()}')
    if pending:
        raise Pending(', '.join(pending))
    return data


def fetch():
    with urllib.request.urlopen(URL, timeout=90) as response:
        return response.read()


def refresh(path, last, download=fetch, corrections=False):
    old = json.loads(path.read_text()) if path.exists() else {}
    try:
        candidate = parse(download(), last)
    except Pending as error:
        print('En attente', error)
        return False
    if candidate == old:
        print('Inchangé')
        return False
    changes = [(key, year, value, candidate[key][year])
               for key, series in old.items() for year, value in series.items()
               if candidate[key][year] != value]
    if changes:
        print('Révisions INSEE', changes)
        if not corrections:
            raise ValueError('Révision historique à contrôler séparément')
        candidate = {key: {y: candidate[key][y] for y in series} for key, series in old.items()}
    elif corrections:
        return False
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as out:
        json.dump(candidate, out, sort_keys=True, indent=2)
        out.write('\n')
    os.replace(out.name, path)
    return True


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--corrections', action='store_true')
    now = dt.datetime.now(dt.timezone.utc)
    print(now.isoformat(), URL, list(SERIES), flush=True)
    refresh(PATH, now.year - 1, corrections=args.parse_args().corrections)

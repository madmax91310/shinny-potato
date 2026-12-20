"""Contrôle local mensuel. Les millésimes changent après relecture."""
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from xml.etree import ElementTree
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2] / 'src/pages/france-100-menages'
OUT = Path(os.getenv('POSITION_OUT', ROOT / 'position/data.json'))
CACHE = Path(os.getenv('POSITION_CACHE', Path.home()/'.cache/el-position'))
CACHE.mkdir(parents=True, exist_ok=True)
REF = json.loads((ROOT/'references.json').read_text())
REF['S24'] = dict(url='https://www.insee.fr/fr/statistiques/8657156', published='23/10/2025')
BANK = {x['code']: x for x in json.loads((ROOT/'editions.json').read_text())}
PINS = {'S': '27eb685c70225779b4b6a14b343da9c49e903a7121271dab955c992ff63564ac', 'S24': 'cb7efaf1b9f688f5483ece7d8826ff1072b12d94f7356ce6a97bd44955ec2636', 'W': '2e8f0169e4fa5b09f04bc2de6660e7658d75e850efce1dae671fa749cf21a855', 'V': '3001d88dd8f9d75c3851044d7407c5501f65c9a00cb92aa070d94bf2af475584'}

def atomic(path, content):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(content)
    os.chmod(f.name, 0o644)
    os.replace(f.name, path)

def fetch(url):
    name = url.split('/')[-1]
    if os.getenv('POSITION_REPLAY'):
        return (Path(os.environ['POSITION_REPLAY'])/name).read_bytes()
    path = CACHE/name
    if path.exists() and time.time()-path.stat().st_mtime < 86400:
        return path.read_bytes()
    return subprocess.check_output(['curl','-fsSL','--max-time','15','--retry','1',
                                    '--max-filesize','3000000',url], timeout=35)

def clean(node):
    return ' '.join(node.get_text().split())

def num(cell):
    return int(cell.replace(' ',''))

def extract(key, raw):
    doc = BeautifulSoup(raw.decode(), 'html.parser')
    if REF[key]['published'] not in clean(doc.select_one('.date-diffusion')):
        raise ValueError('date')
    scope = {'S':'hors salariés de l’agriculture et des particuliers employeurs',
             'W':'France hors Mayotte, ménages vivant dans un logement ordinaire',
             'V':'ménage dont le revenu déclaré est positif ou nul'}[key[0]]
    if scope not in clean(doc):
        raise ValueError('périmètre modifié')
    tables = doc.select('table')
    def rows(i):
        return [[clean(c) for c in r.select('th,td')] for r in tables[i].select('tr')]
    if key.startswith('S'):
        i = 3 if key == 'S' else 2
        evidence = rows(i)
        groups = {name:[num(r[col]) for r in evidence[2:13]]
                  for name,col in [('Ensemble',5),('Femmes',1),('Hommes',3)]}
        if key == 'S' and groups['Ensemble'] != BANK['N01']['values']+BANK['N10']['values']:
            raise ValueError('N01/N10')
    elif key == 'W':
        evidence = [rows(i) for i in [0,3,5]]
        groups = {name:[num(r[col]) for r in evidence[0][1:]]
                  for name,col in [('Brut',1),('Net',2)]}
        if groups['Net'] != BANK['P18']['values'] + BANK['N12']['values'][1:]:
            raise ValueError('P18/N12')
        for prefix,table in zip(['Âge','Profession'],evidence[1:]):
            for row in table[1:-1]:
                groups[prefix+' · '+row[0]] = list(map(num,row[2:]))
    else:
        body = clean(doc)
        limits = [num(re.search(label+r' décile \(D\d\), niveau de vie [^.]+?atteint ([\d ]+) euros',body)[1])
                  for label in ['premier','neuvième']]
        evidence = [limits,rows(4)]
        groups = {'Ensemble':[limits[0],num(evidence[1][-1][6]),limits[1]]}
        for row in evidence[1][3:12]:
            groups[row[0]] = [num(row[6])]
    digest = hashlib.sha256(json.dumps(evidence,ensure_ascii=False).encode()).hexdigest()
    if digest != PINS.get(key) or any(v != sorted(v) or not v for v in groups.values()):
        raise ValueError('table à revoir '+digest)
    return dict(version=1, publisher='Insee', url=REF[key]['url'], published=REF[key]['published'], sha256=digest, groups=groups)

def main():
    lock = (OUT.parent/'.position.lock').open('w')
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    result = {}
    failed = []
    for key in ['S','S24','W','V']:
        url = REF[key]['url']
        previous = old.get(key,{})
        try:
            raw = fetch(url)
            data = extract(key,raw)
            if not os.getenv('POSITION_REPLAY'):
                atomic(CACHE/url.split('/')[-1],raw)
            data['collected'] = previous.get('collected') if previous.get('sha256') == data['sha256'] else dt.date.today().isoformat()
            result[key] = data
        except Exception as error:
            print(key,error,file=sys.stderr)
            failed.append(key)
            if previous:
                result[key] = dict(previous,warning=True)
    if len(result)==4 and result!=old:
        content = (json.dumps(result,ensure_ascii=False,indent=2)+'\n').encode()
        if OUT.exists():
            atomic(CACHE/'previous.json',OUT.read_bytes())
        atomic(OUT,content)
    try:
        feed = fetch('https://www.insee.fr/fr/flux/2')
        titles = ElementTree.fromstring(feed).findall('.//item/title')
        if not titles:
            raise ValueError('Flux vide')
        for item in titles:
            if re.search('salaire|patrimoine|niveau de vie|épargne|revenu|pauvreté',item.text,re.I):
                print('À examiner',item.text)
        if not os.getenv('POSITION_REPLAY'):
            atomic(CACHE/'2',feed)
    except Exception as error:
        print('Veille indisponible',error,file=sys.stderr)
        failed.append('RSS')
    return int(bool(failed))

if __name__ == '__main__':
    sys.exit(main())

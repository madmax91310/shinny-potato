"""Contrôle mensuel local des repères de crédit. Python 3, Linux."""
import datetime as dt
import fcntl
import hashlib
import html
import json
import os
from pathlib import Path
import re
from issuer_documents import download
from http.client import HTTPException
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/pages/france-100-menages/revenu/references.json'
HCSF = 'https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers'
BDF = 'https://www.banque-france.fr/fr/statistiques/credit/credits-aux-particuliers-'


def fetch(url):
    return download(url, max_bytes=5000000, timeout=20, max_attempts=2,
                    url_validator=lambda target: target == url).decode()


def plain(raw):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', raw)).split())


def record(org, url, period, published, scope, value, evidence):
    return dict(org=org, url=url, period=period, published=published, scope=scope,
                value=value, version=1, method='Extraction HTML, empreinte SHA-256 du passage normalisé',
                sha256=hashlib.sha256(evidence.encode()).hexdigest())


def parse_rules(raw):
    passage = re.search(r'le taux d’effort des emprunteurs.{1,190}?35 %.{1,110}?ne doit pas excéder 25 ans.{1,220}?crédit\)\.', plain(raw))[0]
    if '2 ans de différé' not in passage:
        raise ValueError()
    return record('HCSF', HCSF, re.search(r'"dateModified": "\w+ ([\d/]+)', raw)[1],
                  re.search(r'"datePublished": "\w+ ([\d/]+)', raw)[1],
                  'Octroi de crédits immobiliers en France, plafonds généraux',
                  '35 % • 25 ans', passage)


def parse_rate(raw, period):
    body = plain(raw)
    if 'Crédits aux particuliers - ' + period not in body:
        raise ValueError()
    publication = re.search(r'Mise en ligne le (\d+ \w+ \d{4})', body)[1]
    row = re.search(r'Taux des crédits nouveaux \(taux effectif au sens étroit.{1,220}?dont crédits à l.habitat hors renégociations(?: \d+,\d\d){3} (\d+,\d\d)', body)
    month = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'][int(period[-2:]) - 1]
    if not re.search(month + r'[a-zéû.]*-? ?' + period[:4] + r' \(p\)', row[0], re.I):
        raise ValueError()
    if not 0 < float(row[1].replace(',', '.')) < 20:
        raise ValueError()
    return record('Banque de France', BDF + period, period, publication,
                  'Taux des crédits nouveaux à l’habitat hors renégociations, France, toutes durées, hors frais et assurance (provisoire)',
                  row[1] + ' %', row[0])


def write(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False, mode='w') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')
    temp = Path(f.name)
    if json.loads(temp.read_text()) != data:
        raise ValueError()
    os.replace(temp, path)


def collect(path=OUT, get=fetch, today=None, force=False):
    today = today or dt.date.today()
    period = ((today.replace(day=1) - dt.timedelta(days=1)).replace(day=1)
              - dt.timedelta(days=1)).strftime('%Y-%m')
    fd = os.open(path.parent, os.O_RDONLY)
    try:
        return locked_collect(fd, path, get, today, force, period)
    finally:
        os.close(fd)


def locked_collect(fd, path, get, today, force, period):
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    old = json.loads(path.read_text()) if path.exists() else {}
    if not force and old.get('rate', {}).get('period') == period and not old.get('warning'):
        return True
    try:
        rules = parse_rules(get(HCSF))
        rate = parse_rate(get(BDF + period), period)
        if period < old.get('rate', {}).get('period', ''):
            raise ValueError()
        data = dict(rules=rules, rate=rate, warning=False)
        for k in ('rate', 'rules'):
            previous = old.get(k, {})
            data[k]['collected'] = previous.get('collected') if previous.get('sha256') == data[k]['sha256'] and previous.get('period') == data[k]['period'] else today.isoformat()
    except (ValueError, TypeError, OSError, HTTPException):
        data = dict(old, warning=True)
    if data != old:
        write(path, data)
    return not data['warning']


if __name__ == '__main__':
    sys.exit(0 if collect(force='--force' in sys.argv) else 1)

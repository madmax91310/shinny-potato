"""Contrôle manuel des pièces historiques, en mémoire, sans modifier le catalogue."""
import hashlib
import html
import json
import re
import subprocess
import time
from decimal import Decimal
from xml.etree import ElementTree as ET

from patrimoine_sec import SOURCE, request


def load(url):
    if url.startswith('https://www.sec.gov/'):
        return request(url)[1]
    if not url.startswith(('https://politique.pappers.fr/document/',
                           'https://raw.githubusercontent.com/louispaulet/hatvp-archive-wayback-machine/')):
        raise ValueError('hôte')
    time.sleep(0.35)
    return subprocess.check_output(['curl', '-fsS', '--max-time', '20', '--max-filesize',
                                    '500000', url], timeout=22)


def check_director(d, raw):
    root = ET.fromstring(raw)
    item = root.findall('.//' + d['table'])[d['row'] - 1]
    direct = [t for t in root.findall('.//nonDerivativeTransaction')
              if t.findtext('.//directOrIndirectOwnership/value') == 'D']
    for i, move in enumerate(d.get('moves', [])):
        t = direct[i]
        if (t.findtext('.//transactionCode') != move['code']
                or t.findtext('.//transactionDate/value') != move.get('date', d['date'])
                or Decimal(t.findtext('.//transactionShares/value')) != move['count']
                or ('usd' in move and Decimal(t.findtext('.//transactionPricePerShare/value')) != Decimal(str(move['usd'])))):
            return False
    return (root.findtext('documentType') == d['document']
            and root.findtext('.//rptOwnerName') == d['owner']
            and int(root.findtext('.//rptOwnerCik')) == int(d['id'][3:])
            and item.findtext('.//directOrIndirectOwnership/value') == 'D'
            and item.findtext('.//securityTitle/value') == d['security']
            and (item.findtext('.//transactionDate/value') or root.findtext('periodOfReport')) == d['date']
            and Decimal(item.findtext('.//sharesOwnedFollowingTransaction/value')) == Decimal(str(d['quantity'])))


def check_report(d, r, raw):
    if r.get('published'):
        text = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', raw.decode())).split())
        start = text.index('XII. - Le passif')
        debt = text[start:text.index('XIII.', start)].replace(' ', '').replace('.', '')
        if 'surrenderCents' in r:
            n = r['surrenderCents']
            if f'{n//100},{n%100:02d}' not in text[:start].replace(' ', '').replace('.', ''):
                return False
        return (d['name'].lower().split()[-1] in text.lower()
                and all(f'{n//100},{n%100:02d}€' in debt for n in r['values'])
                and (d['id'] != 'JO-MACRON' or 'Modulimmo23/11/2011' in debt))
    root = ET.fromstring(raw)
    items = root.findall(r['section'] + '/items/items')
    selected = [items[i-1] for i in r['lines']]
    if 'opened' in r and [t.findtext('dateSouscription') or t.findtext('datePassif') for t in selected] != r['opened']:
        return False
    if 'borrowed' in r and [Decimal(t.findtext('montant')) * 100 for t in selected] != r['borrowed']:
        return False
    return (root.findtext('origine') == 'ADEL' and root.findtext('complete') == 'true'
            and root.findtext('general/typeDeclaration/label').startswith('Déclaration de situation patrimoniale')
            and root.findtext('dateDepot')[:10] == '/'.join(reversed(r['filed'].split('-')))
            and len(set(r['lines'])) == len(r['values'])
            and [Decimal(items[i-1].findtext(r['field'])) * 100 for i in r['lines']] == r['values'])


def review(entries, fetch=load):
    issues = set()
    for d in entries:
        for r in d.get('reports', [d]):
            try:
                raw = fetch(r['url'])
                if r.get('sha256') and hashlib.sha256(raw).hexdigest() != r['sha256']:
                    raise ValueError('empreinte')
                if not (check_report(d, r, raw) if 'reports' in d else check_director(d, raw)):
                    raise ValueError('ligne')
            except (OSError, ValueError, TypeError, IndexError, KeyError, AttributeError,
                    ArithmeticError, ET.ParseError, subprocess.SubprocessError):
                issues.add(d['id'] + '/' + r.get('ref', 'SEC'))
    return sorted(issues)


if __name__ == '__main__':
    entries = [d for file in ('politique', 'dirigeants')
               for d in json.loads(SOURCE.with_name(file + '.json').read_text())]
    issues = review(entries)
    print(len(entries), 'personnes. Pièces à relire avant utilisation', issues)
    raise SystemExit(bool(issues))

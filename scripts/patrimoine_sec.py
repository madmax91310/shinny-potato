"""Contrôle manuel des seules pièces SEC sélectionnées. Aucune sauvegarde de document."""
import calendar
import fcntl
import hashlib
import html
import json
import re
import subprocess
import time
from datetime import date
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree

SOURCE = Path(__file__).resolve().parents[1] / 'src/pages/patrimoine-personnalites/positions.json'


def request(url):
    if not re.fullmatch(r'https://www\.sec\.gov/Archives/edgar/data/\d+/\d{18}/[\w.-]+', url):
        raise ValueError()
    time.sleep(0.6)
    result = subprocess.run([
        'curl', '-s', '--max-time', '18', '--max-filesize', '2000000',
        '-A', 'EpargnantLibre editorial research github.com/madmax91310/shinny-potato',
        '-w', '\n%{http_code} %{content_type}', url
    ], capture_output=True, check=True, timeout=20)
    raw, _, meta = result.stdout.rpartition(b'\n')
    status, _, mime = meta.partition(b' ')
    if status != b'200' or not raw:
        raise ValueError()
    return mime.split(b';')[0], raw


def check_form(entry, raw):
    root = ElementTree.fromstring(raw)
    form = entry['form']
    rows = root.findall('./nonDerivativeTable/nonDerivativeTransaction')
    if (root.tag != 'ownershipDocument' or root.findtext('documentType') != '4'
            or root.findtext('issuer/issuerTradingSymbol') != entry['id']
            or len(root.findall('reportingOwner')) != 1
            or root.findtext('.//rptOwnerName') != form['owner']
            or root.findtext('.//rptOwnerCik') != form['cik']
            or len(rows) != form['row'] or not rows):
        return False
    last = rows[-1]
    direct = last.findtext('.//directOrIndirectOwnership/value')
    if direct == 'I':
        note = root.findtext(".//footnote[@id='F2']", '')
        if entry['id'] != 'TSLA' or 'Revocable Trust' not in note or 'trustee' not in note:
            return False
    return (direct in ('D','I') and direct == form['direction']
            and last.findtext('transactionDate/value') == entry['date']
            and last.findtext('securityTitle/value', '').startswith('Common Stock')
            and last.findtext('.//sharesOwnedFollowingTransaction/value') == str(entry['quantity']))


def check_quote(entry, raw):
    day = date.fromisoformat(entry['date'])
    stamp = f'{calendar.month_name[day.month]} {day.day}, {day.year}'
    text = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', raw.decode(errors='replace'))).split())
    price = Decimal(entry['priceCents']) / 100
    pattern = (r'closing (?:price|level) of the ' + re.escape(entry['id']) + ' Stock on '
               + re.escape(stamp) + r' was \$([\d,]+\.\d{2})\.')
    return (entry['currency'] == 'USD' and 'Morgan Stanley' in text
            and re.findall(pattern, text) == [f'{price:,.2f}'])


def review(entries, fetch=request):
    issues = {}
    for entry in entries:
        for key, check, types in [('form', check_form, (b'text/xml', b'application/xml')),
                                  ('quote', check_quote, (b'text/html',))]:
            source = entry[key]
            try:
                mime, raw = fetch(source['url'])
                if (mime not in types or not check(entry, raw)
                        or hashlib.sha256(raw).hexdigest() != source['sha256']):
                    raise ValueError()
            except (OSError, ValueError, ElementTree.ParseError, subprocess.SubprocessError):
                issues[entry['id'] + '/' + key] = 'indisponible ou modifié, vérifier avant réutilisation'
    return issues


def run(directory):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = directory / 'revue-sec.json'
    with (directory / 'lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        entries = json.loads(SOURCE.read_text())
        issues = review(entries)
        payload = json.dumps({'consultation_initiale': {e['id']:e['collected'] for e in entries},
                              'a_verifier': issues}, ensure_ascii=False, indent=2)+'\n'
        if not target.exists() or target.read_text() != payload:
            with TemporaryDirectory(dir=directory) as tmp:
                candidate = Path(tmp) / 'new.json'
                candidate.write_text(payload)
                json.loads(candidate.read_text())
                candidate.replace(target)
        print(f'{len(entries)} fiches, {len(issues)} pièces à examiner', ', '.join(issues))
        return bool(issues)


if __name__ == '__main__':
    import os
    raise SystemExit(run(Path(os.environ.get('PATRIMOINE_CACHE', Path.home()/'.cache/ep-libre/patrimoine'))))

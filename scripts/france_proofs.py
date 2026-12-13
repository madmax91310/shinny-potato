"""Conservative document triage. No automatic financial requalification."""
from collections import Counter
import hashlib
import io
import re
import xml.etree.ElementTree as ET
import zipfile

from bs4 import BeautifulSoup
from issuer_documents import pdf_text

# Relative references to the pages already collected by collect_economic_data.
CACHE = dict(W='wealth', H='holdings', A='ageWealth', U='ageHoldings',
             G='transmissions', S='salaries', R='living')
FAST = {'Q', '9149846', '2', '3'}
WORDS = re.compile(r'\b(?:brut\w*|net\w*|m[oé](?:yenne|dian)\w*|personnes?|ménages?|'
                   r'métropoli\w*|mayotte|hors|inclus\w*|avant|après|impôts?|'
                   r'flux|encours|provisoire\w*|champ|rupture\w*|définition\w*|'
                   r'équivalent\w*|temps|annuel\w*|mensuel\w*|trimestr\w*|'
                   r'contrats?|titulaires?|millions?|milliards?|euros?|constants?|courants?)\b')


def sheets(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        def strings(root):
            return ''.join(t.text or '' for t in root.findall('.//{*}t'))
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            shared = [strings(row) for row in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        for name in sorted(z.namelist()):
            if re.fullmatch(r'xl/worksheets/sheet\d+.xml', name):
                for cell in ET.fromstring(z.read(name)).findall('.//{*}c'):
                    value = cell.findtext('{*}v')
                    if cell.get('t') == 'inlineStr':
                        value = strings(cell)
                    if value:
                        yield cell.get('r'), shared[int(value)] if cell.get('t') == 's' else value


def extract(url, raw):
    if url.endswith('.xlsx'):
        return '\n'.join(f'{key} | {value}' for key, value in sheets(raw))
    if url.endswith('.pdf'):
        return pdf_text(raw)
    page = BeautifulSoup(raw.decode(), 'html.parser')
    for tag in page.select('script,style,nav,header,footer'):
        tag.decompose()
    return (page.find('main') or page).get_text(' ', strip=True)


def signature(url, raw, targets):
    text = extract(url, raw).lower()
    text = re.sub(r'(?<=\d)[\u00a0\u202f ](?=\d{3}\b)', '', text)
    text = re.sub(r'(?<=\d),(?=\d)', '.', text)
    text = ' '.join(text.split())
    if not text:
        raise ValueError('Document vide')
    nums = list(re.finditer(r'(?<![a-z])[-−]?\d+(?:\.\d+)?', text))
    values = [float(m[0].replace('−', '-')) for m in nums]
    def digest(seq):
        return hashlib.sha256(str(seq).encode()).hexdigest()[:24]
    counts = Counter(values)
    positions = {}
    for i, n in enumerate(values):
        positions.setdefault(n, []).append(i)

    return dict(content=digest(text), numbers=digest(values), definitions=digest(WORDS.findall(text)),
                labels=digest(re.sub(r'[-−]?\d+(?:\.\d+)?', '#', text)),
                years=sorted({int(n) for n in values if 1990 <= n <= 2040 and int(n) == n}),
                cards={k: digest([(n, counts[n], positions.get(n) if counts[n] < 5 else None) for n in vs]) for k, vs in targets.items()})


def classify(old, new):
    if old['content'] == new['content']:
        return 'présentation', []
    if new['years'] and old['years'] and max(new['years']) > max(old['years']) and set(old['years']) <= set(new['years']):
        return 'nouvelle période possible', []
    affected = [k for k, v in old['cards'].items() if new['cards'].get(k) != v]
    if new['definitions'] != old['definitions']:
        return 'définition à vérifier', affected or list(old['cards'])
    if new['numbers'] != old['numbers']:
        return 'révision numérique à vérifier', affected
    return 'libellé à vérifier', []

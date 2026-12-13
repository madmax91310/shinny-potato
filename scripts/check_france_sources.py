"""Read-only source probe. Never promote changed evidence automatically."""
import argparse
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import urllib.parse
import subprocess
import re
import zipfile
from bs4 import BeautifulSoup

MODULE = Path(__file__).resolve().parents[1] / "src/pages/france-100-menages"
BASELINE = Path(__file__).with_name("france-sources.json")


def fingerprint(url, raw):
    """Include definitions, column headers and notes, not just numeric values."""
    if url.endswith(".xlsx"):
        with zipfile.ZipFile(io.BytesIO(raw)) as book:
            files = sorted(n for n in book.namelist() if n.startswith("xl/") and n.endswith(".xml"))
            if not any(n.startswith("xl/worksheets/") for n in files):
                raise ValueError("Classeur vide")
            raw = b"".join(n.encode() + book.read(n) for n in files)
    elif url.endswith(".pdf"):
        if not raw.startswith(b"%PDF") or b"%%EOF" not in raw:
            raise ValueError("PDF incomplet")
    else:
        page = BeautifulSoup(raw.decode("utf-8"), "html.parser")
        for tag in page.select("script, style, nav, header, footer"):
            tag.decompose()
        raw = " ".join((page.find("main") or page).get_text(" ", strip=True).split()).encode()
        if len(raw) < 400:
            raise ValueError("Publication vide")
    return hashlib.sha256(raw).hexdigest()


def fetch(url):
    with urllib.request.urlopen(url, timeout=40) as response:
        return response.read()


def check(refs, baseline, loader=fetch):
    def probe(pair):
        key, ref = pair
        url = ref["url"]
        try:
            digest = fingerprint(url, loader(url))
            status = "stable" if baseline.get(key) == [url, digest] else "à revoir"
            return key, {"status": status, "evidence": [url, digest]}
        except Exception as exc:
            return key, {"status": "indisponible", "error": str(exc)}
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        return dict(pool.map(probe, [(k, r) for k, r in refs.items() if r["url"]]))


def quarantine(report, previous):
    return {**previous, **{k: row["evidence"][1] for k, row in report.items() if row["status"] == "à revoir"}}



def targets(cards, key):
    def numbers(value):
        if isinstance(value, list):
            return [n for row in value for n in numbers(row)]
        return [value] if isinstance(value, (int, float)) else []
    linked = {'I','7457170'} if key in ('I','7457170') else {key}
    grouped = {}
    for card in cards:
        if card['source'] in linked or (key=='X' and card['code']=='E10'):
            grouped.setdefault(card['code'], []).extend(numbers(card['values']))
    return grouped


def observations():
    return json.loads(subprocess.check_output(['node', Path(__file__).with_name('france-observations.mjs')]))


def inspect_documents(refs, baseline, proofs, cards, cache=None, loader=fetch):
    from france_proofs import CACHE, signature, classify
    def probe(pair):
        key, ref = pair
        url = ref['url']
        try:
            if cache and key in CACHE:
                path = cache / CACHE[key]
                candidate = path.with_suffix('.url').read_text()
                if candidate != url:
                    return {'status': 'nouvelle adresse à qualifier', 'candidate': candidate}
                raw = path.read_bytes()
            else:
                raw = loader(url)
            digest = fingerprint(url, raw)
            result = {'evidence': [url, digest], 'status': 'stable'}
            if baseline[key][0] != url:
                result['status'] = 'nouvelle adresse à qualifier'
            elif baseline[key][1] != digest:
                result['status'], result['affected'] = classify(
                    proofs[key], signature(url, raw, targets(cards, key)))
            if key in ('B','2','3'):
                # Each bulletin links to adjacent issues in the same series.
                prefix = re.sub(r'-20[0-9]{2}(-q?[0-9]+)?$', '', url)
                candidates = [urllib.parse.urljoin(url, a['href']) for a in
                    BeautifulSoup(raw, 'html.parser').select('a[href]')]
                newer = [u for u in candidates if re.fullmatch(
                    re.escape(prefix)+r'-20[0-9]{2}(-q?[0-9]+)?',u) and u > url]
                if newer:
                    result['candidate'] = max(newer)
            return result
        except Exception as exc:
            return {'status': 'indisponible', 'error': str(exc)}

    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        jobs = {}
        for k,r in refs.items():
            if r['url'] and r['url'] not in jobs:
                jobs[r['url']] = pool.submit(probe, (k,r))
        return {k: jobs[r['url']].result() for k,r in refs.items() if r['url']}


def discover(report):
    from collect_economic_data import json_post, norm, INSEE
    # Fixed series are watched at their canonical address. Check the catalogue
    # for recurring bulletins whose URLs change with each release.
    for key, query, pattern in [
        ('V','niveau de vie pauvreté',r'niveau de vie et pauvrete en \d{4}'),
        ('9013403','revenus non-salariés',r'les revenus d.activite des non.salaries en \d{4}'),
        ('9149846','prix logements anciens',r'au .* trimestre \d{4}, les prix des logements anciens.*'),
        ('Q','pib pouvoir achat ménages',r'au .* trimestre \d{4}, le pib .*pouvoir d.achat.*'),
    ]:
        if key not in report:
            continue
        try:
            response = json_post(INSEE+'/fr/solr/consultation', dict(q=query, start=0, rows=100,
                filters=[], sortFields=[dict(field='dateDiffusion', order='desc')]))
            matches = [str(d['id']) for d in response['documents'] if d.get('diffusion')
                       and str(d['id']).isdigit() and re.fullmatch(pattern, norm(d.get('titre','')))]
            if not matches:
                raise ValueError('Aucune parution reconnue')
            candidate = INSEE+'/fr/statistiques/'+matches[0]
            if candidate != report[key].get('evidence', [''])[0]:
                report[key]['candidate'] = candidate
        except Exception as exc:
            report[key]['catalogue_error'] = str(exc)


def holds(report, previous):
    result = dict(previous)
    for k,row in report.items():
        for code in row.get('affected', []):
            result.setdefault(code, k+' • '+row['status']+' • contrôler la table et le champ')
    return result


if __name__ == "__main__":
    import datetime
    from france_proofs import FAST, CACHE
    parser = argparse.ArgumentParser()
    parser.add_argument("--quarantine", action="store_true")
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--scheduled", action="store_true")
    args = parser.parse_args()
    today = datetime.datetime.now(datetime.timezone.utc).date()
    refs = json.loads((MODULE / 'references.json').read_text())
    if args.scheduled and today.day != 1:
        refs = {k:v for k,v in refs.items() if k in FAST or k in CACHE}
    result = inspect_documents(refs, json.loads(BASELINE.read_text()),
        json.loads(BASELINE.with_name('france-proofs.json').read_text()),
        observations(), args.cache)
    discover(result)
    print(json.dumps({'checked':today.isoformat(),'documents':result}, ensure_ascii=False, indent=2))
    if args.quarantine:
        path = MODULE.parents[1] / "data/france-edition-review.json"
        updated = holds(result, json.loads(path.read_text()))
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(updated, indent=2, sort_keys=True) + "\n")
        tmp.replace(path)
    raise SystemExit(int(any(row["status"] not in ("stable","présentation") or
                             'candidate' in row or 'catalogue_error' in row for row in result.values())))

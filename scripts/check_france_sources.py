"""Read-only source probe. Never promote changed evidence automatically."""
import argparse
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import urllib.request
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--quarantine", action="store_true", help="Bloquer localement les sources modifiées")
    args = parser.parse_args()
    result = check(json.loads((MODULE / "references.json").read_text()), json.loads(BASELINE.read_text()))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if args.quarantine:
        path = MODULE / "review.json"
        updated = quarantine(result, json.loads(path.read_text()))
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(updated, indent=2, sort_keys=True) + "\n")
        tmp.replace(path)
    raise SystemExit(int(any(row["status"] != "stable" for row in result.values())))

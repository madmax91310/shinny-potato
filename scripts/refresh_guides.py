"""Revalider séparément chaque original approuvé, sans toucher aux brouillons."""

import concurrent.futures
import datetime as dt
import json
import http.client
import pathlib
import subprocess
import sys
import urllib.error
from zoneinfo import ZoneInfo
from data_automation import write_json_atomic, ResponseFormatError
from issuer_documents import download
from guide_claims import digest, extract, evidence, share, index_method
from guide_calculations import validate

ROOT = pathlib.Path(__file__).resolve().parents[1]
BANK = ROOT / "src/pages/tweet-bank"
REPORT = ROOT / "public/data/etf-guide-review.json"
CONTRACT = json.loads((ROOT / "scripts/guide-contracts.json").read_text())
SOURCES = CONTRACT["sources"]


def inspect(key, today, fetch=download):
    contract = SOURCES[key]
    url = contract["url"]
    try:
        body = fetch(url.split("#")[0], max_bytes=10_000_000)
        if len(body) < 500:
            raise ResponseFormatError("Document incomplet")
        text = index_method(body, key) if key in ("3", "63") else extract(body)
        if int(key) in (40, 41):
            values = share(text, int(key), today)
        else:
            passage = evidence(text, contract["passages"], int(key))
            if digest(passage) != contract["approved"]:
                raise ValueError("Passage officiel modifié")
            values = {"claims": contract["passages"], "passageHash": digest(passage)}
        if key in ("3", "63"):
            values.update(
                dateBasis="Méthode indicielle, aucun poids courant ou rendement de la part",
                issuerProduct="US46137V3574" if key == "3" else "US78462F1030",
            )
        if key in ("30", "31", "18", "61", "62", "20"):
            from guide_claims import edition

            values.update(edition(key, text, today))
        return dict(url=url, sha256=digest(body), checkedAt=str(today), **values)
    except (
        http.client.HTTPException,
        OSError,
        urllib.error.URLError,
        ResponseFormatError,
        subprocess.SubprocessError,
    ) as error:
        return dict(url=url, issue="indisponible", reason=str(error)[:150])
    except (ValueError, KeyError, IndexError, AttributeError, TypeError) as error:
        return dict(url=url, issue="revue", reason=str(error)[:150])


def dependencies(guide):
    keys = list(map(str, guide["references"]))
    if "20" in keys:
        keys += ["60", "62"]
    if guide["slug"] == "replication":
        keys += ["40", "41", "61"]
    return keys


def qualify(guide, output, observations):
    slug = guide["slug"]
    validate(slug)
    if CONTRACT["versions"].get(slug) != digest(json.dumps(guide, ensure_ascii=False, sort_keys=True)):
        raise ValueError("Nouvelle rédaction à approuver")
    if not output:
        raise ValueError("Rendu ou données de la Banque non qualifiés")
    expected = guide["text"]
    urls = [SOURCES[str(k)]["url"] for k in guide["references"]]
    if slug == "replication":
        pdf, page = [observations[k] for k in ("40", "41")]
        if pdf["terPct"] != page["terPct"]:
            raise ValueError("Frais contradictoires entre la fiche et la page")
        urls.extend([pdf["url"], page["url"]])
        fee = f"{pdf['terPct']:.2f}".replace(".", ",")
        card = (
            f"• {pdf['name']} EUR (Acc)\n\n🆔 {pdf['isin']}\n💸 Frais annuels : {fee} %"
            "\n📈 Capitalisant\n✅ PEA | ✅ CTO"
        )
        expected = expected.replace("{WPEA}", card)
    if output["urls"] != urls or output["text"] != expected or output["hash"] != digest(expected):
        raise ValueError("Divergence avec la copie ou le registre de la Banque")
    return output["hash"]


def evaluate(guide, observations, output, previous, today):
    keys = dependencies(guide)
    current = {key: observations[key] for key in keys}
    blocked = [key for key, row in current.items() if row.get("issue") == "revue"]
    unavailable = [key for key, row in current.items() if row.get("issue") == "indisponible"]
    state = {
        k: previous[k]
        for k in ("hash", "checkedAt", "expires", "blocked", "reason", "recovered", "terPct")
        if k in previous
    }
    state.update(sources=keys, title=guide["title"])
    try:
        if blocked:
            raise ValueError("Document à interpréter · " + ", ".join(blocked))
        if unavailable:
            if guide["slug"] == "replication" and previous.get("hash"):
                for key in ("40", "41"):
                    if key not in unavailable and current[key]["terPct"] != previous.get("terPct"):
                        raise ValueError("Nouveaux frais à confirmer sur les deux documents")
            # Aucun incident réseau ne réhabilite une contradiction antérieure.
            state.update(unavailable=unavailable)
            return state
        fingerprint = qualify(guide, output, current)
        if any(row["checkedAt"] != str(today) for row in current.values()):
            raise ValueError("Preuve du jour absente")
    except ValueError as error:
        state.update(blocked=True, reason=str(error))
        return state
    if previous.get("blocked") or previous.get("unavailable"):
        state["recovered"] = str(today)
    for k in ("blocked", "reason"):
        state.pop(k, None)
    reference = today
    if guide["slug"] == "replication":
        state["terPct"] = current["40"]["terPct"]
        reference = min(
            today,
            *(dt.date.fromisoformat(current[key]["asOf"]) for key in ("40", "41")),
            *(dt.date.fromisoformat(d) for d in output["controls"]),
        )
    state.update(hash=fingerprint, checkedAt=str(today), expires=str(reference + dt.timedelta(days=30)))
    return state


def refresh(today, previous, fetch=download):
    if previous.get("run", "") > str(today):
        raise ValueError("Rapport plus récent déjà disponible")
    items = {g["slug"]: g for g in json.loads((BANK / "etf-guides.json").read_text())}
    plan = json.loads((BANK / "thursdays.json").read_text())
    if set(plan) != set(items) or len(plan) != len(items):
        raise ValueError("Rotation incomplète ou doublon")
    outputs = json.loads(subprocess.check_output(["node", "scripts/guide-render.mjs", str(today)], cwd=ROOT))
    prior = previous.get("guides", {})
    sequence = sorted(plan, key=lambda k: prior.get(k, {}).get("expires", ""))
    needed = list(dict.fromkeys(key for slug in sequence for key in dependencies(items[slug])))
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        observed = dict(zip(needed, pool.map(lambda key: inspect(key, today, fetch), needed)))
    guides = {
        slug: evaluate(items[slug], observed, outputs.get(slug), prior.get(slug, {}), today) for slug in plan
    }
    proofs = previous.get("proofs", {}).copy()
    issues = {}
    for key, row in observed.items():
        if "issue" in row:
            issues[key] = row
        else:
            # Une page dynamique peut changer de jeton entre deux reprises le même jour.
            if dict(proofs.get(key, {}), sha256=row["sha256"]) != row:
                proofs[key] = row
    return dict(run=str(today), guides=guides, proofs=proofs, issues=issues)


if __name__ == "__main__":
    day = dt.datetime.now(ZoneInfo("Europe/Paris")).date()
    previous = json.loads(REPORT.read_text()) if REPORT.exists() else {}
    result = refresh(day, previous)
    if result != previous:
        write_json_atomic(REPORT, result)
    blocked = [
        key
        for key, row in result["guides"].items()
        if row.get("blocked") or row.get("expires", "") < str(day)
    ]
    print("Contrôles", len(result["proofs"]), "Incidents", result["issues"], "Décisions", blocked)
    if blocked or result["issues"]:
        sys.exit(1)

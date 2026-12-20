"""Synchronisation isolée par source, distincte du calendrier éditorial."""

import argparse, json, os, tempfile, sys
from datetime import date
from pathlib import Path
import france_collect as fc

policy = json.loads((fc.ROOT.parents[1] / "data/freshness-policy.json").read_text())[
    "franceCartes"
]


def due(today):
    return [k for k, months in policy["months"].items() if today.month in months]


def deadline(source, today):
    return max(
        date(y, m, policy["day"])
        for y in [today.year - 1, today.year]
        for m in policy["months"][source]
        if date(y, m, policy["day"]) <= today
    )


def atomic(path, data):
    content = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    if path.exists() and path.read_text() == content:
        return
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        f.write(content)
    os.replace(f.name, path)


def verify_bundle(folder):
    """Refuser une synchronisation interrompue, même si les fichiers existent."""
    import france_extra as extra

    status = json.loads((folder / "status.json").read_text())
    rows = {}
    for key in policy["months"]:
        item = json.loads((folder / (key + ".json")).read_text())
        record = status[key]
        if (
            item["sha256"] != record["sha256"]
            or item["rules"] != fc.RULES
            or not date.fromisoformat(item["published"])
            <= date.fromisoformat(item["fetched"])
            <= date.fromisoformat(record["checked"])
            <= date.today()
        ):
            raise ValueError("État incohérent " + key)
        if key in ("owners", "loyer", "evolution", "decile"):
            obj = {
                k: v
                for k, v in item.items()
                if k not in ("fetched", "fileHash", "sha256", "rules")
            }
            if (
                extra.seal(dict(obj, sha256=item["fileHash"]))["sha256"]
                != item["sha256"]
            ):
                raise ValueError("Empreinte invalide " + key)
        rows[key] = item
    history = rows["evolution"]
    if (
        extra.changes(history["series"], history["year"])["data"] != history["data"]
        or rows["loyer"]["surface"] != 52
        or rows["loyer"]["weight"]["sha256"] != rows["owners"]["fileHash"]
    ):
        raise ValueError("Dépendances incompatibles")


def sync(folder, today, force=False, fetch=fc.latest):
    folder.mkdir(exist_ok=True, parents=True)
    state = folder / "status.json"
    status = json.loads(state.read_text()) if state.exists() else {}
    errors = []
    import france_extra

    france_extra.reset_products()
    prior = {}
    pair = ("loyer", "owners")
    from france_history import METHOD

    for source in policy["months"]:
        file = folder / (source + ".json")
        prev = json.loads((file if file.exists() else fc.ROOT / file.name).read_text())
        # Remplacer uniquement les anciens formats connus par le socle compatible.
        if (source == "loyer" and "surface" not in prev) or (
            source == "evolution" and prev.get("method") != METHOD
        ):
            prev = json.loads((fc.ROOT / file.name).read_text())
            atomic(file, prev)
            status.pop(source, None)
        if source in pair:
            prior[source] = prev
        if not file.exists():
            atomic(file, prev)
        status.setdefault(source, dict(checked=prev["fetched"], sha256=prev["sha256"]))
        record = status[source]
        checked = record.get("checked", prev["fetched"])
        if (
            not force
            and not record.get("error")
            and date.fromisoformat(checked) >= deadline(source, today)
            and (today - date.fromisoformat(checked)).days < policy["retryAgeDays"]
        ):
            continue
        try:
            candidate = fetch(source, prev) if fetch is fc.latest else fetch(source)
            if source in ("decile", "loyer", "evolution", "owners"):
                if (
                    not candidate.get("url")
                    or not candidate.get("fileHash")
                    or (
                        source == "loyer"
                        and (
                            not candidate["weight"]["url"]
                            or candidate["weight"]["year"] < candidate["year"] - 4
                        )
                    )
                ):
                    raise ValueError("Attribution")
                if (
                    source == "evolution"
                    and sum(
                        bool(r["before"] and r["after"])
                        for r in candidate["data"].values()
                    )
                    < policy["minimumDepartments"]
                ):
                    raise ValueError("Couverture")
            if source == "loyer" and (
                candidate["weight"]["year"] < prev["weight"]["year"]
                or candidate["weight"]["published"] < prev["weight"]["published"]
            ):
                raise ValueError("Régression du recensement")
            if (
                not candidate.get("url")
                or not candidate.get("sha256")
                or date.fromisoformat(candidate["published"]) > today
            ):
                raise ValueError("Attribution absente")
            if source == "chomage":
                # Laisser une marge après la fin du trimestre avant d'exiger la nouvelle édition.
                end = date(candidate["year"] + (candidate["quarter"] == 4),
                           candidate["quarter"] * 3 % 12 + 1, 1)
                # Si le 18 précède la publication, réessayer la semaine suivante.
                if (today - end).days > 160:
                    raise ValueError("Trimestre suivant attendu")
            change = fc.check(prev, candidate)
            if (
                candidate["rules"] != fc.RULES
                or candidate["fetched"] != today.isoformat()
                or candidate["published"] > today.isoformat()
            ):
                raise ValueError("Métadonnées incompatibles")
            if candidate["year"] < today.year - policy["lag"][source] - (
                today.month < policy["release"][source]
            ):
                raise ValueError("Publication attendue indisponible")
            if (
                not file.exists()
                or change != "Identique"
                or prev.get("rules") != fc.RULES
            ):
                atomic(file, candidate)
                prev = candidate
            status[source] = dict(checked=today.isoformat(), sha256=prev["sha256"])
            print(source, change, prev["year"], prev["sha256"])
        except Exception as exc:
            errors.append(source)
            status[source] = dict(
                checked=checked,
                sha256=prev["sha256"],
                error=type(exc).__name__,
                attempt=today.isoformat(),
            )
            print(
                source,
                "conservé",
                checked,
                type(exc).__name__,
                str(exc)[:180],
                file=sys.stderr,
            )
    # Aucun commit de synchronisation avant réconciliation du ZIP RP commun.
    rent, owners = [json.loads((folder / (k + ".json")).read_text()) for k in pair]
    if rent["weight"]["sha256"] != owners["fileHash"]:
        for k in pair:
            old = prior[k]
            if prior["loyer"]["weight"]["sha256"] != prior["owners"]["fileHash"]:
                old = json.loads((fc.ROOT / (k + ".json")).read_text())
            atomic(folder / (k + ".json"), old)
            status[k] = dict(
                checked=old["fetched"],
                sha256=old["sha256"],
                error="Révisions RP incompatibles",
                attempt=today.isoformat(),
            )
            if k not in errors:
                errors.append(k)
    france_extra.reset_products()
    atomic(state, status)
    return errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--folder", type=Path, default=Path("france-cache"))
    args = parser.parse_args()
    failures = sync(args.folder, date.today(), args.all)
    if failures:
        sys.exit("À reprendre au prochain passage : " + ", ".join(failures))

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


def sync(folder, today, force=False, fetch=fc.latest):
    folder.mkdir(exist_ok=True, parents=True)
    state = folder / "status.json"
    status = json.loads(state.read_text()) if state.exists() else {}
    errors = []
    import france_extra

    france_extra.catalog.cache_clear()
    for source in policy["months"]:
        file = folder / (source + ".json")
        prev = json.loads((file if file.exists() else fc.ROOT / file.name).read_text())
        # Remplacer uniquement les anciens formats connus par le socle compatible.
        if (source == "loyer" and "surface" not in prev) or (
            source == "evolution" and "method" not in prev
        ):
            prev = json.loads((fc.ROOT / file.name).read_text())
            atomic(file, prev)
            status.pop(source, None)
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
            if source in ("decile", "loyer", "evolution"):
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

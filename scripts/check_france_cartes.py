"""Contrôle sans écriture. Un changement exige la revue des agrégats candidats."""

import json
import sys
from datetime import date
from pathlib import Path
import france_collect as fc


def due(today):
    rules = json.loads((fc.ROOT.parents[1] / "data/freshness-policy.json").read_text())[
        "franceCartes"
    ]
    return [k for k, months in rules["months"].items() if today.month in months]


def inspect(source, today):
    old = json.loads((fc.ROOT / (source + ".json")).read_text())
    year = old["year"]
    if source == "dvf":
        # Le nouveau fichier annuel complet arrive au printemps.
        target = today.year - (1 if today.month >= 5 else 2)
        new = fc.collect(max(year, target))
    elif source == "ircom":
        target = today.year - (2 if today.month >= 6 else 3)
        url = old["url"]
        if target > year:
            meta = json.loads(
                fc.download(
                    "https://www.data.gouv.fr/api/1/datasets/limpot-sur-le-revenu-par-collectivite-territoriale-ircom/"
                )
            )
            url = next(
                r["url"]
                for r in meta["resources"]
                if str(target) in r["title"] and r["url"].endswith(".zip")
            )
        new = fc.tax(max(year, target), url)
    elif source == "filosofi":
        new = fc.comparator(max(year, today.year - (3 if today.month >= 9 else 4)))
    else:
        new = fc.population(year, old["url"].split("/")[-2])
        if today.year - 3 > year:
            raise ValueError(
                "Revoir le nouveau produit Insee de décembre et son identifiant"
            )
    state = fc.check(old, new)
    print(source, new["year"], state)
    if state != "Identique":
        raise ValueError("Revue requise avant promotion du cache")


if __name__ == "__main__":
    today = date.today()
    errors = []
    for source in due(today):
        try:
            inspect(source, today)
        except Exception as exc:
            print(f"{source} • {type(exc).__name__} {exc}", file=sys.stderr)
            errors.append(source)
    if errors:
        sys.exit("Conserver la dernière collecte validée pour " + ", ".join(errors))

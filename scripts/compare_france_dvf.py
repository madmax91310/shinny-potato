"""Comparer les deux périmètres sur la même livraison agrégée, sans arrondir les rangs."""
import csv
import json
import math
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
codes = sorted(json.loads((root / "src/pages/france-cartes/geo.json").read_text()))
with (root / "docs/france-cartes-dvf.csv").open() as f:
    data = {(r["code"], r["type"], r["champ"]): r for r in csv.DictReader(f)}

writer = csv.writer(sys.stdout, lineterminator="\n")
writer.writerow("code sujet methode statut mutations_tous_types exclues_ou_autres_types n Q1 mediane Q3 brut affiche rang rang_commun rang_inverse rang_inverse_commun meme_affichage_rang_distinct delta_n_B_A delta_mediane_B_A delta_affiche_B_A delta_rang_B_A delta_commun_B_A".split())


def ranks(values, direction):
    return {d: 1 + sum(direction * (v - x) < 0 for v in values.values()) for d, x in values.items()}


for subject in ["Appartement", "Maison", "60m2_kEUR"]:
    price = subject == "60m2_kEUR"
    kind = "Appartement" if price else subject
    rows, values, order, common_order, reverse, common_reverse = {}, {}, {}, {}, {}, {}
    for key, field in [("A", "simple"), ("B", "annexes")]:
        rows[key] = {d: data.get((d, kind, field), {}) for d in codes}
        values[key] = {}
        for d, r in rows[key].items():
            if int(r.get("n", 0)) >= 50:
                median = float(r["mediane"])
                values[key][d] = median * 60 / 1000 if price else 200000 / median
    common = values["A"].keys() & values["B"].keys()
    for key, v in values.items():
        subset = {d: v[d] for d in common}
        direction = 1 if price else -1
        order[key], reverse[key] = ranks(v, direction), ranks(v, -direction)
        common_order[key], common_reverse[key] = ranks(subset, direction), ranks(subset, -direction)
        print(subject, key, len(v), file=sys.stderr)
        for label, mapping in zip(["tête", "fin", "tête commune", "fin commune"],
                                  [order, reverse, common_order, common_reverse]):
            print(label, *(d for d in sorted(mapping[key], key=mapping[key].get) if mapping[key][d] <= 5), file=sys.stderr)
    rounded = {k: {d: math.floor(n + 0.5) for d, n in v.items()} for k, v in values.items()}
    for d in codes:
        a, b = rows["A"][d], rows["B"][d]
        assert int(b.get("n", 0)) >= int(a.get("n", 0))
        delta = [int(b["n"]) - int(a["n"]) if a else "",
                 float(b["mediane"]) - float(a["mediane"]) if a.get("mediane") and b.get("mediane") else ""]
        delta.extend(m["B"][d] - m["A"][d] if d in common else "" for m in (rounded, order, common_order))
        for k in rows:
            r = rows[k][d]
            n = int(r.get("n", 0))
            status = ("hors source" if d in ("57", "67", "68", "976") else "absent" if not n
                      else "insuffisant" if n < 50 else "publiable")
            ties = " ".join(c for c, v in rounded[k].items() if v == rounded[k].get(d) and order[k][c] != order[k][d])
            writer.writerow([d, subject, k, status, r.get("mutations"), int(r["mutations"]) - n if r else "",
                             r.get("n"), r.get("Q1"), r.get("mediane"), r.get("Q3"),
                             *(m[k].get(d) for m in (values, rounded, order, common_order, reverse, common_reverse)), ties, *delta])

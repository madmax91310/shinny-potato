"""Contrôle sans le CSV géolocalisé. Séries contiguës de même date, nature et valeur."""

import csv, sys, zipfile, statistics, itertools, math
from collections import defaultdict


def verify(raw, audit):
    values = defaultdict(list)
    with zipfile.ZipFile(raw) as z, z.open(z.namelist()[0]) as source:
        next(source)
        rows = (line.decode().rstrip().split("|") for line in source)
        for key, group in itertools.groupby(rows, lambda r: r[8:11]):
            rows_in_sale = list(group)
            if len(rows_in_sale) != 1 or key[1] != "Vente":
                continue
            r = rows_in_sale[0]
            if r[34] not in ("0", "1") or r[36] not in ("Appartement", "Maison"):
                continue
            amount = float(r[10].replace(",", ".") or 0)
            area = float(r[38] or 0)
            if amount > 0 and area > 0 and math.isfinite(amount / area):
                values[r[18], r[36]].append(amount / area)
    with open(audit) as f:
        writer = csv.writer(sys.stdout, lineterminator="\n")
        writer.writerow(
            [
                "code",
                "type",
                "n_brut",
                "mediane_brut",
                "m2_200k",
                "delta_n",
                "delta_mediane",
            ]
        )
        for r in csv.DictReader(f):
            if r["champ"] != "simple":
                continue
            v = values[r["code"], r["type"]]
            m = statistics.median(v) if v else None
            writer.writerow(
                [
                    r["code"],
                    r["type"],
                    len(v),
                    m,
                    math.floor(200000 / m + 0.5) if len(v) >= 50 else "ND",
                    len(v) - int(r["n"]),
                    m - float(r["mediane"]) if m and r["mediane"] else "",
                ]
            )


if __name__ == "__main__":
    verify(*sys.argv[1:])

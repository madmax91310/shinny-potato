"""Contrôle séparé sur fichier fiscal brut. Seul l'identifiant vient du CSV normalisé."""

import csv, gzip, statistics, sys, zipfile, itertools, math
from collections import Counter, defaultdict


def mutations(raw, normalized):
    with zipfile.ZipFile(raw) as z, z.open(z.namelist()[0]) as source, gzip.open(
        normalized, "rt"
    ) as geo:
        next(source)
        reader = csv.reader(geo)
        next(reader)
        for line, g in zip(source, reader, strict=True):
            r = line.decode().rstrip("\r\n").split("|")
            r[10] = r[10].replace(",", ".")
            if not (
                len(r) == 43
                and r[18] == g[12]
                and float(r[10] or 0) == float(g[4] or 0)
                and r[36] == g[30]
                and r[38] == g[31]
                and r[34] == g[28]
                and r[9] == g[3]
                and "-".join(reversed(r[8].split("/"))) == g[1]
            ):
                raise ValueError("Désalignement DGFiP / identifiants")
            yield g[0], tuple(r)


def audit(raw, normalized):
    seen = set()
    counts = defaultdict(Counter)
    prices = defaultdict(list)
    for key, items in itertools.groupby(
        mutations(raw, normalized), lambda pair: pair[0]
    ):
        if not key or key in seen:
            raise ValueError("Identifiants discontinus")
        seen.add(key)
        rows = [r for _, r in items]
        dep = rows[0][18]
        c = counts[dep]
        c["lignes"] += len(rows)
        c["mutations"] += 1
        if len(set(rows)) < len(rows):
            c["doublons"] += 1
            continue
        if len(rows) == 1:
            c["uniques"] += 1
        if any(r[9] != "Vente" for r in rows):
            continue
        if len(rows) == 1:
            c["ventes"] += 1
        homes = [r for r in rows if r[36] in ("Appartement", "Maison")]
        if len(homes) != 1 or any(
            r[36] not in ("Appartement", "Maison", "Dépendance") for r in rows
        ):
            continue
        h = homes[0]
        if len(rows) == 1:
            c["logements"] += 1
        if any(r[34] not in ("0", "1") for r in rows):
            continue
        if len(rows) == 1:
            c["lots_valides"] += 1
        value, area = float(h[10] or 0), float(h[38] or 0)
        if not all(math.isfinite(x) and x > 0 for x in (value, area)):
            continue
        if len(rows) == 1:
            c["valides"] += 1
            prices[dep, h[36], "simple"].append(value / area)
        elif any(
            r[7:11] != h[7:11]
            or r[18:23] != h[18:23]
            or (r[36] == "Dépendance" and r[38] not in ("", "0"))
            for r in rows
        ):
            continue
        prices[dep, h[36], "annexes"].append(value / area)
    fields = [
        "lignes",
        "mutations",
        "doublons",
        "uniques",
        "ventes",
        "logements",
        "lots_valides",
        "valides",
    ]
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(
        [
            "code",
            "type",
            "champ",
            *fields,
            "n",
            "Q1",
            "mediane",
            "Q3",
            "rang_surface",
            "m2_200k",
            "prix_60",
        ]
    )
    for kind in ("Appartement", "Maison"):
        for scope in ("simple", "annexes"):
            valid = {
                d: statistics.median(p)
                for (d, t, s), p in prices.items()
                if s == scope and t == kind and len(p) >= 50
            }
            for d in sorted(counts):
                values = prices[d, kind, scope]
                qs = (
                    statistics.quantiles(values, n=4, method="inclusive")
                    if len(values) > 1
                    else [""] * 3
                )
                indicators = ["ND"] * 3
                if d in valid:
                    m = valid[d]
                    indicators = [
                        1 + sum(v < m for v in valid.values()),
                        math.floor(200000 / m + 0.5),
                        60 * m,
                    ]
                writer.writerow(
                    [
                        d,
                        kind,
                        scope,
                        *[counts[d][k] for k in fields],
                        len(values),
                        *qs,
                        *indicators,
                    ]
                )


if __name__ == "__main__":
    audit(*sys.argv[1:])

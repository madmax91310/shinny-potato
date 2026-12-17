"""DVF : groupes contigus date/prix comme etalab/dvf. Un prix par ensemble."""

import io, zipfile, statistics, itertools, math
from collections import Counter

METHOD = "appartement-annexes-v2"
KEYS = [
    "Date mutation",
    "Valeur fonciere",
    "Code departement",
    "Nature mutation",
    "Nombre de lots",
    "Type local",
    "Surface reelle bati",
    "No disposition",
    "Code commune",
    "Prefixe de section",
    "Section",
    "No plan",
    "Surface terrain",
    "No Volume",
]


def classify(rows, counts):
    counts["groupes"] += 1
    counts["lignes"] += len(rows)
    apps = [r for r in rows if r[5] == b"Appartement"]
    if not apps:
        return "sansAppartement"
    if any(r[3] != b"Vente" for r in rows):
        if any(b"ach" in r[3] for r in rows):
            counts["dontVEFA"] += 1
        return "horsVente"
    counts["ventesAppartement"] += 1
    a = apps[0]
    value = a[1]
    area = float(a[6] or 0)
    multi = len(rows) > 1
    many = len(apps) > 1
    disp = any(r[7] != a[7] for r in rows)
    parcel = any(r[2] != a[2] or r[8:12] != a[8:12] for r in rows)
    duplicate = len(set(rows)) < len(rows)
    annex = any(r[5] == "Dépendance".encode() for r in rows)
    lots = a[4] not in (b"0", b"1")
    valid = area > 0 and value > 0 and math.isfinite(value / area)
    for k, v in zip(
        (
            "multi",
            "bloc",
            "dispositions",
            "parcelles",
            "doublon",
            "annexe",
            "lots",
            "invalide",
        ),
        (multi, many, disp, parcel, duplicate, annex, lots, not valid),
    ):
        if v:
            counts["signal_" + k] += 1
    if not multi and not lots and valid:
        counts["ancienne"] += 1
    if not a[7] or not a[8] or not a[10] or not a[11]:
        return "cleIncomplete"
    if disp:
        return "dispositions"
    if parcel:
        return "parcelles"
    # La liste des lots peut être reproduite sur plusieurs dépendances
    # indiscernables. Leur nombre ne change ni le prix ni la surface.
    if duplicate and many and len(set(apps)) < len(apps):
        return "appartementRepete"
    if many:
        return "bloc"
    if any(r is not a and r[5] != "Dépendance".encode() for r in rows):
        return "autreLocal"
    if any(r[12] not in (b"", b"0") or r[13] for r in rows):
        return "terrainVolume"
    if not valid:
        return "prixSurface"
    if not 200 <= value / area <= 25000:
        counts["atypiquesConserves"] += 1
    if duplicate:
        counts["dontDependancesRepetees"] += 1
    counts["retenues"] += 1
    return value / area


def historic(blob, year, codes, audit=None):
    prices = {c: [] for c in codes}
    months = {c: set() for c in codes}
    counts = {c: Counter() for c in codes}
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        [file] = archive.namelist()
        with archive.open(file) as raw:
            header = raw.readline().strip().decode("ascii").split("|")
            if len(set(header)) != len(header):
                raise ValueError("entête DVF")
            hidden = [
                header.index(k)
                for k in (
                    "Identifiant de document",
                    "Reference document",
                    "Identifiant local",
                )
            ]
            indices = [header.index(k) for k in KEYS]

            def records():
                for line in raw:
                    fields = line.rstrip(b"\r\n").split(b"|")
                    if len(fields) != len(header):
                        raise ValueError("Schéma DVF brut")
                    if any(fields[i] for i in hidden):
                        raise ValueError(
                            "Identifiants DVF disponibles, revoir le regroupement"
                        )
                    row = [fields[i] for i in indices]
                    code = row[2].decode("ascii")
                    if code == "97":
                        code += row[8][:1].decode()
                    if int(row[0][-4:]) != year:
                        raise ValueError("Année DVF")
                    months[code].add(row[0][3:5])
                    row[1] = float(row[1].replace(b",", b".") or 0)
                    # Full original line distinguishes separate lots with identical attributes.
                    yield (*row, line)

            # Enveloppe de collision nationale par fichier, jamais une preuve
            # d'identité. classify écarte les dispositions, parcelles et
            # logements multiples AVANT de comptabiliser un prix unique.
            for _, group in itertools.groupby(records(), lambda r: r[:2]):
                rows = list(group)
                c = rows[0][2].decode()
                if c == "97":
                    c += rows[0][8][:1].decode()
                result = classify(rows, counts[c])
                if isinstance(result, str):
                    counts[c][result] += 1
                else:
                    prices[c].append(result)
    if any(len(x) != 12 for x in months.values()):
        raise ValueError("Année incomplète")
    if audit is not None:
        audit.update(counts)
    return {
        c: dict(n=len(p), median=statistics.median(p) if len(p) >= 50 else None)
        for c, p in prices.items()
    }

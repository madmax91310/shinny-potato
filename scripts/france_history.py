"""Reproduction du regroupement contigu date/valeur d'etalab/dvf (improve-csv.js)."""

import io, zipfile, statistics, itertools


def historic(blob, year, codes):
    prices = {c: [] for c in codes}
    months = {c: set() for c in codes}
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        [file] = archive.namelist()
        with archive.open(file) as raw:
            header = raw.readline().strip().decode("ascii").split("|")
            keys = [
                "Date mutation",
                "Valeur fonciere",
                "Code departement",
                "Nature mutation",
                "Nombre de lots",
                "Type local",
                "Surface reelle bati",
            ]
            if len(set(header)) != len(header):
                raise ValueError("entête DVF")
            indices = [header.index(k) for k in keys]

            def records():
                for line in raw:
                    fields = line.rstrip(b"\r\n").split(b"|")
                    if len(fields) != len(header):
                        raise ValueError("Schéma DVF brut")
                    day, value, dep, nature, lots, kind, area = (
                        fields[i] for i in indices
                    )
                    code = dep.decode("ascii")
                    if code == "97":
                        code += fields[header.index("Code commune")][:1].decode()
                    if int(day[-4:]) != year:
                        raise ValueError("Année DVF")
                    months[code].add(day[3:5])
                    yield day, float(
                        value.replace(b",", b".") or 0
                    ), code, nature, lots, kind, area

            for _, group in itertools.groupby(records(), lambda r: r[:2]):
                day, value, code, nature, lots, kind, area = next(group)
                if (
                    next(group, None) is None
                    and nature == b"Vente"
                    and lots in {b"0", b"1"}
                    and kind == b"Appartement"
                    and value > 0
                    and float(area or 0) > 0
                ):
                    prices[code].append(value / float(area))
    if any(len(x) != 12 for x in months.values()):
        raise ValueError("Année incomplète")
    return {
        c: dict(n=len(p), median=statistics.median(p) if len(p) >= 40 else None)
        for c, p in prices.items()
    }

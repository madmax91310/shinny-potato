"""Agrégation DVF locale, sans écriture de mutations sur disque."""

import re, itertools, csv, gzip, hashlib, io, json, math, statistics, sys, zipfile
from collections import Counter
from datetime import date
from pathlib import Path
from issuer_documents import download

TYPES = ("Appartement", "Maison")
CODES = [f"{n:02}" for n in range(1, 96) if n not in (20, 57, 67, 68)] + [
    "2A",
    "2B",
    "971",
    "972",
    "973",
    "974",
]
SCHEMA = "a4af787e83ce0a7dcc2d2f394e87cfb2ce395619ee0e0b53c23bff0cf3701750"


def aggregate(blob, code, year):
    stream = io.BytesIO(gzip.decompress(blob))
    if hashlib.sha256(stream.readline()).hexdigest() != SCHEMA:
        raise ValueError("Schéma DVF inconnu")
    unique, months = {}, set()
    for row in csv.reader(io.TextIOWrapper(stream, encoding="utf8")):
        if (
            len(row) != 40
            or row[12] != code
            or date.fromisoformat(row[1]).year != year
            or not row[0]
        ):
            raise ValueError(f"Périmètre invalide {code}")
        months.add(row[1][:7])
        unique[row[0]] = (
            None if row[0] in unique else (row[3], row[4], row[28], row[30], row[31])
        )
    if len(months) != 12:
        raise ValueError("Année incomplète")
    excluded = Counter()
    prices = {k: [] for k in TYPES}
    for sale in unique.values():
        if sale is None:
            excluded["multiligne"] += 1
            continue
        nature, value, lots, kind, area = sale
        if nature != "Vente" or kind not in TYPES:
            excluded["horsChamp"] += 1
        elif lots not in ("0", "1"):
            excluded["lots"] += 1
        elif not all(
            math.isfinite(float(x or 0)) and float(x or 0) > 0 for x in (value, area)
        ):
            excluded["invalide"] += 1
        else:
            prices[kind].append(float(value) / float(area))
    return dict(
        excluded=excluded,
        **{
            k: dict(n=len(p), median=statistics.median(p) if len(p) >= 50 else None)
            for k, p in prices.items()
        },
    )


ROOT = Path(__file__).resolve().parents[1] / "src/pages/france-cartes"
RULES = "france-cartes-v2"


def resource(slug, pattern):
    meta = json.loads(download("https://www.data.gouv.fr/api/1/datasets/" + slug + "/"))
    matches = [
        (int(m[1]), r) for r in meta["resources"] if (m := re.search(pattern, r["url"]))
    ]
    if not matches:
        raise ValueError("Catalogue sans année complète")
    return max(matches, key=lambda item: item[0])


def national(blob, year):
    stream = gzip.GzipFile(fileobj=io.BytesIO(blob))
    if hashlib.sha256(stream.readline()).hexdigest() != SCHEMA:
        raise ValueError("Schéma DVF inconnu")
    prices = {c: {k: [] for k in TYPES} for c in CODES}
    months = {c: set() for c in CODES}
    exclusions = {c: Counter() for c in CODES}
    seen = set()
    reader = csv.reader(io.TextIOWrapper(stream, encoding="utf8"))
    for key, group in itertools.groupby(reader, key=lambda r: r[0]):
        if not key or key in seen:
            raise ValueError("Mutation disjointe")
        seen.add(key)
        rows = list(group)
        for r in rows:
            if (
                len(r) != 40
                or r[12] not in months
                or date.fromisoformat(r[1]).year != year
            ):
                raise ValueError("Périmètre DVF")
            months[r[12]].add(r[1][5:7])
        code = rows[0][12]
        excluded = exclusions[code]
        if len(rows) > 1:
            excluded["multiligne"] += 1
        elif r[3] != "Vente" or r[30] not in TYPES:
            excluded["horsChamp"] += 1
        elif r[28] not in ("0", "1"):
            excluded["lots"] += 1
        elif not all(
            math.isfinite(float(x or 0)) and float(x or 0) > 0 for x in (r[4], r[31])
        ):
            excluded["invalide"] += 1
        else:
            prices[code][r[30]].append(float(r[4]) / float(r[31]))
    if any(len(s) != 12 for s in months.values()):
        raise ValueError("Année incomplète")
    return {
        c: dict(
            excluded=exclusions[c],
            **{
                k: dict(n=len(p), median=statistics.median(p) if len(p) >= 50 else None)
                for k, p in kinds.items()
            },
        )
        for c, kinds in prices.items()
    }


def validate_dvf_archive(resource, final_url, blob):
    # Compare compressed bytes against the independent catalogue before
    # decoding. Never learn a replacement checksum from a failed response.
    proof = resource["checksum"]
    algorithm = proof["type"]
    if final_url != resource["url"] or algorithm not in ("sha1", "sha256"):
        raise ValueError("Provenance DVF non reconnue")
    actual = hashlib.new(algorithm, blob).hexdigest()
    if (len(blob) != resource["filesize"] or not blob.startswith(b"\x1f\x8b\x08")
            or actual != proof["value"]):
        raise ValueError(
            f"Empreinte producteur DVF {final_url} {len(blob)}/{resource['filesize']} octets "
            f"{algorithm} reçu {actual} attendu {proof['value']} signature {blob[:4].hex()}"
        )


def collect(year=None):
    observed, r = resource(
        "demandes-de-valeurs-foncieres-geolocalisees", r"/full-(\d{4})\.csv\.gz$"
    )
    if year and year != observed:
        raise ValueError("Millésime inattendu")
    url = r["url"]
    if not url.startswith(
        "https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres-geolocalisees/"
    ):
        raise ValueError("URL DVF")
    blob, final = download(url, timeout=90, max_bytes=200_000_000, max_attempts=2,
                           return_source=True, url_validator=lambda target: target == url)
    validate_dvf_archive(r, final, blob)
    return dict(
        year=observed,
        fetched=date.today().isoformat(),
        published=r["last_modified"][:10],
        url=url,
        sha256=hashlib.sha256(blob).hexdigest(),
        data=national(blob, observed),
    )


def population():
    year, r = resource(
        "populations-de-reference",
        r"^https://api.insee.fr/melodi/file/DS_POPULATIONS_REFERENCE/DS_POPULATIONS_REFERENCE_(\d{4})_CSV_FR$",
    )
    blob = download(r["url"], timeout=60)
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        rows = csv.reader(
            io.TextIOWrapper(
                archive.open(f"DS_POPULATIONS_REFERENCE_{year}_data.csv"),
                encoding="utf-8-sig",
            ),
            delimiter=";",
        )
        if (
            next(rows)
            != "GEO GEO_OBJECT FREQ POPREF_MEASURE TIME_PERIOD OBS_VALUE".split()
        ):
            raise ValueError("Schéma PMUN")
        levels = {"DEP": {}, "COM": {}}
        for c, level, freq, measure, t, n in rows:
            if level not in levels or measure != "PMUN":
                continue
            if freq != "A" or t != str(year) or int(n) < 0 or c in levels[level]:
                raise ValueError("PMUN incohérente")
            levels[level][c] = int(n)
    data = {c: dict(total=n, small=0) for c, n in levels["DEP"].items()}
    sums = Counter()
    for c, n in levels["COM"].items():
        dep = c[:3] if c.startswith("97") else c[:2]
        sums[dep] += n
        if n < 2000:
            data[dep]["small"] += n
    if dict(sums) != levels["DEP"] or set(data) != set(CODES) | {"57", "67", "68"}:
        raise ValueError("Périmètre PMUN")
    return dict(
        year=year,
        fetched=date.today().isoformat(),
        published=r["last_modified"][:10],
        url=r["url"],
        sha256=hashlib.sha256(blob).hexdigest(),
        data=data,
    )


def comparator(year=None):
    url = "https://www.insee.fr/fr/statistiques/fichier/2521169/comparateur_csv.zip"
    blob = download(url, timeout=90, max_bytes=40000000)
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        published = date(*archive.getinfo("comparateur.csv").date_time[:3]).isoformat()
        levels = {}
        rows = csv.reader(
            io.TextIOWrapper(archive.open("comparateur.csv"), encoding="utf-8-sig"),
            delimiter=";",
        )
        if next(
            rows
        ) != "GEO_REF;GEO_OBJECT;GEO;TIME_PERIOD;DS;TAB_MEASURE;OBS_VALUE;OBS_STATUS;UNIT_MEASURE;UNIT_MULT;CONF_STATUS".split(
            ";"
        ):
            raise ValueError("Schéma comparateur")
        for ref, level, code, period, series, key, value, status, unit, mult, _ in rows:
            if (
                level != "DEP"
                or series != "DS_FILOSOFI_CC"
                or key not in ("MED_SL", "PR_MD60")
            ):
                continue
            row = levels.setdefault(int(period), {}).setdefault(code, {})
            if (
                key in row
                or status != "A"
                or mult != "0"
                or unit != ("PT" if key == "PR_MD60" else "EUR_YR")
            ):
                raise ValueError(code)
            row[key] = float(value)
    year = year or max(levels)
    data = levels[year]
    if set(data) != (set(CODES) - {"971", "972", "973"}) | {"57", "67", "68"} or any(
        not (0 < r["PR_MD60"] < 100 and 10000 < r["MED_SL"] < 100000)
        for r in data.values()
    ):
        raise ValueError("Périmètre Filosofi")
    return dict(
        year=year,
        published=published,
        fetched=date.today().isoformat(),
        url=url,
        sha256=hashlib.sha256(blob).hexdigest(),
        data=data,
    )


def tax(year, url):
    import xlrd

    if not url.startswith(
        "https://static.data.gouv.fr/resources/limpot-sur-le-revenu-par-collectivite-territoriale-ircom/"
    ):
        raise ValueError(url)
    blob = download(url, timeout=90, max_bytes=40000000)
    data = {}
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        for code in sorted(set(CODES) | {"57", "67", "68", "976"}):
            key = code.ljust(3, "0")
            path = f"ircom_{year+1}_revenus_{year}/departemental/{key}.xls"
            sheet = xlrd.open_workbook(file_contents=archive.read(path)).sheet_by_index(
                0
            )
            row = sheet.row_values(15)
            if (
                row[1] != key
                or row[4] != "Total"
                or sheet.cell_value(1, 13) != f"IRCOM revenus {year}"
                or "milliers" not in sheet.cell_value(3, 13)
                or sheet.row_values(5)[8:14]
                != [
                    "Nombre de foyers fiscaux imposés",
                    "Revenu fiscal de référence des foyers fiscaux imposés",
                    "Traitements et salaires",
                    "",
                    "Retraites et pensions",
                    "",
                ]
            ):
                raise ValueError("Schéma IRCOM " + code)
            if not (
                0 < row[8] < row[5]
                and 0 < row[10] <= row[5]
                and 0 < row[12] <= row[5]
                and 5 < row[11] / row[10] < 100
                and 5 < row[13] / row[12] < 100
            ):
                raise ValueError(code)
            data[code] = dict(
                homes=row[5],
                taxed=row[8],
                employees=row[10],
                pay=row[11],
                retired=row[12],
                pensions=row[13],
            )
    return dict(
        year=year,
        fetched=date.today().isoformat(),
        url=url,
        sha256=hashlib.sha256(blob).hexdigest(),
        data=data,
    )


def check(old, new):
    if (
        new.get("rules") == RULES
        and old.get("rules") == RULES
        and (
            new["published"] < old["published"]
            or new["year"] != old["year"]
            and new["sha256"] == old["sha256"]
        )
    ):
        raise ValueError("Régression de millésime ou empreinte recyclée")
    if "quarter" in old:
        q = new["quarter"]
        if (q not in (1, 2, 3, 4)
                or (new["year"], q) < (old["year"], old["quarter"])
                or (q != old["quarter"] and new["sha256"] == old["sha256"])
                or new["url"] != f"https://www.insee.fr/fr/statistiques/fichier/2012804/sl_etc_{new['year']}T{q}.xls"):
            raise ValueError("Édition trimestrielle incohérente")
    # Insee went directly from PMUN 2023 to 2025 on 18 December 2026.
    # Only this reviewed archive may bridge the missing release in old caches.
    population_bridge = (
        old["year"] == 2023
        and new["year"] == 2025
        and new.get("url") == "https://api.insee.fr/melodi/file/DS_POPULATIONS_REFERENCE/DS_POPULATIONS_REFERENCE_2025_CSV_FR"
        and new.get("sha256") == "432150e3124615268821e627de6a51ec9ae3dd6bf51e1da72c22350cc09accf5"
        and all(set(row) == {"small", "total"} for row in old["data"].values())
    )
    if set(new["data"]) != set(old["data"]) or (
        new["year"] not in (old["year"], old["year"] + 1) and not population_bridge
    ):
        raise ValueError("Périmètre modifié")
    for code, ref in old["data"].items():
        row = new["data"][code]
        if "rate" in ref:
            if set(row) != {"rate"} or not 0 <= row["rate"] <= 100:
                raise ValueError("Taux invalide " + code)
            continue
        if "_T" in ref:
            from france_owners import valid_status

            if (
                not valid_status(row)
                or abs(row["_T"] / ref["_T"] - 1) > 0.1
                or abs(row["100"] / ref["100"] - 1) > 0.15
            ):
                raise ValueError("Statuts RP " + code)
            continue
        if "annual" in ref:
            if (
                not 0 < row["median"] <= row["annual"]
                or abs(row["annual"] / ref["annual"] - 1) > 0.25
            ):
                raise ValueError("D9 " + code)
            continue
        if "pooled" in ref:
            if new.get("surface") != 52 or not 0 <= row["fragile"] <= row["used"]:
                raise ValueError("Référence ANIL")
            if (
                not 0 < 0.9 * row["total"] <= row["used"] <= row["total"] + 0.001
                or abs(row["amount"] / row["used"] / (ref["amount"] / ref["used"]) - 1)
                > 0.3
            ):
                raise ValueError("Loyer " + code)
            continue
        if "before" in ref:
            from france_history import METHOD

            if new.get("method") != METHOD:
                raise ValueError("Méthode DVF")
            for field, n in [("before", "n0"), ("after", "n1")]:
                if (
                    (row[n] >= 50) != (row[field] is not None)
                    or row[n] < 0.7 * ref[n]
                    or row[field]
                    and ref[field]
                    and abs(row[field] / ref[field] - 1) > 0.4
                ):
                    raise ValueError("DVF " + code)
            continue
        if "MED_SL" in ref or "homes" in ref:
            if any(abs(row[k] / ref[k] - 1) > 0.25 for k in ref):
                raise ValueError(code)
            continue
        if "total" in ref:
            if (
                abs(row["total"] / ref["total"] - 1) > 0.1
                or not 0 <= row["small"] <= row["total"]
            ):
                raise ValueError(code)
            continue
        for kind in TYPES:
            before, after = ref[kind], row[kind]
            if (
                (after["n"] >= 50) != (after["median"] is not None)
                or after["n"] < 0.8 * before["n"]
                or before["median"]
                and (
                    not after["median"]
                    or abs(after["median"] / before["median"] - 1) > 0.3
                )
            ):
                raise ValueError(f"Rupture {code} {kind}")
    if new["year"] != old["year"]:
        return "Nouveau millésime"
    return (
        "Révision"
        if any(
            old.get(k) != new.get(k)
            for k in ("sha256", "data", "year", "url", "published", "rules")
        )
        else "Identique"
    )


def latest(source, prev=None):
    if source == "chomage":
        from france_chomage import PAGE, read_release

        return read_release(download(PAGE).decode("utf8"), download, date.today(), RULES)
    if source == "owners":
        from france_extra import product, RP
        from france_owners import owners

        return dict(owners(*product(RP)), rules=RULES)
    if source in ("decile", "loyer", "evolution"):
        import france_extra as extra

        if source == "decile":
            result = extra.decile(*extra.product(extra.FILO))
        elif source == "loyer":
            result = extra.rent_source()
        else:
            result = extra.evolution(
                prev or json.loads((ROOT / "evolution.json").read_text()), CODES
            )
        return dict(extra.seal(result), rules=RULES)

    if source == "dvf":
        result = collect()
        # The independent catalogue proof covers the bytes. A revision
        # of an accepted edition must also advance its publication date.
        if (prev and prev["year"] == result["year"] and prev["sha256"] != result["sha256"]
                and result["published"] <= prev["published"]):
            raise ValueError("Révision DVF sans nouvelle publication datée")
    elif source == "insee":
        result = population()
    elif source == "filosofi":
        result = comparator()
    elif source == "ircom":
        year, r = resource(
            "limpot-sur-le-revenu-par-collectivite-territoriale-ircom",
            r"/ircom-\d{4}-revenus-(\d{4})\.zip$",
        )
        result = tax(year, r["url"])
        result["published"] = r["last_modified"][:10]
    else:
        raise ValueError(source)
    result["rules"] = RULES
    return result


if __name__ == "__main__":
    source = sys.argv[1]
    result = latest(source)
    print(check(json.loads((ROOT / (source + ".json")).read_text()), result))
    with open(source + ".candidate.json", "x") as file:
        json.dump(result, file, ensure_ascii=False, indent=2)

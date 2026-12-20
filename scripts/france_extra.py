"""Sources complémentaires des cartes. Les observations individuelles ne sont jamais publiées."""

from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import csv, hashlib, io, json, re, zipfile
from datetime import date
from issuer_documents import download
from france_history import METHOD

CATALOG = "https://api.insee.fr/melodi/catalog/all"
RP = "DS_RP_TD_LOGEMENT_CARACT_PRINC"
FILO = "DS_FILOSOFI_CC"
RENT = "carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-"
API = "https://www.data.gouv.fr/api/1/datasets/"


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


@lru_cache(maxsize=1)
def catalog():
    return json.loads(download(CATALOG))


def product(key):
    result = _product_result(key)
    if isinstance(result, str):
        raise OSError(result)
    return result


@lru_cache(maxsize=2)
def _product_result(key):
    # lru_cache alone retries exceptions for every consumer of the same ZIP.
    # Cache only the diagnostic, never a traceback retaining large buffers.
    try:
        return _read_product(key)
    except OSError as exc:
        return f"Insee {key} {type(exc).__name__} {exc}"


def reset_products():
    catalog.cache_clear()
    _product_result.cache_clear()


def _read_product(key):
    d = next(x for x in catalog() if x["identifier"] == key)
    year, p = max(
        (int(m[1]), p)
        for p in d["product"]
        if (m := re.fullmatch(key + r"_(\d{4})_CSV_FR", p["id"]))
    )
    url = p["accessURL"]
    if (
        url != "https://api.insee.fr/melodi/file/" + key + "/" + p["id"]
        or p["byteSize"] > 220000000
    ):
        raise ValueError("Produit Insee")
    size = p["byteSize"]
    if size > 20000000:
        # Certains serveurs répondent par le ZIP entier dès la première requête.
        def chunk(start):
            end = min(size, start + 10000000)
            part = download(
                url,
                headers={"Range": f"bytes={start}-{end-1}"},
                max_bytes=size if not start else end - start,
                timeout=60,
                max_attempts=2,
            )
            if len(part) != end - start and not (not start and len(part) == size):
                raise ValueError("Tranche incomplète")
            return part

        try:
            blob = chunk(0)
            if len(blob) < size:
                with ThreadPoolExecutor(max_workers=3) as pool:
                    blob += b"".join(pool.map(chunk, range(len(blob), size, 10000000)))
        except TimeoutError:
            # One independent full response from the exact catalogue URL.
            # Discard partial ranges. Integrity and business checks still apply.
            blob = download(url, max_bytes=size, timeout=90, max_attempts=1)
    else:
        blob = download(url, max_bytes=size, timeout=90)
    if len(blob) != size:
        raise ValueError("Taille Insee")
    return blob, dict(
        year=year, published=p["modified"][:10], sha256=digest(blob), url=url
    )


def records(blob, key, year, checks, match):
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        prefix = f"{key}_{year}_"
        dictionary = z.read(prefix + "metadata.csv").decode("utf-8-sig")
        if any(s not in dictionary for s in checks):
            raise ValueError("Dictionnaire " + key)
        with z.open(prefix + "data.csv") as raw:
            header = next(
                csv.reader([raw.readline().decode("utf-8-sig")], delimiter=";")
            )
            if len(set(header)) != len(header):
                raise ValueError("Entête ambiguë")
            for line in raw:
                if match not in line:
                    continue
                values = next(csv.reader([line.decode()], delimiter=";"))
                yield dict(zip(header, values, strict=True))


def decile(blob, meta):
    data = {}
    national = None
    for r in records(
        blob,
        FILO,
        meta["year"],
        [
            '"D9_SL";"9e décile du niveau de vie (en euros)"',
            '"FM";"France métropolitaine"',
        ],
        b'"D9_SL"',
    ):
        if r["GEO_OBJECT"] != "DEP" and r["GEO"] != "FM":
            continue
        if (
            r["FILOSOFI_MEASURE"] != "D9_SL"
            or r["UNIT_MEASURE"] != "EUR_YR"
            or r["UNIT_MULT"] != "0"
            or r["OBS_STATUS"] != "A"
            or int(r["TIME_PERIOD"]) != meta["year"]
        ):
            raise ValueError("Unité ou champ D9")
        v = float(r["OBS_VALUE"])
        if not 10000 < v < 250000:
            raise ValueError("D9")
        if r["GEO"] == "FM":
            if national is not None:
                raise ValueError("Doublon national")
            national = v
            continue
        if r["GEO"] in data:
            raise ValueError("Doublon D9")
        data[r["GEO"]] = {"annual": v}
    for r in records(blob, FILO, meta["year"], [], b'"MED_SL"'):
        if r["GEO_OBJECT"] != "DEP":
            continue
        row = data[r["GEO"]]
        if (
            r["UNIT_MEASURE"] != "EUR_YR"
            or r["UNIT_MULT"] != "0"
            or int(r["TIME_PERIOD"]) != meta["year"]
            or r["OBS_STATUS"] != "A"
            or "median" in row
            or not 0 < float(r["OBS_VALUE"]) <= row["annual"]
        ):
            raise ValueError("Médiane incompatible")
        row["median"] = float(r["OBS_VALUE"])
    if len(data) != 97 or not all("median" in x for x in data.values()):
        raise ValueError("Couverture D9")
    return dict(**meta, data=data, national=national)


def weights(blob, meta):
    counts = {}
    for r in records(
        blob,
        RP,
        meta["year"],
        [
            '"211";"Locataire de logement parc privé vide"',
            '"2";"Appartement"',
            '"DW_MAIN";"Résidences principales"',
        ],
        b'"211"',
    ):
        if r["GEO_OBJECT"] not in ("COM", "ARM") or r["GEO"] in (
            "75056",
            "69123",
            "13055",
        ):
            continue
        if (
            r["TSH"] != "211"
            or r["TDW"] != "2"
            or r["OCS"] != "DW_MAIN"
            or r["RP_MEASURE"] != "DWELLINGS"
            or any(r[k] != "_T" for k in ("NOR", "L_STAY", "NOC", "LIFT", "BUILD_END"))
        ):
            continue
        value = float(r["OBS_VALUE"])
        if (
            r["OBS_STATUS"] != "A"
            or int(r["TIME_PERIOD"]) != meta["year"]
            or not 0 <= value < 1000000
            or r["GEO"] in counts
        ):
            raise ValueError("Effectif RP")
        counts[r["GEO"]] = value
    if len(counts) < 33500:
        raise ValueError("Couverture RP")
    return counts


def rent(blob, meta, counts, weight):
    totals = {}
    for c, n in counts.items():
        dep = c[:3] if c.startswith("97") else c[:2]
        totals.setdefault(
            dep, dict(total=0, used=0, pooled=0, amount=0, fragile=0, fragileAmount=0)
        )["total"] += n
    seen = set()
    zones = {}
    for r in csv.DictReader(io.StringIO(blob.decode("latin1")), delimiter=";"):
        c = r["INSEE_C"]
        if (
            c in seen
            or not c.startswith(r["DEP"])
            or r["TYPPRED"] not in ("commune", "maille")
        ):
            raise ValueError("Géographie loyer")
        seen.add(c)
        p, low, high = [
            float(r[k].replace(",", ".")) for k in ("loypredm2", "lwr.IPm2", "upr.IPm2")
        ]
        score = float(r["R2_adj"].replace(",", "."))
        if not -1 <= score <= 1 or int(r["nbobs_com"]) < 0:
            raise ValueError("Fiabilité ANIL")
        if not 0 < low <= p <= high < 250:
            raise ValueError("Intervalle")
        pooled = r["TYPPRED"] == "maille"
        if pooled and zones.setdefault(r["id_zone"], p) != p:
            raise ValueError("Maille incohérente")
        if (
            not counts.get(c)
            or int(r["nbobs_mail" if pooled else "nbobs_com"]) < 30
            or high - low > p
        ):
            continue
        d = totals[r["DEP"]]
        n = counts[c]
        d["used"] += n
        d["amount"] += p * n
        if score < 0.5 or int(r["nbobs_com"]) < 30:
            d["fragile"] += n
            d["fragileAmount"] += p * n
        if pooled:
            d["pooled"] += n
    data = {
        k: r for k, r in totals.items() if r["total"] and r["used"] >= 0.9 * r["total"]
    }
    if len(data) < 90:
        raise ValueError("Couverture des loyers")
    if (
        not (meta["year"] - 4 <= weight["year"] <= meta["year"])
        or weight["published"] > date.today().isoformat()
    ):
        raise ValueError("Millésime RP")
    return dict(**meta, data=data, weight=weight, surface=52)


def rent_source():
    catalog = json.loads(download(API + "?page_size=40&q=carte%20des%20loyers"))
    year, slug = max(
        (int(d["slug"][-4:]), d["slug"])
        for d in catalog["data"]
        if re.fullmatch(RENT + r"\d{4}", d["slug"])
    )
    d = json.loads(download(API + slug + "/"))
    if d["license"] != "lov2" or not all(
        k in d["description"]
        for k in [
            "Pour un appartement (toutes typologies confondues) : surface de 52 m²",
            "loyers sont fournis charges comprises pour des biens types loués vides",
            "3ème trimestre " + str(year),
            "charges comprises",
            "Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin",
        ]
    ):
        raise ValueError("Méthode ANIL")
    [r] = [x for x in d["resources"] if x["url"].endswith("/pred-app-mef-dhup.csv")]
    if not r["url"].startswith("https://static.data.gouv.fr/resources/" + slug + "/"):
        raise ValueError("URL ANIL")
    blob = download(r["url"])
    rp, weight = product(RP)
    return rent(
        blob,
        dict(
            year=year,
            url=r["url"],
            published=r["last_modified"][:10],
            sha256=digest(blob),
        ),
        weights(rp, weight),
        weight,
    )


def seal(result):
    result["fetched"] = date.today().isoformat()
    result["fileHash"] = result.pop("sha256")
    result["sha256"] = digest(
        json.dumps(
            {k: v for k, v in result.items() if k not in ("fetched", "rules")},
            sort_keys=True,
            allow_nan=False,
        ).encode()
    )
    return result


def changes(series, year):
    for y in range(year - 5, year + 1):
        item = series[str(y)]
        if (
            item.get("method") != METHOD
            or item["year"] != y
            or not item["url"].endswith(f"/valeursfoncieres-{y}.txt.zip")
            or not re.fullmatch("[a-f0-9]{64}", item["sha256"])
            or not date.fromisoformat(item["published"])
            <= date.fromisoformat(item["fetched"])
            <= date.today()
        ):
            raise ValueError("Archive DVF incohérente")
    first = series[str(year - 5)]
    last = series[str(year)]
    data = {
        c: {
            "before": first["data"][c]["median"],
            "n0": first["data"][c]["n"],
            "after": r["median"],
            "n1": r["n"],
        }
        for c, r in last["data"].items()
    }
    if sum(bool(r["before"] and r["after"]) for r in data.values()) < 90:
        raise ValueError("Couverture DVF paire")
    return dict(
        year=year,
        url=last["url"],
        published=last["published"],
        sha256=last["sha256"],
        method=METHOD,
        series=series,
        data=data,
    )


def evolution(prev, codes):
    from france_history import historic

    d = json.loads(download(API + "demandes-de-valeurs-foncieres/"))
    if d["license"] != "lov2":
        raise ValueError("Licence DVF")
    files = {
        int(m[1]): r
        for r in d["resources"]
        if (m := re.search(r"/valeursfoncieres-(\d{4})\.txt\.zip$", r["url"]))
    }
    year = max(files)
    if year >= date.today().year or year < prev["year"]:
        raise ValueError("Dernière année complète indisponible")
    series = {}
    for y in range(year - 5, year + 1):
        old = prev["series"].get(str(y))
        r = files.get(y)
        if not r:
            if not old or old["year"] != y or y >= year - 3:
                raise ValueError("Archive manquante")
            series[str(y)] = old
            continue
        url = r["url"]
        if not url.startswith(
            "https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres/"
        ):
            raise ValueError("URL DVF")
        checksum = r["checksum"]
        if (
            y != year
            and old
            and old.get("checksum") == checksum
            and old["published"] == r["last_modified"][:10]
            and old["url"] == url
        ):
            series[str(y)] = old
            continue
        blob = download(url, max_bytes=150000000, timeout=90)
        if (
            checksum["type"] not in ("sha1", "sha256")
            or hashlib.new(checksum["type"], blob).hexdigest() != checksum["value"]
        ):
            raise ValueError("Empreinte DVF")
        series[str(y)] = dict(
            year=y,
            url=url,
            sha256=digest(blob),
            checksum=checksum,
            published=r["last_modified"][:10],
            fetched=date.today().isoformat(),
            method=METHOD,
            data=historic(blob, y, codes),
        )
        if (
            old
            and old["sha256"] == series[str(y)]["sha256"]
            and old["published"] == series[str(y)]["published"]
        ):
            series[str(y)]["fetched"] = old["fetched"]
    return changes(series, year)

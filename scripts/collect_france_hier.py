"""Insee, Eurostat and ECB, Linux. Run with --refresh to bypass the monthly cache."""

import argparse, datetime as dt, fcntl, hashlib, json, math, os, pathlib, subprocess, tempfile, time

import re, io, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
import openpyxl

Path = pathlib.Path
ROOT = Path(__file__).resolve().parent
BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
SOURCES = {
    "prc_hicp_ainr": (
        "",
        dict(unit="INX_A_AVG"),
        "coicop18",
        "TOTAL CP01 CP041 CP045 CP0722 CP0723 CP03 CP073 CP11",
    ),
    "prc_hpi_a": (
        "purchase=TOTAL&",
        dict(purchase="TOTAL", unit="I25_A_AVG"),
        None,
        "housing",
    ),
    "demo_gind": ("indic_de=LBIRTH&", dict(indic_de="LBIRTH"), None, "birth"),
    "earn_mw_cur": ("currency=EUR&", dict(currency="EUR"), None, "wage"),
    "tec00131": (
        "",
        dict(unit="PC", na_item="SRG_S14_S15", sector="S14_S15"),
        None,
        "saving",
    ),
}
TODAY = dt.datetime.now(dt.timezone.utc).date()


MIR = "M.FR.B.A2C.AM.R.A.2250.EUR.N"
DIRECT = {
    "bread": "https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/000442423",
    "ipc": "https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/011814639",
    "smic": "https://www.insee.fr/fr/statistiques/fichier/1375188/marc-salair-smic.xlsx",
    "mir": f"https://data-api.ecb.europa.eu/service/data/MIR/{MIR}?format=jsondata&startPeriod=2003-01",
}
SOURCES.update(dict.fromkeys(DIRECT, ("",)))


def direct(name, raw, aux):
    values = {}
    if name == "smic":
        sheet = openpyxl.load_workbook(io.BytesIO(raw), read_only=True)["Figure 4"]
        rows = list(sheet.values)
        check(
            rows[2][1] == "Smic horaire brut en moyenne annuelle\n(en euros)"
            and any("France hors Mayotte à partir de 2000" in str(r[0]) for r in rows),
            "champ Smic",
        )
        title = "Smic horaire brut • France hors Mayotte"
        labels = {"table": "1375188 • Figure 4, colonne B", "unit": "€/h"}
        date = re.search(r"paru-le-impression.*?(\d\d/\d\d/\d{4})", aux).group(1)
        version = str(dt.datetime.strptime(date, "%d/%m/%Y").date())
        for year, value, *_ in rows:
            if str(year).isdigit() and 2000 <= int(year) < TODAY.year:
                check(str(year) not in values, "doublon")
                values[str(year)] = value
    elif name == "mir":
        d = json.loads(raw)
        s = d["structure"]
        check(
            ".".join(x["values"][0]["id"] for x in s["dimensions"]["series"]) == MIR,
            "identité",
        )
        attrs = {
            x["id"]: x["values"][0]
            for x in s["attributes"]["series"]
            if x.get("values")
        }
        check(
            [attrs[k]["id"] for k in ("UNIT", "UNIT_MULT", "SOURCE_AGENCY")]
            == ["PCPA", "0", "FR2"],
            "unité",
        )
        version = str(
            parsedate_to_datetime(
                re.findall("(?im)^last-modified: (.*)", aux)[-1]
            ).date()
        )
        title = attrs["TITLE_COMPL"]["name"]
        labels = {"table": "MIR." + MIR, "unit": "% annuel • janvier"}
        (series,) = d["dataSets"][0]["series"].values()
        for i, (v, status, *_) in series["observations"].items():
            month = s["dimensions"]["observation"][0]["values"][int(i)]["id"]
            if month.endswith("-01") and int(month[:4]) < TODAY.year:
                check(
                    s["attributes"]["observation"][0]["values"][status]["id"] == "A",
                    "statut",
                )
                values[month[:4]] = v
    else:
        (series,) = ET.fromstring(raw).iter("Series")
        title = series.attrib["TITLE_FR"]
        version = series.attrib["LAST_UPDATE"]
        labels = {
            k: series.attrib[k]
            for k in ("IDBANK", "FREQ", "REF_AREA", "UNIT_MEASURE", "UNIT_MULT")
        }
        bread = name == "bread"
        check(
            list(labels.values())
            == (
                ["000442423", "M", "FM", "EUROS", "0"]
                if bread
                else ["011814639", "A", "FE", "SO", "0"]
            ),
            "identité",
        )
        check(("Pain baguette (1 kg)" if bread else "Base 2025") in title, "base")
        monthly = {}
        for obs in series:
            p = obs.attrib["TIME_PERIOD"]
            if int(p[:4]) >= TODAY.year or (bread and p.startswith("2020-")):
                continue
            check(
                obs.get("OBS_STATUS") == "A"
                and obs.get("OBS_QUAL") == "DEF"
                and p not in monthly,
                "statut",
            )
            v = float(obs.attrib["OBS_VALUE"])
            check(0 < v < 1000, "niveau")
            monthly[p] = v
        values = (
            {
                y: math.fsum(monthly[f"{y}-{m:02}"] for m in range(1, 13)) / 12
                for y in sorted({p[:4] for p in monthly})
            }
            if bread
            else monthly
        )
        if not bread:
            check(values["2025"] == 100, "base")
    years = sorted(map(int, values))
    check(
        len(years) > 5
        and years
        == [y for y in range(years[0], years[-1] + 1) if name != "bread" or y != 2020]
        and dt.date.fromisoformat(version) <= TODAY,
        "période",
    )
    check(
        all(
            type(v) in (float, int)
            and (0 < v < 1000 if name != "mir" else -100 < v < 100)
            for v in values.values()
        ),
        "valeur",
    )
    row = dict(selection=labels, labels=labels, values=values)
    return dict(
        url=DIRECT[name],
        title=title,
        version=version,
        collected=str(TODAY),
        sha256=hashlib.sha256(
            json.dumps(
                [title, version, row], sort_keys=True, ensure_ascii=False
            ).encode()
        ).hexdigest(),
        rows={name: row},
    )


def download(url, tmp):
    return subprocess.run(
        [
            "curl",
            "-fsS",
            "--retry",
            "2",
            "--retry-delay",
            "2",
            "--max-time",
            "35",
            "-D",
            "headers",
            url,
        ],
        capture_output=True,
        check=True,
        timeout=115,
        cwd=tmp,
    ).stdout


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def extract(name, raw):
    query, filters, axis, keys = SOURCES[name]
    d = json.loads(raw)
    dims = d["dimension"]
    published = dt.datetime.fromisoformat(d["updated"])
    check(
        d["source"] == "ESTAT" and published.date() <= TODAY and published.tzinfo,
        "édition",
    )
    fields = dict(freq="S" if name == "earn_mw_cur" else "A", **filters, geo="FR")
    check(
        set(d["id"]) == set(fields) | {"time"} | ({axis} if axis else set()),
        "dimensions",
    )

    def category(key):
        return dims[key]["category"]

    rows = {}
    for key in keys.split():
        selection = {**fields, **({axis: key} if axis else {})}
        labels = {k: category(k)["label"][v] for k, v in selection.items()}
        values = {}
        for date in category("time")["index"]:
            if key == "wage" and not date.endswith("-S1"):
                continue
            year = int(date[:4]) if key == "wage" else int(date)
            if year >= TODAY.year:
                continue
            pos = 0
            for field, size in zip(d["id"], d["size"], strict=True):
                index = category(field)["index"]
                check(len(index) == size, "taille")
                pos = pos * size + index[date if field == "time" else selection[field]]
            value = d["value"].get(str(pos))
            flag = d.get("status", {}).get(str(pos), "")
            check("b" not in flag, "rupture")
            if value is None or flag:
                continue
            check(type(value) in (float, int) and math.isfinite(value), "nombre")
            check(-100 <= value <= 100 if key == "saving" else value > 0, "niveau")
            values[str(year)] = value
        years = list(map(int, sorted(values)))
        check(
            len(years) >= 5 and years == list(range(years[0], years[-1] + 1)), "lacune"
        )
        if axis or key == "housing":
            check(values.get("2025") == 100, "base")
        rows[key] = dict(selection=selection, labels=labels, values=values)
    return dict(
        url=BASE + name + "?" + query + "geo=FR&lang=fr",
        title=d["label"],
        version=d["updated"],
        collected=str(TODAY),
        sha256=hashlib.sha256(raw).hexdigest(),
        rows=rows,
    )


def replace(path, obj):
    content = json.dumps(obj, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    if path.exists() and path.read_text() == content:
        return
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        staged = Path(tmp) / "snapshot"
        staged.write_text(content)
        check(json.loads(staged.read_text()) == obj, "validation")
        os.replace(staged, path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--input", type=Path)
    parser.add_argument("--capture", type=Path)
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT.parent / "src/pages/france-hier/snapshot.json",
    )
    args = parser.parse_args()
    if (
        args.input
        and args.output.resolve()
        == (ROOT.parent / "src/pages/france-hier/snapshot.json").resolve()
    ):
        parser.error("Replay requires a separate --output")
    path = args.output.resolve()
    with tempfile.TemporaryDirectory() as tmp:
        lock = os.open(path.parent, os.O_RDONLY)
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        old = json.loads(path.read_text()) if path.exists() else {}
        result = {}
        for name, (query, *_) in SOURCES.items():
            previous = old.get(name, {})
            try:
                if args.input:
                    raw = (args.input / name).read_bytes()
                else:
                    if (
                        not args.refresh
                        and not previous.get("warning")
                        and previous.get("collected", "")[:7] == str(TODAY)[:7]
                    ):
                        result[name] = previous
                        continue
                    time.sleep(1)
                    raw = download(
                        DIRECT.get(name, BASE + name + "?" + query + "geo=FR&lang=fr"),
                        tmp,
                    )
                aux = ""
                if name == "smic":
                    aux = (
                        (args.input / "page").read_text()
                        if args.input
                        else download(
                            "https://www.insee.fr/fr/statistiques/1375188", tmp
                        ).decode()
                    )
                if name == "mir":
                    aux = ((args.input or Path(tmp)) / "headers").read_text()
                if args.capture:
                    args.capture.mkdir(parents=True, exist_ok=True)
                    (args.capture / name).write_bytes(raw)
                    if aux:
                        (
                            args.capture / ("page" if name == "smic" else "headers")
                        ).write_text(
                            aux
                            if name == "smic"
                            else "\n".join(
                                line
                                for line in aux.splitlines()
                                if line.lower().startswith("last-modified:")
                            )
                        )
                new = direct(name, raw, aux) if name in DIRECT else extract(name, raw)
                if previous:
                    check(
                        previous["title"] == new["title"]
                        and new["version"] >= previous["version"],
                        "édition",
                    )
                    for key, row in new["rows"].items():
                        before = previous["rows"][key]
                        check(
                            before["labels"] == row["labels"]
                            and before["selection"] == row["selection"],
                            "périmètre",
                        )
                        check(
                            before["values"].keys() <= row["values"].keys(), "retrait"
                        )
                        for year, v in before["values"].items():
                            if row["values"][year] != v:
                                print(
                                    "Révision", name, key, year, v, row["values"][year]
                                )
                    if previous["sha256"] == new["sha256"]:
                        new["collected"] = previous["collected"]
                result[name] = new
            except Exception as error:
                if not previous:
                    raise
                print(name, type(error).__name__)
                result[name] = {**previous, "warning": True}
        if old and result != old and not any(x.get("warning") for x in old.values()):
            replace(path.with_suffix(".previous"), old)
        replace(path, result)
        return int(any(x.get("warning") for x in result.values()))


if __name__ == "__main__":
    raise SystemExit(main())

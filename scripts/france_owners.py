"""Proposition isolée, sans appel depuis la collecte planifiée."""

import json, sys
from pathlib import Path
from france_extra import RP, product, records, seal, digest


def owners(blob, meta):
    data = {}
    for r in records(
        blob,
        RP,
        meta["year"],
        ['"100";"Propriétaire"', '"DW_MAIN";"Résidences principales"'],
        b'"DEP"',
    ):
        if (
            r["GEO_OBJECT"] != "DEP"
            or r["RP_MEASURE"] != "DWELLINGS"
            or r["OCS"] != "DW_MAIN"
            or any(
                r[k] != "_T"
                for k in ("L_STAY", "TDW", "NOR", "BUILD_END", "NOC", "LIFT")
            )
        ):
            continue
        row = data.setdefault(r["GEO"], {})
        if (
            r["TSH"] in row
            or r["OBS_STATUS"] != "A"
            or int(r["TIME_PERIOD"]) != meta["year"]
        ):
            raise ValueError("RP")
        row[r["TSH"]] = float(r["OBS_VALUE"])
    if len(data) != 100 or "976" in data:
        raise ValueError("Périmètre")
    for row in data.values():
        if (
            not 0 < row["100"] < row["_T"]
            or abs(sum(row.values()) - 2 * row["_T"]) > 0.01
        ):
            raise ValueError("Dénominateur")
    return seal(dict(**meta, data=data))


if __name__ == "__main__":
    if len(sys.argv) > 1:
        blob = Path(sys.argv[1]).read_bytes()
        meta = json.loads(
            (
                Path(__file__).parents[1] / "src/pages/france-cartes/loyer.json"
            ).read_text()
        )["weight"]
        if digest(blob) != meta["sha256"]:
            raise ValueError("Empreinte RP")
    else:
        blob, meta = product(RP)
    print(json.dumps(owners(blob, meta), indent=2))

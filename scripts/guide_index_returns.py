"""Contrôle secondaire du XNDX en USD via le producteur mensuel Nasdaq/FRED."""

import datetime as dt
import json
from pathlib import Path
from issuer_documents import document_date, bounded_return, proof
from refresh_monthly_history import collect_fred


def xndx(config, now, collect=collect_fred):
    if (config["id"], config["symbol"], config["returnCurrency"], config["returnVariant"]) != (
        "nasdaq-pea",
        "XNDX",
        "USD",
        "TOTAL",
    ):
        raise ValueError("XNDX Total Return USD required")
    source = next(
        row
        for row in json.loads(Path(__file__).with_name("monthly-automation.json").read_text())["series"]
        if row["id"] == "nasdaq100"
    )
    result = collect(source, now)
    rows = result["proofRows"]
    dates = [row["date"] for row in rows]
    if not dates or sorted(set(dates)) != dates or any(row["value"] != row["windowValue"] for row in rows):
        raise ValueError("XNDX monthly observations disagree")
    stamp = document_date(dates[-1], now, 45)
    levels = {date[:7]: row["value"] for date, row in zip(dates, rows)}
    if len(levels) != len(rows):
        raise ValueError("Duplicate XNDX month")
    values = []
    for year in range(now.year - 1, 2019, -1):
        for y in (year, year - 1):
            if not any(dt.date(y, 12, 28) <= dt.date.fromisoformat(d) <= dt.date(y, 12, 31) for d in dates):
                raise ValueError("Incomplete XNDX December boundary")
        values.append(
            [year, bounded_return(round(100 * (levels[f"{year}-12"] / levels[f"{year-1}-12"] - 1), 2))]
        )
    return {
        "asOf": stamp,
        "currency": "USD",
        "variant": "TOTAL",
        "values": values,
        "periodStart": "2020-01-01",
        "periodEnd": f"{now.year-1}-12-31",
        "source": {
            "url": result["sourceUrls"][0],
            "sourceUrls": result["sourceUrls"],
            "sha256": proof(json.dumps(result["rawResponse"]).encode()),
            "checkedAt": str(now.date()),
            "label": "Nasdaq XNDX via FRED · deux fenêtres de clôtures recoupées",
        },
        "performance": {"kind": "indice", "detail": config["performanceDetail"], "date": stamp},
    }

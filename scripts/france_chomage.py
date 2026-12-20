"""Taux localisés CVS. Seule la dernière colonne du classeur départemental fait foi."""
import hashlib
import re
from datetime import date, datetime

import xlrd

PAGE = "https://www.insee.fr/fr/statistiques/2012804"
BASE = "/fr/statistiques/fichier/2012804/sl_etc_"


def read_release(html, download, today, rules):
    links = set(re.findall(r'href="(' + BASE + r'(\d{4})T([1-4])\.xls)"', html))
    published = re.search(r'class="date-diffusion[^"]*"[^>]*>.*?</span>\s*(\d{2}/\d{2}/\d{4})</div>', html, re.S)
    if len(links) != 1 or not published or "sont provisoires" not in html:
        raise ValueError("Édition ou statut du chômage inconnu")
    path, year, quarter = links.pop()
    stamp = datetime.strptime(published[1], "%d/%m/%Y").date()
    end = date(int(year) + (quarter == "4"), int(quarter) * 3 % 12 + 1, 1)
    if not end <= stamp <= today:
        raise ValueError("Chronologie du chômage")
    url = "https://www.insee.fr" + path
    blob = download(url)
    sheet = xlrd.open_workbook(file_contents=blob).sheet_by_name("Département")
    if (sheet.row_values(3)[:2] != ["Code", "Libellé"]
            or sheet.row_values(3)[-1] != f"T{quarter}_{year}"
            or "CVS, en moyenne trimestrielle (en %)" not in sheet.cell_value(105, 0)
            or "hors Mayotte" not in sheet.cell_value(106, 0)):
        raise ValueError("Champ, unité ou trimestre inattendu")
    data = {}
    for i in range(4, 104):
        row = sheet.row_values(i)
        code = str(int(row[0])) if isinstance(row[0], float) else row[0]
        if not isinstance(row[-1], float) or not 0 <= row[-1] <= 100:
            raise ValueError("Taux invalide " + code)
        data[code.zfill(2)] = {"rate": row[-1]}
    codes = {f"{i:02}" for i in range(1, 96) if i != 20} | {"2A", "2B", "971", "972", "973", "974"}
    if data.keys() != codes:
        raise ValueError("Périmètre du chômage modifié")
    return dict(year=int(year), quarter=int(quarter), published=stamp.isoformat(),
                fetched=today.isoformat(), url=url, rules=rules, data=data,
                sha256=hashlib.sha256(blob).hexdigest())

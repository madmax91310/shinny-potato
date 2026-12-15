"""Contrôles des passages approuvés. Aucune page de consentement ne fait preuve."""

import hashlib
from html.parser import HTMLParser
import re
import unicodedata
from issuer_documents import pdf_text


def digest(body):
    return hashlib.sha256(body if isinstance(body, bytes) else body.encode()).hexdigest()


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script", "noscript", "template"):
            self.hidden += 1

    def handle_endtag(self, tag):
        if tag in ("style", "script", "noscript", "template"):
            self.hidden = max(0, self.hidden - 1)

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def extract(body):
    if body.startswith(b"%PDF"):
        raw = pdf_text(body)
    else:
        page = Visible()
        page.feed(body.decode("utf-8-sig"))
        raw = " ".join(page.parts)
    return " ".join(unicodedata.normalize("NFKC", raw).replace("’", "'").split())


def evidence(text, passages, key):
    # Compare approved passages in context. Mask only the two unquoted MSCI
    # universe counts, never percentages, maturities or a change of methodology.
    text = text.casefold()
    if key in (30, 31):
        text = re.sub(r"across \d+ ", "across # ", text)
        text = re.sub(r"with [\d,]+ constituents", "with # constituents", text)
    if key == 62:
        # The publication of a new act at the head of the official list is material.
        return text[text.index("latest ") : text.index("latest ") + 1450]
    parts = []
    for passage in passages:
        position = text.index(passage.casefold())
        parts.append(text[max(0, position - 48) : position + len(passage) + 92])
    return "\n".join(parts)


def share(text, key, today):
    import datetime as dt
    from issuer_documents import document_date

    isin = "IE0002XZSHO1"
    name = "iShares MSCI World Swap PEA UCITS ETF"
    facts = [name, "WPEA", "MSCI World Index"]
    if key == 40:
        facts += [
            "ISIN : " + isin,
            "Devise de la Classe d'Actions : EUR",
            "Utilisation des gains : Capitalisation",
            "Méthodologie : Swap",
            "Régime fiscal PEA : Oui",
        ]
        pattern = r"Ratio des charges totales : (\d+,\d{2})%"
        stamp = r"Toutes les autres statistiques sont en date du (\d+)-(\w+)\.?-(20\d\d)"
    else:
        facts += [
            "ISIN " + isin,
            "EUR (Capitalisation)",
            "Politique de distribution Capitalisation",
            "Éligibilité au PEA Oui",
        ]
        pattern = r"\bTER (\d+,\d{2})%"
        stamp = r"Valeur liquidative \(VL\) au (\d+)/(\w+)\.?/(20\d\d)"
    if not all(item in text for item in facts) or re.search(
        r"(?:Régime fiscal PEA :|Éligibilité au PEA) Non", text
    ):
        raise ValueError("Part, indice, devise, revenus ou PEA à arbitrer")
    fees = re.findall(pattern, text)
    dates = set(re.findall(stamp, text))
    if len(fees) != 1 or len(dates) != 1:
        raise ValueError("Date ou frais ambigus")
    day, month, year = dates.pop()
    months = "janv févr mars avr mai juin juil août sept oct nov déc".split()
    if month == "jan":
        month = "janv"
    date = dt.date(int(year), months.index(month) + 1, int(day))
    document_date(date.isoformat(), dt.datetime.combine(today, dt.time()), 30)
    return dict(
        isin=isin,
        name=name,
        currency="EUR",
        income="Acc",
        pea=True,
        replication="Swap",
        terPct=float(fees[0].replace(",", ".")),
        unit="%",
        asOf=date.isoformat(),
        dateBasis="statistiques de la part" if key == 40 else "VL de la page, hors date du TER",
    )


def edition(key, text, today):
    """L'édition d'un exemple ou d'une méthode ne date jamais un poids actuel."""
    import datetime as dt

    if key in ("30", "31", "18"):
        regex = r"This document is dated (\d+ \w+ 20\d\d)" if key == "18" else r"\(([A-Z]{3} \d+, 20\d\d)\)"
        stamp = re.search(regex, text)
        if not stamp:
            raise ValueError("Édition non identifiée")
        date = dt.datetime.strptime(stamp[1], "%d %B %Y" if key == "18" else "%b %d, %Y").date()
        if date > today:
            raise ValueError("Édition future")
        return dict(asOf=date.isoformat(), dateBasis="Méthode uniquement, aucun poids ou rendement repris")
    phrase, date = {
        "61": ("Vérifié le 22 mai 2026", "2026-05-22"),
        "62": ("Latest 24 June 2022 Publication in the Official Journal", "2022-06-24"),
        "20": ("02 février 2023", "2023-02-02"),
    }[key]
    if phrase not in text:
        raise ValueError("Nouvelle édition réglementaire à relire, vérifier la date d’effet")
    return dict(asOf=date, dateBasis="Publication ou révision de la référence, hors date d’effet")


def index_method(body, key):
    """Match the issuer's benchmark definition, never a fee or portfolio weight."""
    import json
    from data_automation import ResponseFormatError

    visible = extract(body)
    if re.search(
        r"access denied|request blocked|captcha|temporarily unavailable|forbidden|service unavailable|page not found",
        visible[:550],
        re.I,
    ):
        raise ResponseFormatError("Page d’erreur au lieu du document de l’émetteur")
    if key == "63":
        start = "About this Benchmark The S&P 500"
        if "US78462F1030" not in visible or visible.count(start) != 1:
            raise ValueError("Identité SPY ou définition du S&P 500 ambiguë")
        return visible[visible.index(start) :].split("Fund Information", 1)[0].strip()

    # Invesco publishes the RSP FAQ in the embedded page model. Parse only
    # the rich-text entry belonging to that product, not generic navigation.
    class Model(HTMLParser):
        def handle_starttag(self, tag, attrs):
            if tag == "div" and "data-model-json" in dict(attrs):
                models.append(json.loads(dict(attrs)["data-model-json"]))

    models = []
    Model().feed(body.decode("utf-8-sig"))
    if len(models) != 1:
        raise ValueError("Modèle Invesco absent ou ambigu")
    meta = models[0]["pageProps"]["productMetadata"]
    if (meta["isin"], meta["cusip"]) != ("US46137V3574", "46137V357"):
        raise ValueError("Identité RSP incorrecte")

    def paragraphs(item):
        if isinstance(item, dict):
            if item.get(":type") == "invesco/components/content/richtext":
                yield extract(item["text"].encode())
            for child in item.values():
                yield from paragraphs(child)
        if isinstance(item, list):
            for child in item:
                yield from paragraphs(child)

    entries = [p for p in paragraphs(models[0]) if "RSP tracks the S&P 500 Equal Weight Index" in p]
    if len(entries) != 1:
        raise ValueError("Définition RSP absente ou contradictoire")
    return entries[0]

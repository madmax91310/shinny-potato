"""Contrats unitaires isolés des observations publiées."""

import datetime as dt
import json
import unittest
from unittest.mock import Mock, patch
import refresh_guides as r
from guide_claims import share, digest
from guide_index_returns import xndx

DAY = dt.date(2026, 12, 15)
PAGE = (
    "iShares MSCI World Swap PEA UCITS ETF WPEA MSCI World Index ISIN IE0002XZSHO1 EUR (Capitalisation) "
    "Politique de distribution Capitalisation Éligibilité au PEA Oui TER 0,20% Valeur liquidative (VL) au 15/nov./2026"
)
ITEMS = {g["slug"]: g for g in json.loads((r.BANK / "etf-guides.json").read_text())}


class GuideTests(unittest.TestCase):
    def test_identity_freshness_and_format(self):
        self.assertEqual(share(PAGE, 41, DAY)["terPct"], 0.20)
        for word, change in [
            ("IE0002XZSHO1", "IE0002XZSHO2"),
            ("Oui", "Non"),
            ("EUR", "USD"),
            ("TER", "prix"),
            ("15/", "14/"),
            ("15/nov", "16/déc"),
        ]:
            with self.subTest(word=word), self.assertRaises(ValueError):
                share(PAGE.replace(word, change), 41, DAY)
        for key, text in [
            ("41", PAGE.replace("15/", "14/")),
            ("62", "Latest 2027 new act"),
            ("20", "Changed HTML"),
        ]:
            self.assertEqual(
                r.inspect(key, DAY, lambda *a, **kw: (text + " " * 550).encode())["issue"], "revue"
            )

    def test_retry_expiry_recovery_and_version(self):
        guide = ITEMS["dic"]
        keys = r.dependencies(guide)
        self.assertIn("62", keys)
        docs = {k: dict(checkedAt=str(DAY)) for k in keys}
        output = dict(
            text=guide["text"],
            hash=digest(guide["text"]),
            urls=[r.SOURCES[str(k)]["url"] for k in guide["references"]],
        )
        good = r.evaluate(guide, docs, output, {}, DAY)
        self.assertEqual(good["expires"], "2027-01-14")
        self.assertEqual(r.evaluate(guide, docs, output, good, DAY), good)
        self.assertTrue(r.evaluate(dict(guide, title="changed"), docs, output, good, DAY)["blocked"])
        self.assertTrue(r.evaluate(guide, docs, dict(output, text="changed"), good, DAY)["blocked"])
        failure = r.inspect("62", DAY, Mock(side_effect=TimeoutError()))
        self.assertEqual(failure["issue"], "indisponible")
        broken = {**docs, "62": failure}
        stale = r.evaluate(guide, broken, None, good, DAY + dt.timedelta(days=45))
        self.assertEqual(stale["expires"], good["expires"])
        suspended = r.evaluate(guide, {**broken, "60": dict(issue="revue")}, None, good, DAY)
        self.assertTrue(r.evaluate(guide, broken, None, suspended, DAY)["blocked"])
        recovered = r.evaluate(guide, docs, output, suspended, DAY)
        self.assertEqual(recovered["recovered"], str(DAY))
        self.assertNotIn("blocked", recovered)
        with self.assertRaises(ValueError):
            r.refresh(DAY, dict(run="2027-01-01"))

    def test_fee_change_requires_agreement_and_exact_rendering(self):
        g = ITEMS["replication"]
        docs = {k: dict(checkedAt=str(DAY)) for k in r.dependencies(g)}
        for key in ["40", "41"]:
            docs[key].update(share(PAGE.replace("0,20", "0,19"), 41, DAY), url=r.SOURCES[key]["url"])
        text = g["text"].replace(
            "{WPEA}",
            "• iShares MSCI World Swap PEA UCITS ETF EUR (Acc)\n\n🆔 IE0002XZSHO1\n💸 Frais annuels : 0,19 %\n📈 Capitalisant\n✅ PEA | ✅ CTO",
        )
        output = dict(
            text=text,
            hash=digest(text),
            controls=[str(DAY)],
            urls=[r.SOURCES[str(k)]["url"] for k in g["references"] + [40, 41]],
        )
        good = r.evaluate(g, docs, output, {}, DAY)
        self.assertEqual(good["expires"], str(DAY))
        self.assertEqual(good["terPct"], 0.19)
        docs["40"]["terPct"] = 0.20
        self.assertTrue(r.evaluate(g, docs, output, good, DAY)["blocked"])
        docs["41"] = dict(issue="indisponible")
        self.assertTrue(r.evaluate(g, docs, None, good, DAY)["blocked"])

    def test_xndx_windows_and_primary_failure(self):
        import refresh_index_sources as idx

        cfg = next(
            row
            for row in json.loads((r.ROOT / "scripts/index-automation.json").read_text())["indices"]
            if row["id"] == "nasdaq-pea"
        )
        now = dt.datetime(2026, 12, 15, tzinfo=dt.timezone.utc)
        rows = [dict(date=f"{y}-12-31", value=100, windowValue=100) for y in range(2019, 2026)]
        rows.append(dict(date="2026-11-30", value=110, windowValue=110))

        def collect(*args):
            return dict(proofRows=rows, sourceUrls=["fixture"], rawResponse="fixture")

        candidate = xndx(cfg, now, collect)
        rows[-1]["value"] = 111
        with self.assertRaises(ValueError):
            xndx(cfg, now, collect)
        with self.assertRaises(ValueError):
            xndx(dict(cfg, returnVariant="PRICE"), now, collect)
        with patch.object(
            idx,
            "_collect_one",
            return_value=dict(errors=[dict(field="returns", reason="stale: asOf=2026-09-30")]),
        ), patch("guide_index_returns.xndx", return_value=candidate):
            obs = idx.collect_one(cfg, now, previous=dict(returns=candidate))
            self.assertTrue(obs["errors"][0]["qualifiedAlternativeAvailable"])
            self.assertEqual(obs["returns"], candidate)


class OfficialIndexMethods(unittest.TestCase):
    def test_published_definitions_bound_to_issuer_products(self):
        import html

        rsp = r.SOURCES["3"]["passages"][0]
        spy = r.SOURCES["63"]["passages"][0]

        def page(text):
            model = {
                "pageProps": {"productMetadata": {"isin": "US46137V3574", "cusip": "46137V357"}},
                "faq": {":type": "invesco/components/content/richtext", "text": text},
            }
            return '<div data-model-json="' + html.escape(json.dumps(model)) + '"></div>'

        def inspect(k, text):
            return r.inspect(k, DAY, lambda *args, **kw: (text + " " * 550).encode())

        for key, text, part, change in [
            ("3", page(rsp), "0.20%", "0.30%"),
            ("3", page(rsp), "quarterly", "weekly"),
            ("3", page(rsp), "US46137V3574", "US46137V3570"),
            ("63", "US78462F1030 " + spy + " Fund Information", "float-adjusted", "price"),
        ]:
            with self.subTest(key=key, part=part):
                self.assertEqual(inspect(key, text)["passageHash"], r.SOURCES[key]["approved"])
                self.assertEqual(inspect(key, text.replace(part, change))["issue"], "revue")
                self.assertEqual(inspect(key, "<h1>Access Denied</h1>" + text)["issue"], "indisponible")
        self.assertEqual(inspect("3", page(rsp) * 2)["issue"], "revue")
        self.assertEqual(
            {k for k, g in ITEMS.items() if 3 in g["references"] and 63 in g["references"]},
            {"equiponderation", "poids", "flottant", "contribution"},
        )

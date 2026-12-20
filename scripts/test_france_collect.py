from check_france_cartes import due
from datetime import date
import gzip, json, unittest
from unittest.mock import patch
import france_collect as fc


def bundle_date():
    # Simulate collection only after all the embedded releases were available.
    return max(
        date.fromisoformat(json.loads((fc.ROOT / (key + ".json")).read_text())["fetched"])
        for key in ("dvf", "ircom", "filosofi", "insee", "decile", "owners", "loyer", "evolution", "chomage")
    )


class TestFrance(unittest.TestCase):
    def test_quarterly_revision(self):
        old = json.loads((fc.ROOT / "chomage.json").read_text())
        self.assertEqual(fc.check(old, old), "Identique")
        revision = dict(old, sha256="d" * 64)
        self.assertEqual(fc.check(old, revision), "Révision")
        for bad in (
            dict(revision, quarter=2, url=old["url"].replace("T3", "T2")),
            dict(revision, data={**old["data"], "91": {"rate": 101}}),
            dict(revision, data={**old["data"], "91": {"other": 7.8}}),
            dict(revision, url=old["url"].replace("T3", "T4")),
        ):
            with self.assertRaises(ValueError):
                fc.check(old, bad)


    def test_shared_insee_outage_and_recovery(self):
        import france_extra as extra

        key = extra.RP
        name = key + "_2023_CSV_FR"
        url = f"https://api.insee.fr/melodi/file/{key}/{name}"
        size = 20_000_001
        source = dict(id=name, accessURL=url, byteSize=size, modified="2026-07-28")
        extra.reset_products()
        self.addCleanup(extra.reset_products)
        with patch.object(extra, "download") as fetch, patch.object(
            extra, "catalog", return_value=[dict(identifier=key, product=[source])]
        ):
            fetch.side_effect = TimeoutError("read")
            for _ in range(2):
                with self.assertRaisesRegex(OSError, key + " TimeoutError"):
                    extra.product(key)
            self.assertEqual(fetch.call_count, 2)
            self.assertEqual(fetch.call_args_list[0].kwargs["max_attempts"], 2)
            fetch.assert_called_with(url, max_bytes=size, timeout=90, max_attempts=1)
            extra.reset_products()
            fetch.side_effect = [TimeoutError(), b"short"]
            with self.assertRaisesRegex(ValueError, "Taille Insee"):
                extra.product(key)
            extra.reset_products()
            blob = b"0" * size
            fetch.side_effect = [TimeoutError(), blob]
            for _ in range(2):
                self.assertEqual(extra.product(key)[1]["sha256"], extra.digest(blob))
            self.assertEqual(fetch.call_count, 6)

    def test_apartment_package(self):
        from collections import Counter
        from france_history import classify

        app = (
            b"date",
            120000.0,
            b"91",
            b"Vente",
            b"2",
            b"Appartement",
            b"40",
            b"1",
            b"commune",
            b"",
            b"A",
            b"1",
            b"",
            b"",
            b"a",
        )

        def changed(i, v):
            return (*app[:i], v, *app[i + 1 :])

        dep = changed(5, "Dépendance".encode())
        for rows, expected in [
            ([app], 3000),
            ([app, dep], 3000),
            ([app, dep, dep], 3000),
            ([app, dep, (*dep[:-1], b"parking")], 3000),
            ([app, changed(8, b"autre")], "parcelles"),
            ([app, app], "appartementRepete"),
            ([app, changed(14, b"b")], "bloc"),
            ([app, changed(7, b"2")], "dispositions"),
            ([app, changed(11, b"2")], "parcelles"),
            ([app, changed(5, b"Maison")], "autreLocal"),
            ([changed(6, b"")], "prixSurface"),
            ([changed(3, b"VEFA")], "horsVente"),
            ([changed(12, b"10")], "terrainVolume"),
        ]:
            self.assertEqual(classify(rows, Counter()), expected)

    def test_file_boundaries(self):
        import io, zipfile
        from france_history import historic, KEYS

        header = KEYS + [
            "Identifiant de document",
            "Reference document",
            "Identifiant local",
            "1er lot",
        ]

        def sale(month, parcel="1", lot="A", kind="Appartement", disp="1"):
            return [
                f"01/{month:02}/2025",
                "100000,00",
                "91",
                "Vente",
                "1",
                kind,
                "40",
                disp,
                "001",
                "",
                "AA",
                parcel,
                "",
                "",
                "",
                "",
                "",
                lot,
            ]

        def batch(rows):
            stream = io.BytesIO()
            with zipfile.ZipFile(stream, "w") as archive:
                archive.writestr(
                    "dvf.txt",
                    "\n".join("|".join(row) for row in [header, *rows]) + "\n",
                )
            audit = {}
            result = historic(stream.getvalue(), 2025, ["91"], audit)
            return result["91"]["n"], audit["91"]

        annual = [sale(i) for i in range(1, 13)]
        self.assertEqual(batch(annual)[0], 12)
        self.assertEqual(batch(annual)[0], 12)
        # Collision même commune, date et montant, parcelles différentes.
        for last, reason in [
            (sale(12, "2"), "parcelles"),
            (sale(12, lot="B"), "bloc"),
            (sale(12, disp="2"), "dispositions"),
            (sale(12), "appartementRepete"),
        ]:
            n, stats = batch(annual + [last])
            self.assertEqual((n, stats[reason]), (11, 1))
        n, stats = batch(annual + [sale(12, kind="Dépendance")] * 2)
        self.assertEqual((n, stats["dontDependancesRepetees"]), (12, 1))
        with self.assertRaises(ValueError):
            batch(annual[1:])
        annual[0][-2] = "identifiant"
        with self.assertRaises(ValueError):
            batch(annual)

    def test_rp_and_history(self):
        import france_extra as e
        from france_owners import valid_status
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from check_france_cartes import sync
        from contextlib import redirect_stdout, redirect_stderr
        import io

        def get(k):
            return json.loads((fc.ROOT / (k + ".json")).read_text())

        o = get("owners")
        self.assertEqual(set(o["data"]), set(get("loyer")["data"]))
        self.assertTrue(all(valid_status(r) for r in o["data"].values()))
        self.assertFalse(valid_status({"100": 60, "211": 40, "_T": 100}))
        h = get("evolution")
        with patch.object(
            e,
            "download",
            return_value=json.dumps(
                {"license": "lov2", "resources": [{"url": h["url"]}]}
            ),
        ):
            with self.assertRaisesRegex(ValueError, "Archive manquante"):
                e.evolution(h, fc.CODES)
        today = bundle_date()

        def changed(k):
            item = get(k)
            item["fetched"] = today.isoformat()
            if k == "owners":
                item.update(fileHash="e" * 64, sha256="b" * 64)
            return item

        with TemporaryDirectory() as tmp, redirect_stdout(
            io.StringIO()
        ), redirect_stderr(io.StringIO()):
            folder = Path(tmp)
            self.assertEqual(
                set(sync(folder, today, True, changed)), {"owners", "loyer"}
            )
            self.assertEqual(json.loads((folder / "owners.json").read_text()), o)

    def test_reference(self):
        import france_extra as e

        old = json.loads((fc.ROOT / "loyer.json").read_text())
        for surface in (60, 53, None):
            with self.assertRaises(ValueError):
                fc.check(old, dict(old, surface=surface))
        slug = e.RENT + "2026"
        with patch.object(
            e,
            "download",
            side_effect=[
                json.dumps({"data": [{"slug": slug}]}),
                json.dumps(
                    {
                        "license": "lov2",
                        "description": "Pour un appartement (toutes typologies confondues) : surface de 54 m², loyers sont fournis charges comprises pour des biens types loués vides, 3ème trimestre 2026, Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin",
                    }
                ),
            ],
        ):
            with self.assertRaisesRegex(ValueError, "Méthode ANIL"):
                e.rent_source()

    def test_pipeline(self):
        from check_france_cartes import sync, deadline
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from datetime import timedelta
        from contextlib import redirect_stdout, redirect_stderr
        import io

        def copy(key):
            return json.loads((fc.ROOT / (key + ".json")).read_text())

        def simulated(key):
            value = copy(key)
            value["fetched"] = today.isoformat()
            return value

        def broken(key):
            if key == "dvf":
                raise TimeoutError()
            return simulated(key)

        with TemporaryDirectory() as tmp, redirect_stdout(
            io.StringIO()
        ), redirect_stderr(io.StringIO()):
            folder = Path(tmp)

            # Horloge calée sur les observations, indépendante du jour d'exécution de la CI.
            today = bundle_date()
            self.assertFalse(sync(folder, today, True, simulated))
            file = folder / "dvf.json"
            old = file.stat().st_mtime_ns
            self.assertFalse(sync(folder, today, True, simulated))
            self.assertEqual(old, file.stat().st_mtime_ns)
            today += timedelta(days=1)
            self.assertEqual(sync(folder, today, True, broken), ["dvf"])
            state = json.loads((folder / "status.json").read_text())
            self.assertNotEqual(state["dvf"]["checked"], today.isoformat())
            self.assertEqual(state["ircom"]["checked"], today.isoformat())
            self.assertEqual(old, file.stat().st_mtime_ns)

            def revised(key):
                result = simulated(key)
                if key == "dvf":
                    result["sha256"] = "f" * 64
                return result

            self.assertFalse(sync(folder, today, False, revised))
            self.assertEqual(json.loads(file.read_text())["sha256"], "f" * 64)

            def partial(key):
                result = simulated(key)
                if key == "dvf":
                    result["year"] += 1
                    del result["data"]["70"]
                return result

            self.assertEqual(sync(folder, today, True, partial), ["dvf"])
            self.assertEqual(json.loads(file.read_text())["sha256"], "f" * 64)

            def next_year(key):
                result = simulated(key)
                if key == "dvf":
                    result["year"] += 1
                    result["sha256"] = "c" * 64
                return result

            today = date(copy("dvf")["year"] + 2, 5, 24)
            self.assertNotIn("dvf", sync(folder, today, False, next_year))
            self.assertEqual(
                json.loads(file.read_text())["year"], copy("dvf")["year"] + 1
            )
            self.assertLess(deadline("dvf", today), today)

    def test_extra_sources(self):
        from check_france_cartes import sync, atomic
        from tempfile import TemporaryDirectory
        from pathlib import Path
        import france_extra as extra
        from contextlib import redirect_stdout, redirect_stderr
        import io

        def get(k):
            return json.loads((fc.ROOT / (k + ".json")).read_text())

        d = get("decile")
        now = bundle_date()

        def stable(k):
            return {**get(k), "fetched": now.isoformat()}

        with TemporaryDirectory() as tmp, redirect_stdout(
            io.StringIO()
        ), redirect_stderr(io.StringIO()):
            folder = Path(tmp)
            for k in ("dvf", "ircom", "filosofi", "insee"):
                atomic(folder / (k + ".json"), get(k))
            self.assertFalse(sync(folder, now, True, stable))
            before = {p.name: p.read_bytes() for p in folder.iterdir()}
            self.assertFalse(sync(folder, now, True, stable))
            self.assertEqual(before, {p.name: p.read_bytes() for p in folder.iterdir()})

            def damaged(k):
                value = stable(k)
                if k == "decile":
                    value["data"]["91"]["annual"] = 1
                if k == "loyer":
                    del value["weight"]["url"]
                if k == "evolution":
                    del value["data"]["91"]
                return value

            self.assertEqual(
                set(sync(folder, now, True, damaged)), {"decile", "loyer", "evolution"}
            )
            for k in ("decile", "loyer", "evolution"):
                self.assertEqual(
                    before[k + ".json"], (folder / (k + ".json")).read_bytes()
                )
            self.assertFalse(sync(folder, now, True, stable))
            self.assertEqual(before, {p.name: p.read_bytes() for p in folder.iterdir()})
        # Rotation pure de l’archive, sans inventer des transactions futures.
        h = get("evolution")
        y = h["year"]
        archive = h["series"]
        future = {str(i): archive[str(i)] for i in range(y - 4, y + 1)}
        future[str(y + 1)] = {
            **archive[str(y)],
            "year": y + 1,
            "url": archive[str(y)]["url"].replace(str(y) + ".txt", str(y + 1) + ".txt"),
        }
        rolled = extra.changes(future, y + 1)
        self.assertEqual(
            rolled["data"]["91"]["before"], archive[str(y - 4)]["data"]["91"]["median"]
        )
        with self.assertRaises((KeyError, ValueError)):
            extra.changes({}, y)
        with self.assertRaises(ValueError):
            extra.rent(
                b"INSEE_C;DEP;TYPPRED\n91001;91;inconnu\n", {}, {"91001": 100}, {}
            )
        with self.assertRaises(ValueError):
            fc.check(get("loyer"), {**get("loyer"), "data": {}})

    def test_population_gap(self):
        old = dict(year=2023, data={"01": dict(total=100, small=10)})
        new = dict(old, year=2025,
                   url="https://api.insee.fr/melodi/file/DS_POPULATIONS_REFERENCE/DS_POPULATIONS_REFERENCE_2025_CSV_FR",
                   sha256="432150e3124615268821e627de6a51ec9ae3dd6bf51e1da72c22350cc09accf5")
        self.assertEqual(fc.check(old, new), "Nouveau millésime")
        for change in (dict(sha256="0" * 64), dict(year=2026), dict(url=""),
                       dict(data={}), dict(data={"01": dict(total=120, small=10)})):
            with self.assertRaises(ValueError):
                fc.check(old, dict(new, **change))

    def test_calendar(self):
        self.assertIn("dvf", due(date(2027, 5, 22)))
        self.assertNotIn("dvf", due(date(2027, 3, 22)))
        self.assertIn("ircom", due(date(2027, 6, 22)))

    def test_outage(self):
        path = fc.ROOT / "dvf.json"
        old = path.read_bytes()
        with patch.object(fc, "download", side_effect=TimeoutError), self.assertRaises(
            TimeoutError
        ):
            fc.collect(2025)
        self.assertEqual(path.read_bytes(), old)

    def test_revision(self):
        path = fc.ROOT / "dvf.json"
        old = json.loads(path.read_text())
        new = json.loads(path.read_text())
        self.assertEqual(fc.check(old, new), "Identique")
        new["data"]["01"]["sha256"] = "a" * 64
        self.assertEqual(fc.check(old, new), "Révision")
        new["year"] += 1
        new["sha256"] = "b" * 64
        self.assertEqual(fc.check(old, new), "Nouveau millésime")
        new["data"]["01"]["Appartement"]["n"] = 0
        with self.assertRaises(ValueError):
            fc.check(old, new)

    def test_sales(self):
        header = b"header\n"

        def sale(i, lots=1, area=40, kind="Appartement", nature="Vente"):
            r = [""] * 40
            r[:5] = [str(i), f"2025-{i%12+1:02}-01", "1", nature, "100000"]
            r[12] = "01"
            r[28:32] = [str(lots), "2", kind, str(area)]
            return (",".join(r) + "\n").encode()

        raw = (
            header
            + b"".join(sale(i) for i in range(52))
            + sale(0)
            + sale(1, kind="Maison")
            + sale(52, 2)
            + sale(53, area=0)
            + sale(54, nature="Échange")
        )
        blob = gzip.compress(raw)
        with self.assertRaises(ValueError):
            fc.aggregate(blob, "01", 2025)
        with patch.object(fc, "SCHEMA", fc.hashlib.sha256(header).hexdigest()):
            result = fc.aggregate(blob, "01", 2025)
            self.assertEqual(result["Appartement"], dict(n=50, median=2500))
            self.assertEqual(
                result["excluded"], dict(multiligne=2, lots=1, invalide=1, horsChamp=1)
            )
            self.assertIsNone(
                fc.aggregate(gzip.compress(raw + sale(3)), "01", 2025)["Appartement"][
                    "median"
                ]
            )

            with patch.object(fc, "CODES", ["01"]):
                ordered = b"".join(sale(i) for i in range(50))
                for n in (49, 50):
                    data = fc.national(
                        gzip.compress(header + b"".join(sale(i) for i in range(n))),
                        2025,
                    )
                    self.assertEqual(
                        data["01"]["Appartement"]["median"], 2500 if n == 50 else None
                    )
                with self.assertRaises(ValueError):
                    fc.national(gzip.compress(header + ordered + sale(1)), 2025)
                with self.assertRaises(ValueError):
                    fc.national(gzip.compress(header + sale(1)), 2025)




class ArchiveDvfTest(unittest.TestCase):
    def test_unexplained_revision(self):
        prior = dict(year=2025, published="2026-10-20", sha256="a"*64)
        with patch.object(fc, "collect", return_value=dict(prior, sha256="b"*64)):
            with self.assertRaisesRegex(ValueError, "Révision DVF"):
                fc.latest("dvf", prior)

    def test_exact_catalogue(self):
        import gzip, hashlib
        body = gzip.compress(b'fixture')
        url = 'https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres-geolocalisees/edition/full-2025.csv.gz'
        proof = dict(url=url, filesize=len(body), checksum=dict(type='sha1', value=hashlib.sha1(body).hexdigest()))
        fc.validate_dvf_archive(proof, url, body)
        for candidate in (body[:-1], body[:-1]+bytes([body[-1]^1]), b'<html>'):
            with self.assertRaises(ValueError):
                fc.validate_dvf_archive(proof, url, candidate)
        with self.assertRaises(ValueError):
            fc.validate_dvf_archive(proof, url+'?other', body)


if __name__ == "__main__":
    unittest.main()

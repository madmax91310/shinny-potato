from check_france_cartes import due
from datetime import date
import gzip, json, unittest
from unittest.mock import patch
import france_collect as fc


class TestFrance(unittest.TestCase):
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
            today = date.fromisoformat(copy("dvf")["fetched"])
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


if __name__ == "__main__":
    unittest.main()

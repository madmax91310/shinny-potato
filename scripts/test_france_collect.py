from check_france_cartes import due
from datetime import date
import gzip, json, unittest
from unittest.mock import patch
import france_collect as fc


class TestFrance(unittest.TestCase):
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


if __name__ == "__main__":
    unittest.main()

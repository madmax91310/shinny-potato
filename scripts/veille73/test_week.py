"""Titres archivés du lot 1. Les scénarios de transport sont fictifs."""
import unittest
from pilot import STEP, initial, qualify, observe, run, coverage

T = 1800000000
EXPECTED = [
    ('cea13a2bbec264d24ba5398e', "Crédit Agricole : ce qui change pour le Plan d'épargne retraite (PER) Perspective", '2026-11-03', 'pédagogique'),
    ('f32f2607819735e76402782f', "Assurance vie, livret bancaire... Le prélèvement de 17% sur l'épargne « en déshérence » supprimé par les députés", '2026-11-02', 'pédagogique'),
    ('7c5a322d054377b56e75fecd', 'Baromètre 2026 Caisse d’Epargne - Association e-Enfance / 3018 sur le harcèlement et le cyberharcèlement des jeunes de 6 à 18 ans', '2026-10-29', 'ignoré'),
    ('7f1d57d59202a24c3ab94049', 'Amundi élargit sa gamme d’ETF actifs avec trois nouveaux ETF actifs actions', '2026-10-23', 'pédagogique'),
    ('9894b0d77dea6c396c847b06', 'Prêt de titres : Bourse Direct étend son service aux PEA !', '2026-10-12', 'pédagogique'),
]


class Week(unittest.TestCase):
    def test_archive(self):
        self.assertEqual(len(EXPECTED), 5)
        for key, title, pub, expected in EXPECTED:
            with self.subTest(key=key):
                row = dict(url=key, title=title, published=pub)
                self.assertEqual(qualify(row, "archive", T)["category"], expected)

    def test_brand(self):
        for title in ("Caisse d’Épargne lance son PEA", "Caisse d'Epargne et fiscalité du PER"):
            self.assertEqual(qualify(dict(title=title), "dila", T)["category"], "pédagogique")

    def test_ambiguous_revision(self):
        s = dict(initial(T, 7), mode="week")
        seed = dict(title="Ancien", url="a", published="2025-01-01")
        observe(s, "dila", [seed], T)
        item = dict(title="Fiscalité du PEA", url="b", published="2027-01-16")
        self.assertEqual(observe(s, "dila", [seed,item,item], T+86400)["duplicates"], 1)
        self.assertEqual(observe(s, "dila", [seed,dict(item,title="ETF et PEA")], T+86401)["ambiguous"], 1)
        self.assertEqual(len(s["cards"]), 1)
        self.assertTrue(s["cards"][0]["hook"])

    def test_last_absent(self):
        s = dict(initial(T, 7), mode="week")
        for i in range(27):
            def fake(src):
                return [dict(title="fixture", url="a", published="2025-01-01" +
                             ("T00:00:00Z" if src == "amf" else ""))]
            now = [T+i*STEP]
            def wait(n):
                now[0] += n
            run(lambda:s, lambda _:None, lambda:now[0], wait, fake, lambda:True)
        run(lambda:s, self.fail, lambda:T+28*STEP, self.fail, self.fail, lambda:True)
        result = coverage(s,T+28*STEP)
        self.assertEqual(result["amf"]["missed"],1)
        self.assertEqual(result["dila"]["missed"],0)

    def test_uncertain_next_slot(self):
        s = dict(initial(T, 7), mode="week")
        with self.assertRaises(RuntimeError):
            run(lambda:s, lambda _:None, lambda:T, self.fail_if_wait, self.crash, lambda:True)
        run(lambda:s, lambda _:None, lambda:T+STEP+61, self.fail_if_wait, self.fail, lambda:True)
        self.assertEqual(coverage(s,T+STEP+1800)["amf"]["uncertain"],1)

    @staticmethod
    def crash(_):
        raise RuntimeError()

    def fail_if_wait(self, seconds):
        self.assertEqual(seconds,0)

    def test_retry_after(self):
        from runner import fetch
        from urllib.error import HTTPError
        from unittest.mock import patch
        for header, limit in (("86400", T+86400), ("?", T+28*STEP)):
            s = dict(initial(T, 7), mode="week")
            with patch("runner.build_opener") as client, patch("runner.time.time", return_value=T):
                client.return_value.open.side_effect = HTTPError("", 429, "", {"Retry-After":header}, None)
                run(lambda:s, lambda _:None, lambda:T+STEP, self.fail_if_wait, fetch, lambda:True)
                self.assertEqual(s["attempts"][f"{T+STEP}/amf"]["retryUntil"], limit)
                run(lambda:s, lambda _:None, lambda:T+2*STEP, self.fail, self.fail, lambda:True)
                self.assertEqual(client.return_value.open.call_count, 1)

    def test_review(self):
        s = dict(initial(T, 7), mode="week")
        seed = dict(title="Ancien", url="a", published="2025-01-01")
        observe(s, "dila", [seed], T)
        item = dict(title="Procuration", url="b", published="2027-01-16")
        for i in range(2):
            observe(s, "dila", [dict(seed,title="Révision"),item], T+86400+i)
        self.assertEqual(len(s["reviews"]), 2)
        self.assertEqual(s["cards"], [])
        with self.assertRaises(ValueError):
            observe(s,"dila",[seed,dict(seed,published="2025-01-02")],T+86400)

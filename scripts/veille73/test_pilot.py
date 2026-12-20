import json
from copy import deepcopy
from datetime import datetime
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from pilot import STEP, initial, observe, qualify, report, run
from runner import Store, URLS, fetch, parse

START = int(datetime.fromisoformat("2026-12-13T17:43:18+00:00").timestamp())
TITLES = [
    "Tendances de l'activité des investisseurs particuliers par tranches d'âge et sexe - 2026",
    "Plan d'action « Femmes et investissement » l’AMF dévoile les résultats de ses études sur les freins et les leviers de l’investissement des femmes",
]


def row(title="ETF", url="a", published="2026-12-12T08:18:39Z"):
    return dict(title=title, url=url, published=published)


class Simulation(unittest.TestCase):
    def setUp(self):
        self.state = initial(START, 3)
        self.now, self.calls = START, []
        self.alive = True

    def commit(self, state):
        self.state = deepcopy(state)

    def sleep(self, seconds):
        self.now += seconds

    def fetch(self, source):
        self.calls.append((self.now, source))
        return [row(published="2026-12-12" if source == "dila" else "2026-12-12T08:00:00Z")]

    def cycle(self, offset, transport=None):
        self.now = START + offset
        run(lambda: deepcopy(self.state), self.commit, lambda: self.now,
            self.sleep, transport or self.fetch, lambda: self.alive)

    def test_replay(self):
        delays = [0, 288, 27, 9, 221, 229, 236, 244, None, 9, None, 148]
        for i, delay in enumerate(delays):
            if delay is not None:
                self.cycle(i * STEP + delay)
        self.assertEqual(report(self.state, START + 72 * 3600),
                         {"amf": {"ok": 10, "absent": 2}, "dila": {"ok": 2, "absent": 1}})
        e = self.state["attempts"][str(START + STEP * 2) + "/amf"]
        self.assertEqual(e["requested"] - e["triggered"], 261)
        self.assertEqual(len(self.calls), 12)

    def test_week(self):
        self.state = initial(START, 7)
        for i in range(28):
            for delay in (-40 if i % 2 else 350, 800):
                self.cycle(i * STEP + delay)
        self.cycle(28 * STEP)
        self.assertEqual(len(self.calls), 35)
        self.assertEqual(report(self.state, self.now), {"amf": {"ok": 28}, "dila": {"ok": 7}})
        for k, period in (("amf", STEP), ("dila", STEP*4)):
            times = [t for t, source in self.calls if source == k]
            self.assertTrue(all(b-a >= period for a, b in zip(times, times[1:])))
        self.assertEqual(self.state["cards"], [])

    def test_window_stop(self):
        self.cycle(1787)
        self.cycle(2 * STEP - 1 + 1789)
        self.cycle(12 * STEP)
        self.assertEqual(len(self.calls), 1)
        self.assertIn("interval", report(self.state, self.now)["dila"])
        self.alive = False
        self.cycle(3 * STEP)
        self.assertEqual(len(self.calls), 1)

    def test_restart_after_crash(self):
        def crash(source):
            self.fetch(source)
            raise RuntimeError()
        with self.assertRaises(RuntimeError):
            self.cycle(STEP, crash)
        self.cycle(STEP + 150)
        self.assertEqual(len(self.calls), 1)
        self.cycle(2 * STEP)
        self.assertEqual(len(self.calls), 2)
        self.assertEqual(self.state["cards"], [])

    def test_preserve(self):
        self.cycle(0)
        before = deepcopy(self.state["known"])
        for i, outcome in enumerate(["403", "429", "invalid", "invalid", "network"], 1):
            def bad(source):
                if outcome.isdigit():
                    raise ConnectionError(int(outcome))
                if outcome == "network":
                    raise TimeoutError()
                return [] if i == 3 else [row(url="rupture")]
            self.cycle(i * STEP, bad)
            self.assertEqual(self.state["known"], before)
            self.assertEqual(self.state["attempts"][f"{START+i*STEP}/amf"]["result"], outcome)

    def test_two_publications(self):
        self.cycle(0)
        rows = [row(t, str(i), "2026-12-15T08:" + stamp + "Z")
                for i, (t, stamp) in enumerate(zip(TITLES, ["18:39", "34:43"]))]
        batch = self.fetch("amf") + rows + rows[:1] + [row(url="archive")]
        result = observe(self.state, "amf", batch, START + STEP * 7)
        self.assertEqual((result["duplicates"], result["stock"], result["changed"]), (1, 1, 2))
        observe(self.state, "amf", batch, START + STEP * 9)
        a, b = self.state["cards"]
        self.assertNotEqual(a["url"], b["url"])
        self.assertEqual(a["group"], b["group"])
        self.assertEqual((a["category"], b["category"]), ("fort potentiel", "pédagogique"))
        self.assertIsNone(a["financialUrgency"])

    def test_unrelated_and_duplicate_links(self):
        self.cycle(0)
        batch = self.fetch("amf") + [row(t, str(i), "2026-12-15T08:18:39Z") for i, t in
                                   enumerate(["ETF en PEA", "ETF en compte-titres", "Attention aux arnaques"])]
        observe(self.state, "amf", batch, START + 7 * STEP)
        self.assertEqual(len(self.state["cards"]), 3)
        self.assertTrue(all(c["group"] is None for c in self.state["cards"]))
        before = deepcopy(self.state)
        with self.assertRaises(ValueError):
            observe(self.state, "amf", batch + [dict(batch[-1], title="Autre texte")], START + 8 * STEP)
        self.assertEqual(self.state, before)

    def test_blacklist_redated(self):
        title = "Listes noires des sociétés et sites non autorisés"
        original = row(title, "amf-list", "2026-12-08T16:05:25Z")
        observe(self.state, "amf", [original], START)
        new = dict(original, published="2026-12-14T11:19:57Z")
        counts = observe(self.state, "amf", [new], START + 86400)
        self.assertEqual(counts["unchanged"], 1)
        self.assertEqual(self.state["known"]["amf"]["amf-list"]["published"], original["published"])
        self.assertFalse(self.state["cards"])

    def test_topics(self):
        for title, expected in [("PEA", "pédagogique"), ("ETF", "pédagogique"),
                                ("Attention aux arnaques", "urgent"), ("Harcèlement", "ignoré"),
                                ("Retraites", "réserve éditoriale"), ("Procuration", "ignoré")]:
            card = qualify(row(title), "amf", START)
            self.assertEqual(card["category"], expected)
            self.assertIsNone(card.get("group"))
        tax = dict(row("Taxe foncière 2026", "tax", "2026-10-07"), modified="2026-09-22")
        for _ in range(2):
            self.assertEqual(observe(self.state, "dila", self.fetch("dila")+[tax], START)["ambiguous"], 1)
            self.assertNotIn("tax", self.state["known"]["dila"])

    def test_disabled(self):
        import runner
        with patch.dict("os.environ", {}, clear=True), patch("runner.fetch") as mock:
            with self.assertRaises(SystemExit):
                runner.main()
            mock.assert_not_called()

    def test_no_access_before_close_or_in_public_repo(self):
        import runner
        for now, private in ((runner.CLOSE, "true"), (runner.CLOSE+1, "false")):
            env = dict(PRIVATE=private, PILOT_MODE="probe", APPROVAL="ALLOW-probe")
            with patch.dict("os.environ", env, clear=True), patch("runner.time.time", return_value=now), patch("runner.Store") as store:
                with self.assertRaises(SystemExit):
                    runner.main()
                store.assert_not_called()

    def test_interrupted_wait(self):
        self.cycle(350)
        def stop(_):
            self.alive = False
        self.now = START + STEP
        run(lambda: deepcopy(self.state), self.commit, lambda: self.now, stop, self.fetch, lambda: self.alive)
        self.assertEqual(len(self.calls), 2)
        self.assertIsNone(self.state["attempts"][str(START + STEP) + "/amf"]["authorized"])

    def test_http_and_xml(self):
        with patch("runner.build_opener") as client:
            for code in (403, 429):
                client.return_value.open.side_effect = HTTPError("", code, "", {}, None)
                with self.assertRaises(ConnectionError):
                    fetch("amf")
            self.assertEqual(client.return_value.open.call_count, 2)
        for body in (b"", b"<html/>", b"<rss>", b"<!DOCTYPE rss><rss/>"):
            with self.assertRaises(ValueError):
                parse("amf", body, START, START)
        rss = f"""<rss><channel><link>{URLS['amf']}</link><item><title>ETF</title>
          <pubDate>Tue, 15 Dec 2026 08:18:39 +0000</pubDate>
          <link>https://www.amf-france.org/fr/x?q=1</link></item></channel></rss>"""
        self.assertEqual(parse("amf", rss.encode(), START, START)[0]["url"], "https://www.amf-france.org/fr/x")
        xml = b"""<IndexActualite xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:date>2026-12-13</dc:date><RefActualite LienPublication="A1" audience="Particuliers"
        datePremiereMiseEnLigne="2026-12-11"><Titre>PEA</Titre></RefActualite></IndexActualite>"""
        self.assertEqual(parse("dila", xml, START, START)[0]["title"], "PEA")

    def test_concurrent_clones_and_missing_state(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            def git(*args):
                subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)
            git("init", "--bare", "-b", "state-week", "repo")
            git("clone", "repo", "a")
            first = Store(root/"a", START, "week")
            with self.assertRaises(subprocess.CalledProcessError):
                first.load()
            first.file.write_text(json.dumps(dict(initial(START, 7), mode="week", armed=True)))
            first.git("add", "state.json")
            first.git("-c", "user.name=test", "-c", "user.email=test@localhost", "commit", "-m", "init")
            first.git("push", "origin", "HEAD")
            git("clone", "repo", "b")
            other = Store(root/"b", START, "week")
            stale = other.load()
            run(first.load, first.commit, lambda: START + STEP, self.sleep, self.fetch, lambda: True)
            with self.assertRaises(subprocess.CalledProcessError):
                run(lambda: stale, other.commit, lambda: START + STEP, self.sleep, self.fetch, lambda: True)
            self.assertEqual(len(self.calls), 1)
            git("clone", "repo", "c")
            restored = Store(root/"c", START, "week")
            run(restored.load, restored.commit, lambda: START + STEP + 10, self.sleep, self.fetch, lambda: True)
            self.assertEqual(len(self.calls), 1)
            broken = restored.load()
            broken["known"] = {}
            restored.commit(broken)
            with self.assertRaises(ValueError):
                run(restored.load, restored.commit, lambda: START + 2 * STEP, self.sleep, self.fetch, lambda: True)
            self.assertEqual(len(self.calls), 1)


if __name__ == "__main__":
    unittest.main()

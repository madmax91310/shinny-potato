"""Remote local, disques de runners jetables, aucun accès HTTP."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest
from unittest.mock import patch

from pilot import STEP, run, coverage
from prepare import prepare, workflow
from runner import Store, execute

T = 1800000000


class Storage(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.now = T
        self.calls = []
        self.git("init", "--bare", "-b", "state-week", "repo")
        self.a = self.clone("a")
        self.a.file.write_text(json.dumps(prepare("week", T)))
        self.a.git("add", "state.json")
        self.a.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-m", "init")
        self.a.git("push", "origin", "HEAD")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, stderr=subprocess.DEVNULL)

    def clone(self, name):
        self.git("clone", "--depth=2", (self.root/"repo").as_uri(), name)
        return Store(self.root/name, T, "week")

    def sleep(self, seconds):
        self.now += seconds

    def fake(self, source):
        persisted = json.loads(self.git("--git-dir=repo", "show", "HEAD:state.json"))
        self.assertEqual(persisted["attempts"][f"{T + (self.now - T) // STEP * STEP}/{source}"]["result"], "reserved")
        self.calls.append(source)
        return [dict(title="fixture", url="example", published="2026-12-01" + (
            "T00:00:00Z" if source == "amf" else ""))]

    def dispatch(self, store, command="week"):
        execute(store, command, lambda: self.now, self.sleep, self.fake)

    def test_explicit_and_reload(self):
        with self.assertRaises(ValueError):
            self.dispatch(self.a, "scheduled")
        self.dispatch(self.a)
        fresh = self.clone("b")
        self.assertEqual(fresh.load(), self.a.load())
        self.dispatch(fresh, "scheduled")
        with self.assertRaises(ValueError):
            self.dispatch(fresh)
        self.now = T + 28 * STEP
        self.dispatch(fresh, "scheduled")
        self.assertEqual(self.calls, ["amf", "dila"])
        self.assertEqual(coverage(fresh.load(), self.now)["amf"]["missed"], 27)

    def test_two_reservations(self):
        self.a.commit(dict(self.a.load(), armed=True))
        b = self.clone("b")
        barrier = Barrier(2)

        def compete(store):
            def save(state):
                if len(state["attempts"]) == 1 and not state["last"]:
                    barrier.wait(timeout=10)
                store.commit(state)
            try:
                run(store.load, save, lambda: self.now, self.sleep, self.fake, store.current)
            except subprocess.CalledProcessError:
                return False
            return True

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(compete, [self.a, b])), 1)
        self.assertEqual(self.calls, ["amf", "dila"])
        self.assertEqual(len(self.clone("c").load()["attempts"]), 2)

    def test_missing_corrupt_or_stale(self):
        stale = self.clone("b")
        self.a.commit(dict(self.a.load(), armed=True))
        with self.assertRaises(ValueError):
            self.dispatch(stale)
        self.a.file.write_text("{")
        self.a.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-am", "broken")
        self.a.git("push", "origin", "HEAD")
        with self.assertRaises(ValueError):
            self.dispatch(self.clone("c"), "scheduled")
        self.a.git("rm", "state.json")
        self.a.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-m", "lost")
        self.a.git("push", "origin", "HEAD")
        with self.assertRaises(subprocess.CalledProcessError):
            self.dispatch(self.clone("d"), "scheduled")
        self.assertFalse(self.calls)

    def interrupt(self, after):
        # Un autre clone pose STOP pendant la réservation ou pendant le GET fictif.
        commit = self.a.commit

        def save(state):
            event = state["attempts"].get(f"{T}/amf", {})
            if event.get("result") == ("ok" if after else "reserved"):
                b = self.clone("stop")
                (b.path/"STOP").touch()
                b.git("add", "STOP")
                b.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-m", "stop")
                b.git("push", "origin", "HEAD")
            commit(state)

        with patch.object(self.a, "commit", save), self.assertRaises(subprocess.CalledProcessError):
            self.dispatch(self.a)
        self.assertEqual(self.calls, ["amf"] if after else [])
        fresh = self.clone("fresh")
        self.assertFalse(fresh.current())
        event = fresh.load()["attempts"][f"{T}/amf"]
        self.assertEqual(event["result"], "reserved" if after else "deferred")
        self.assertEqual(coverage(fresh.load(), T+1800)["amf"]["uncertain"], int(after))
        with self.assertRaises(ValueError):
            self.dispatch(fresh, "scheduled")

    def test_before_request(self):
        self.interrupt(False)

    def test_result_write_conflict(self):
        self.interrupt(True)

    def test_uncertain_after_crash(self):
        with patch.object(self, "fake", side_effect=RuntimeError()), self.assertRaises(RuntimeError):
            self.dispatch(self.a)
        self.dispatch(self.clone("fresh"), "scheduled")
        self.assertEqual(self.calls, ["dila"])
        self.assertEqual(coverage(self.a.load(), T+1800)["amf"]["uncertain"], 1)

    def test_rollback(self):
        prior = deepcopy(self.a.load())
        self.dispatch(self.a)
        self.a.commit(prior)
        with self.assertRaises(ValueError):
            self.dispatch(self.clone("b"))

    def test_template(self):
        content = workflow(T)
        self.assertEqual(content.count("- cron:"), 28)
        for token in ("push:", "pull_request:", "upload-artifact", "actions/cache"):
            self.assertNotIn(token, content)

    def test_private_recipe_offline(self):
        from persistence import exercise
        self.git("init", "--bare", "-b", "state-fixture", "fiction")
        self.git("clone", "fiction", "writer")
        writer = Store(self.root/"writer", T, "fixture")
        writer.file.write_text(json.dumps(prepare("fixture", T)))
        writer.git("add", "state.json")
        writer.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-m", "init")
        writer.git("push", "origin", "HEAD")
        with patch("runner.fetch", side_effect=AssertionError):
            exercise(writer, "write")
            self.git("clone", "--depth=2", (self.root/"fiction").as_uri(), "reader")
            reader = Store(self.root/"reader", T, "fixture")
            head = reader.git("rev-parse", "HEAD")
            exercise(reader, "verify")
            self.assertEqual(reader.git("rev-parse", "HEAD"), head)

    def test_wait_depends_on_actual_trigger(self):
        for delay, expected in [(288.110, 260.441), (100, 72.331)]:
            s = self.a.load()
            s["last"]["amf"] = T + STEP + delay
            self.now = T + 2 * STEP + 27.669
            trigger = self.now
            run(lambda: s, lambda state: None, lambda: self.now, self.sleep, lambda _: [], lambda: True)
            self.assertAlmostEqual(self.now - trigger, expected, places=5)

    def test_suspend_only_unresolved_source(self):
        with patch.object(self, "fake", side_effect=RuntimeError()), self.assertRaises(RuntimeError):
            self.dispatch(self.a)
        self.now = T + 4 * STEP
        b = self.clone("reboot")
        self.dispatch(b, "scheduled")
        self.assertEqual(self.calls, ["dila"])
        self.assertEqual(b.load()["attempts"][f"{T}/amf"]["result"], "reserved")
        self.assertNotIn(f"{self.now}/amf", b.load()["attempts"])

    def test_pinned_probe_and_first_common_slot(self):
        from runner import verified_floor
        first = T - 86410
        self.git("clone", "repo", "probe")
        p = Store(self.root/"probe", first, "probe")
        p.git("checkout", "--orphan", "state-probe")
        p.file.write_text(json.dumps(prepare("probe", first)))
        p.git("add", "state.json")
        p.git("-c", "user.name=test", "-c", "user.email=t@localhost", "commit", "-m", "init")
        p.git("push", "origin", "HEAD")
        self.now = first
        execute(p, "probe", lambda:self.now, self.sleep, lambda src:[
            dict(title="fixture", url="example", published="2025-01-01" +
                 ("T00:00:00Z" if src == "amf" else ""))])
        trusted = p.git("rev-parse", "HEAD")
        for head, start in ((trusted,T-1), ("0"*40,T), ("",T)):
            with self.assertRaises(ValueError):
                verified_floor(p,head,start)
        self.assertEqual(verified_floor(p,trusted,T), {"amf":first, "dila":T-86400})
        self.now = T
        execute(self.a, "week", lambda:self.now, self.sleep, self.fake, p, trusted)
        self.assertEqual(len(self.a.load()["attempts"]),2)
        self.assertEqual(self.calls,["amf","dila"])
        p.git("push","origin",":refs/heads/state-probe")
        self.now = T+STEP
        with self.assertRaises(ValueError):
            execute(self.a,"scheduled",lambda:self.now,self.sleep,self.fail,p,trusted)

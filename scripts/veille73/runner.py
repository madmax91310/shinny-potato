"""Entrée privée, sans argument réseau ni cible configurable."""
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import json
import os
from pathlib import Path
import re
import subprocess
import time
import signal
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler
from uuid import uuid4
from xml.etree import ElementTree as XML

from pilot import digest, day, report, run, schedule, TIMEOUT, PERIOD, WINDOW, coverage

CLOSE = datetime.fromisoformat("2026-12-16T17:43:18.172+00:00").timestamp()
URLS = {
    "amf": "https://www.amf-france.org/fr/flux-rss/display/22",
    "dila": "https://lecomarquage.service-public.gouv.fr/actu/3.5/part/xml/actualites/index.xml",
}


def parse(source, raw, modified, now):
    if len(raw) > 1_000_000 or re.search(br"<!DOCTYPE|<!ENTITY|\x00", raw, re.I):
        raise ValueError("taille ou déclaration")
    try:
        tree = XML.fromstring(raw.decode("utf-8-sig"))
    except XML.ParseError as error:
        raise ValueError("xml") from error
    if not modified or modified > now:
        raise ValueError("date")
    rows = []
    if source == "amf":
        if tree.tag != "rss" or tree.findtext("channel/link") != URLS[source]:
            raise ValueError("canal")
        for item in tree.findall("channel/item"):
            link = item.findtext("link", "").split("?")[0]
            if not re.fullmatch(r"https://www\.amf-france\.org/fr/[\w/-]+", link):
                raise ValueError("lien")
            stamp = parsedate_to_datetime(item.findtext("pubDate", ""))
            if stamp.tzinfo is None:
                raise ValueError("date")
            title = item.findtext("title", "").strip()
            rev = digest(" ".join((title + "|" + item.findtext("description", "")).split()))
            rows.append(dict(title=title, url=link, revision=rev,
                             published=stamp.astimezone(timezone.utc).isoformat()))
    else:
        generated = tree.findtext(".//{http://purl.org/dc/elements/1.1/}date", "")[:10]
        if (tree.tag.split("}")[-1] != "IndexActualite" or generated != day(modified)
                or now - modified > 36 * 3600):
            raise ValueError("index")
        for item in tree.iterfind(".//{*}RefActualite"):
            ident = item.get("LienPublication", "")
            if not re.fullmatch(r"A\d+", ident) or item.get("audience") != "Particuliers":
                raise ValueError("notice")
            rows.append(dict(title=item.findtext("{*}Titre", "").strip(),
                             url="https://www.service-public.gouv.fr/particuliers/actualites/" + ident,
                             revision=digest(" ".join(" ".join(item.itertext()).split())),
                             published=item.attrib["datePremiereMiseEnLigne"], modified=item.get("dateMaj")))
    if not rows or any(not r["title"] for r in rows):
        raise ValueError("vide")
    return rows


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def timed_fetch(source):
    def expire(*_):
        raise TimeoutError()
    previous = signal.signal(signal.SIGALRM, expire)
    signal.alarm(TIMEOUT)
    try:
        return fetch(source)
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, previous)


def fetch(source):
    try:
        with build_opener(ProxyHandler({}), NoRedirect()).open(URLS[source], timeout=TIMEOUT) as response:
            if response.status != 200 or int(response.headers.get("Age", "0")) > PERIOD[source]:
                raise ValueError("cache ou statut")
            stamp = parsedate_to_datetime(response.headers.get("Last-Modified", ""))
            if stamp.tzinfo is None:
                raise ValueError("date sans fuseau")
            modified = stamp.timestamp()
            return parse(source, response.read(1_000_001), modified, time.time())
    except HTTPError as error:
        failed = ConnectionError(error.code)
        after = error.headers.get("Retry-After") if error.headers else None
        if after is not None or error.code in (403, 404, 429):
            failed.retry_until = None  # absence de délai fiable, suspension par source
            if after and error.code not in (403, 404):
                try:
                    if re.fullmatch(r"[0-9]{1,9}", after):
                        failed.retry_until = time.time() + int(after)
                    else:
                        stamp = parsedate_to_datetime(after)
                        if stamp.tzinfo:
                            failed.retry_until = stamp.timestamp()
                except (ValueError, TypeError, OverflowError):
                    pass
        raise failed from None


class Store:
    """Clone éphémère dédié. Le parent exact arbitre entre deux runners."""
    def __init__(self, path, start, mode):
        self.path, self.start, self.mode = path, start, mode
        self.file = path / "state.json"

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.path, stderr=subprocess.DEVNULL).decode().strip()

    def current(self):
        ref = "refs/heads/state-" + self.mode
        head = self.git("rev-parse", "HEAD")
        return (not os.path.lexists(self.path / "STOP")
                and self.git("ls-remote", "--refs", "origin", ref) == head + "\t" + ref)

    def load(self):
        if self.git("status", "--porcelain") or self.file.is_symlink():
            raise ValueError("état local")
        state = json.loads(self.git("show", "HEAD:state.json"))
        if (state["schema"] != 73 or state["start"] != self.start or state["days"] != 7
                or state["mode"] != self.mode or not state["attempts"].keys() <= schedule(state).keys()):
            raise ValueError("état inattendu")
        if type(state["armed"]) is not bool or not state["armed"] and any(
                state[k] for k in ("attempts", "known", "last", "cards")):
            raise ValueError("initialisation")
        if self.git("rev-list", "--parents", "-1", "HEAD").split()[1:]:
            prev = json.loads(self.git("show", "HEAD^:state.json"))
            for k in ("schema", "start", "mode", "days"):
                if prev[k] != state[k]:
                    raise ValueError("essai différent")
            if prev["armed"] and not state["armed"]:
                raise ValueError("réinitialisation")
            for key, event in prev["attempts"].items():
                curr = state["attempts"].get(key)
                if curr == event:
                    continue
                transitions = {"deferred": {"reserved", "window"},
                               "reserved": {"ok", "403", "429", "network", "invalid", "window"}}
                if not curr or curr["result"] not in transitions.get(event["result"], set()):
                    raise ValueError("historique altéré")
                if any(curr[k] != event[k] for k in ("planned", "triggered", "eligible")):
                    raise ValueError("réservation altérée")
            if state["cards"][:len(prev["cards"])] != prev["cards"]:
                raise ValueError("pistes perdues")
            for source, known in prev["known"].items():
                if any(state["known"].get(source, {}).get(k) != v for k, v in known.items()):
                    raise ValueError("référence écrasée")
        if not isinstance(state["cards"], list) or not isinstance(state["known"], dict):
            raise ValueError("format")
        for key, event in state["attempts"].items():
            slot, source = schedule(state)[key]
            if event["planned"] != slot or event["result"] not in (
                    "ok", "deferred", "reserved", "invalid", "network", "403", "429", "window", "interval"):
                raise ValueError("créneau")
            result = event["result"]
            if ((result in ("ok", "403", "429", "network", "invalid")) != ("requested" in event)
                    or ("requested" in event and not slot <= event["authorized"] <= event["requested"] < slot + WINDOW)
                    or result == "reserved" and event["authorized"] is None):
                raise ValueError("résultat incohérent")
            if event["authorized"] is not None and not slot <= event["authorized"] < slot + WINDOW:
                raise ValueError("autorisation")
        for source in PERIOD:
            events = [e for k, e in state["attempts"].items() if k.endswith("/" + source)]
            if any(e["result"] == "ok" for e in events) and not state["known"].get(source):
                raise ValueError("référence manquante")
            floor = max((e.get("requested", e["authorized"]) for e in events
                         if e["authorized"] is not None), default=0)
            if state["last"].get(source, 0) < floor:
                raise ValueError("intervalle manquant")
        return state

    def commit(self, state):
        branch = "refs/heads/state-" + self.mode
        parent = self.git("rev-parse", "HEAD")
        payload = json.dumps(state, ensure_ascii=False)
        if len(payload.encode()) > 2_000_000:
            raise ValueError("limite de stockage")
        self.file.write_text(payload)
        self.git("add", "state.json")
        self.git("-c", "user.name=pilot", "-c", "user.email=pilot@localhost", "commit", "-m", uuid4().hex)
        if self.git("rev-parse", "HEAD^") != parent:
            raise ValueError("parent")
        # Exiger exactement le parent lu, y compris si la branche a disparu.
        self.git("push", "--force-with-lease=" + branch + ":" + parent, "origin", "HEAD:" + branch)


def verified_floor(probe, trusted_head, start):
    """Référence privée immuable contrôlée avant chaque passage hebdomadaire."""
    if (probe.mode != "probe" or not re.fullmatch("[0-9a-f]{40}", trusted_head)
            or probe.git("rev-parse", "HEAD") != trusted_head or not probe.current()):
        raise ValueError("sonde non vérifiable")
    evidence = probe.load()
    expected = {f"{probe.start}/{src}" for src in PERIOD}
    if not evidence["armed"] or set(evidence["attempts"]) != expected:
        raise ValueError("sonde incomplète")
    for src, interval in PERIOD.items():
        event = evidence["attempts"][f"{probe.start}/{src}"]
        last = evidence["last"][src]
        if (event["result"] != "ok" or last != event["requested"]
                or not last <= event["finished"] <= start or start < last + interval):
            raise ValueError("sonde invalide ou départ prématuré")
    return dict(evidence["last"])


def execute(store, command, clock, sleep, transport, probe=None, trusted_head=""):
    state = store.load()
    now = clock()
    if command == "report" or now >= store.start + 7 * 86400:
        return
    if not store.current():
        raise ValueError("arrêt ou tête obsolète")
    floor = verified_floor(probe, trusted_head, store.start) if probe else {}
    if state["armed"] and any(state["last"].get(k, 0) < t for k, t in floor.items()):
        raise ValueError("historique incomplet")
    if command == store.mode:
        if state["armed"] or not store.start - 300 <= now < store.start + WINDOW:
            raise ValueError("départ hors fenêtre ou déjà enregistré")
        state["last"].update(floor)
        state["armed"] = True
        store.commit(state)
    elif command != "scheduled" or store.mode != "week" or not state["armed"]:
        raise ValueError("départ explicite requis")
    if store.mode == "probe" and clock() >= store.start + WINDOW:
        return
    def enabled():
        return store.current() and (not probe or probe.current())
    run(store.load, store.commit, clock, sleep, transport, enabled)


def main():
    env = os.environ
    mode = env.get("PILOT_MODE")
    if (mode not in ("probe", "week") or env.get("PRIVATE") != "true"
            or env.get("APPROVAL") != "ALLOW-" + mode or time.time() <= CLOSE):
        raise SystemExit("Désactivé")
    start = int(env["PILOT_START"])
    if start <= CLOSE:
        raise SystemExit("Départ interdit")
    store = Store(Path("ledger"), start, mode)
    if store.git("remote", "get-url", "origin") != "https://github.com/" + env["GITHUB_REPOSITORY"]:
        raise SystemExit("Dépôt inattendu")

    command = env.get("PILOT_COMMAND")
    if env.get("GITHUB_EVENT_NAME") != ("schedule" if command == "scheduled" else "workflow_dispatch"):
        raise SystemExit("événement interdit")
    probe = None
    if env.get("GITHUB_RUN_ATTEMPT") != "1":
        raise SystemExit("relance interdite")
    if mode == "week":
        probe = Store(Path("proof"), int(env["PROBE_START"]), "probe")
        if probe.git("remote", "get-url", "origin") != store.git("remote", "get-url", "origin"):
            raise SystemExit("sonde étrangère")
    execute(store, command, time.time, time.sleep, timed_fetch, probe, env.get("PROBE_HEAD", ""))
    state = store.load()
    summary = report(state, time.time()) if mode == "week" else {
        k.split("/")[1]: v["result"] for k, v in state["attempts"].items()}
    if mode == "week":
        summary["couverture"] = coverage(state, time.time())
        summary["absences_UTC"] = [datetime.fromtimestamp(t, timezone.utc).isoformat() + "/" + src
                                  for k, (t, src) in schedule(state).items()
                                  if k not in state["attempts"] and t + WINDOW <= time.time()]
        summary["pistes"] = len(state["cards"])
    with open(env["GITHUB_STEP_SUMMARY"], "a") as out:
        print("### Lectures par source\n", json.dumps(summary), file=out)


def guarded(task):
    # Ne pas laisser un message HTTP, une donnée distante ou un traceback dans Actions.
    try:
        task()
    except Exception:
        raise SystemExit("Exécution interrompue. Vérifier la branche privée et les réservations.") from None


if __name__ == "__main__":
    guarded(main)

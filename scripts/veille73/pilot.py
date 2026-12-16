"""Essai isolé. Temps UTC en secondes. Aucun transport de notification."""
from datetime import datetime, date
from zoneinfo import ZoneInfo
from hashlib import sha256
import re
import unicodedata

STEP = 21600
WINDOW = 1800
TIMEOUT = 12
PERIOD = {"amf": STEP, "dila": 4 * STEP}
PARIS = ZoneInfo("Europe/Paris")


def digest(value):
    return sha256(value.encode()).hexdigest()


def day(t):
    return datetime.fromtimestamp(t, PARIS).date().isoformat()


def plan(start, days):
    if days not in (3, 7):
        raise ValueError("durée")
    return [(start + i * STEP, source) for i in range(days * 4)
            for source, period in PERIOD.items() if i * STEP % period == 0]


def initial(start, days):
    return dict(schema=73, start=start, days=days, attempts={}, known={}, last={}, cards=[])


def qualify(row, source, now):
    """Une notice ne suffit jamais à établir une urgence financière."""
    title = unicodedata.normalize("NFKD", row["title"].lower()).encode("ascii", "ignore").decode()
    # La marque seule ne constitue pas un thème financier.
    title = re.sub(r"\bcaisses? d[\x27 ]?epargne\b", " ", title)
    group = None
    if source == "amf" and re.search(r"investisseurs particuliers.*age et sexe|femmes et investissement", title):
        group = "participation/" + row["published"][:10]
        if "investisseurs particuliers" in title:
            level, reason = "fort potentiel", "Étude de l’activité des particuliers"
            angle, hook = "Comparer les tranches d’âge", "Qui investit en Bourse selon l’AMF ?"
        else:
            level, reason = "pédagogique", "Freins à l’investissement"
            angle, hook = "Comprendre le premier investissement", "Qu’est-ce qui freine le passage à l’action ?"
    elif re.search(r"(?:mise en garde|alerte|attention).*?(?:arnaqu|fraud|escroquer|plateforme)|liste[s]? noire[s]?", title):
        level, reason = "urgent", "Risque de fraude à vérifier en priorité"
        angle, hook = "Vérifier le périmètre et la date", "Quels signaux vérifier avant de verser de l’argent ?"
    elif re.search(r"\b(etf|pea|trackers?|per|pee|ldds|lep)\b|assurance.vie|livret|courtage|compte.titres|ordre.*bourse|epargne (salariale|retraite)|credit immobilier|carte bancaire|paiement.*banque", title):
        level, reason = "pédagogique", "Produit ou service des particuliers"
        angle, hook = "Identifier les conditions concernées", "Qu’est-ce qui change pour les épargnants ?"
    elif re.search(r"epargn|investiss|fiscal|impot|retraite|arnaqu|fraud|escroquer", title):
        level, reason = "réserve éditoriale", "Impact direct à établir"
        angle, hook = "Rechercher une conséquence concrète", "Qui est concerné en France ?"
    else:
        return {"category": "ignoré", "reason": "Aucun lien identifié avec l’épargne"}
    return dict(source=source, **row, detected=now, category=level, reason=reason,
                financialUrgency=None, group=group, angle=angle, hook=hook,
                status="piste de lecture à valider")


def observe(state, source, rows, now):
    if not rows or len(rows) > 1000:
        raise ValueError("flux")
    old = state["known"].get(source, {})
    updated = old.copy()
    counts = dict(stock=0, ambiguous=0, duplicates=0, unchanged=0, changed=0, ignored=0)
    cards, seen, reviews = [], {}, []

    def review(reason):
        if state.get("mode") == "week":
            reviews.append(dict(source=source, url=key, published=published,
                                detected=now, title=row["title"], reason=reason))

    for row in rows:
        key, published = row["url"], row["published"]
        rev = row.get("revision") or digest(" ".join(row["title"].split()))
        if key in seen:
            if seen[key] != (rev, published, row.get("modified")):
                raise ValueError("identité contradictoire")
            counts["duplicates"] += 1
            continue
        seen[key] = (rev, published, row.get("modified"))
        dila = source == "dila"
        when = date.fromisoformat(published) if dila else datetime.fromisoformat(published)
        if not dila and when.tzinfo is None:
            raise ValueError("fuseau")
        modified = row.get("modified")
        if modified:
            date.fromisoformat(modified)
        future = published > day(now) if dila else when.timestamp() > now
        if future or modified and not published <= modified <= day(now):
            counts["ambiguous"] += 1
            review("date incohérente")
        elif key in old:
            if old[key]["revision"] != rev:
                review("révision à vérifier")
            counts["unchanged" if old[key]["revision"] == rev else "ambiguous"] += 1
        else:
            updated[key] = dict(revision=rev, published=published, modified=modified)
            archive = published <= day(state["start"]) if dila else when.timestamp() < state["start"]
            if not old or archive:
                counts["stock"] += 1
                continue
            counts["changed"] += 1
            card = qualify(row, source, now)
            if card["category"] == "ignoré":
                counts["ignored"] += 1
                review(card["reason"])
            else:
                cards.append(card)
    if not updated or old and not seen.keys() & old.keys():
        raise ValueError("rupture")
    state["known"][source] = updated
    state["cards"].extend(cards)
    if reviews:
        journal = state.setdefault("reviews", {})
        for item in reviews:
            journal.setdefault(digest(repr(tuple(item[k] for k in ("source", "url", "published", "title", "reason")))), item)
    return counts


def schedule(state):
    return {f"{t}/{source}": (t, source) for t, source in plan(state["start"], state["days"])}


def report(state, now):
    result = {}
    for key, (t, source) in schedule(state).items():
        outcome = state["attempts"].get(key, {}).get("result")
        if not outcome:
            outcome = "absent" if now >= t + WINDOW else "pending"
        totals = result.setdefault(source, {})
        totals[outcome] = totals.get(outcome, 0) + 1
    return result


def run(load, commit, clock, sleep, fetch, enabled):
    """commit remplace durablement la version lue ou échoue avant tout accès."""
    state = load()
    trigger = clock()
    for key, (t, source) in schedule(state).items():
        if not t - 300 <= trigger < t + WINDOW or key in state["attempts"]:
            continue
        # Une tentative privée non soldée suspend cette source, même au créneau
        # suivant. L'autre flux reste indépendant. Les replays sans mode gardent
        # la politique historique pour reproduire les résultats du témoin.
        if state.get("mode") in ("week", "probe") and any(
                k.endswith("/" + source) and e["result"] == "reserved"
                for k, e in state["attempts"].items()):
            continue
        end = min(t + WINDOW, state["start"] + state["days"] * 86400)
        if not enabled() or clock() >= end:
            return
        last = state["last"]
        blocked = max((e.get("retryUntil", 0) for k, e in state["attempts"].items()
                       if k.endswith("/" + source)), default=0)
        due = max(t, blocked, last.get(source, 0) + PERIOD[source], max(last.values(), default=0) + 10)
        event = dict(planned=t, triggered=trigger, eligible=due, authorized=None, result="deferred")
        state["attempts"][key] = event
        if due + TIMEOUT >= end:
            event["result"] = "interval"
            commit(state)
            continue
        commit(state)
        sleep(max(0, due - clock()))
        if not enabled():
            return
        now = clock()
        if now < due or now + TIMEOUT >= end:
            event["result"] = "window"
            commit(state)
            continue
        event.update(result="reserved", authorized=now)
        # Borne pessimiste même si le processus disparaît après la réservation.
        last[source] = min(end, now + 60)
        commit(state)
        if not enabled():
            return
        sent = clock()
        if not now <= sent < min(end - TIMEOUT, now + 60):
            event["result"] = "window"
        else:
            event["requested"] = sent
            try:
                rows = fetch(source)
                if clock() >= end:
                    raise TimeoutError()
                event["counts"] = observe(state, source, rows, clock())
                event["result"] = "ok"
            except ConnectionError as error:
                if hasattr(error, "retry_until"):
                    event["retryUntil"] = error.retry_until or state["start"] + state["days"] * 86400
                event["result"] = {403: "403", 429: "429"}.get(error.args[0], "network")
            except (TimeoutError, OSError):
                event["result"] = "network"
            except (ValueError, KeyError, TypeError):
                event["result"] = "invalid"
            last[source] = sent
        event["finished"] = clock()
        commit(state)


def coverage(state, now):
    """Le registre donne une borne basse des requêtes parties, jamais une estimation."""
    totals = {}
    for key, (t, source) in schedule(state).items():
        m = totals.setdefault(source, dict(expected=0, attempted=0, ok=0, missed=0,
                                           uncertain=0, pending=0, failed=0))
        m["expected"] += 1
        e = state["attempts"].get(key, {})
        if e.get("result") == "reserved":
            m["uncertain"] += 1
        elif "requested" in e:
            m["attempted"] += 1
            m["ok" if e["result"] == "ok" else "failed"] += 1
        elif now >= t + WINDOW or e.get("result") in ("interval", "window"):
            m["missed"] += 1
        else:
            m["pending"] += 1
    return totals

"""Recette privée entre deux runners, sans appel au transport HTTP."""
import os
from pathlib import Path
from pilot import run
from runner import Store, execute, CLOSE, guarded
import time

FIXED = 1800000000


def exercise(store, command):
    def fixture(source):
        return [dict(title="fixture", url="example", published="2026-12-01" + (
            "T00:00:00Z" if source == "amf" else ""))]

    if store.mode != "fixture" or store.start != FIXED or not store.current():
        raise ValueError("stockage de test requis")
    if command == "write":
        clock = [FIXED]

        def wait(seconds):
            clock[0] += seconds

        execute(store, "fixture", lambda: clock[0], wait, fixture)
    elif command != "verify":
        raise ValueError("commande")
    state = store.load()
    if (set(state["attempts"]) != {f"{FIXED}/amf", f"{FIXED}/dila"}
            or any(e["result"] != "ok" for e in state["attempts"].values())
            or any(set(state["known"][k]) != {"example"} for k in ("amf", "dila"))
            or state["cards"]):
        raise ValueError("recette incomplète")
    if command == "verify":
        def forbidden(*_):
            raise ValueError("doublon")
        run(store.load, forbidden, lambda: FIXED + 30, forbidden, forbidden, store.current)


def main():
    if (time.time() <= CLOSE or os.getenv("PRIVATE") != "true"
            or os.getenv("GITHUB_EVENT_NAME") != "workflow_dispatch"
            or os.getenv("APPROVAL") != "ALLOW-fixture"):
        raise SystemExit("désactivé")
    exercise(Store(Path("ledger"), FIXED, "fixture"), os.environ["COMMAND"])
    print("Recette fictive validée")


if __name__ == "__main__":
    guarded(main)

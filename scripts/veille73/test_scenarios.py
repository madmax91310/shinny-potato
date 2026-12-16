"""Simulations déterministes. Les réponses et le transport sont fictifs."""
from copy import deepcopy
from collections import Counter
import unittest

from pilot import STEP, initial, run, coverage

T = 1800000000
# Secondes arrondies depuis l’ouverture des créneaux de référence.
REFERENCE = [0, 288, 27, 9, 221, 229, 236, 244, None, 9, None, 148]


def simulate(case):
    legacy = case == "72h initial"
    witness = case.startswith("72h")
    offsets = REFERENCE if witness else [0] * 28
    state = initial(T, 3 if witness else 7)
    calls = Counter()
    enabled = True

    def save(snapshot):
        state.update(deepcopy(snapshot))

    def pause(seconds):
        nonlocal now, enabled
        now += seconds
        if case == "arrêt" and i == 7:
            enabled = False
        if case == "expiration" and i == 27:
            now = T + 28 * STEP

    def fetch(source):
        calls[i, source] += 1
        if i == 7:
            if case in ("403", "429"):
                raise ConnectionError(int(case))
            if case == "invalide":
                return []
            if case == "panne":
                raise InterruptedErrorAfterRead()
        return [dict(title="fixture", url="example", published="2026-12-01" + (
            "T00:00:00Z" if source == "amf" else ""))]

    for i, offset in enumerate(offsets):
        if offset is None or case == "absence" and i == 8:
            continue
        if case == "avance":
            offset = -120
        if i == 7 and case in ("retard", "arrêt"):
            offset = 1801 if case == "retard" else -100
        if i == 27 and case == "expiration":
            offset = -120
        now = T + i * STEP + offset
        if legacy and now < state["last"].get("amf", 0) + STEP - 60:
            # Ancienne protection, sans report. Ce créneau n'a que l'AMF.
            continue
        for _ in range(2 if case in ("double", "panne") else 1):
            try:
                run(lambda: deepcopy(state), save, lambda: now, pause, fetch, lambda: enabled)
            except InterruptedErrorAfterRead:
                pass
    results = coverage(state, T + len(offsets) * STEP)
    return (results["amf"]["ok"], results["dila"]["ok"], sum(calls.values()),
            sum(x["missed"] for x in results.values()), sum(x["uncertain"] for x in results.values()),
            sum(n-1 for n in calls.values()))


class InterruptedErrorAfterRead(Exception):
    pass


CASES = {
    "72h initial": (9, 2, 11, 4, 0, 0),
    "72h corrigé": (10, 2, 12, 3, 0, 0),
    "nominal": (28, 7, 35, 0, 0, 0),
    "avance": (28, 7, 35, 0, 0, 0),
    "retard": (27, 7, 34, 1, 0, 0),
    "absence": (27, 6, 33, 2, 0, 0),
    "double": (28, 7, 35, 0, 0, 0),
    "403": (27, 7, 35, 0, 0, 0),
    "429": (27, 7, 35, 0, 0, 0),
    "invalide": (27, 7, 35, 0, 0, 0),
    "arrêt": (7, 2, 9, 26, 0, 0),
    "expiration": (27, 7, 34, 1, 0, 0),
    "panne": (27, 7, 35, 0, 1, 0),
}


class Scenarios(unittest.TestCase):
    def test_matrix(self):
        for case, expected in CASES.items():
            with self.subTest(case=case):
                self.assertEqual(simulate(case), expected)


if __name__ == "__main__":
    for case in CASES:
        print(case, *simulate(case))

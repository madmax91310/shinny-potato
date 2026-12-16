"""Produit exclusivement du texte sur stdout, sans initialisation implicite."""
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from pilot import STEP, initial
from runner import CLOSE


def prepare(mode, start):
    if mode not in ("probe", "week", "fixture") or start <= CLOSE or type(start) is not int:
        raise ValueError("configuration")
    return dict(initial(start, 7), mode=mode, armed=False)


def workflow(start):
    # Le premier passage est manuel. Le 28e réveil ne fait que le bilan.
    prepare("week", start)
    if start % 60:
        raise ValueError("minute entière UTC")
    lines = []
    for i in range(1, 29):
        d = datetime.fromtimestamp(start + STEP * i, timezone.utc)
        lines.append(f"    - cron: '{d.minute} {d.hour} {d.day} {d.month} *'")
    template = Path(__file__).with_name("private.yml.example").read_text()
    return template.replace("  # WEEK_SCHEDULE", "  schedule:\n" + "\n".join(lines))


if __name__ == "__main__":
    mode, raw = sys.argv[1:]
    start = int(raw)
    print(workflow(start) if mode == "template" else json.dumps(prepare(mode, start)))

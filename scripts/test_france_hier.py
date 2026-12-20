"""Integration replay. Supply a capture directory as the sole argument."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile


def main():
    from collect_france_hier import SOURCES

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        output = root / "data.json"
        for name in [*SOURCES, "page", "headers"]:
            (root / name).write_bytes((Path(sys.argv[1]) / name).read_bytes())

        def replay(code=0):
            proc = subprocess.run(
                [
                    sys.executable,
                    str(Path(__file__).with_name("collect_france_hier.py")),
                    "--input",
                    tmp,
                    "--output",
                    output,
                ],
                capture_output=True,
                text=True,
            )
            assert proc.returncode == code, (proc.stdout, proc.stderr)
            return json.loads(output.read_text())

        baseline = replay()
        stamp = output.stat().st_mtime_ns
        assert replay() == baseline and output.stat().st_mtime_ns == stamp
        bread = root / "bread"
        raw = bread.read_bytes()
        bread.unlink()
        assert replay(1) == {
            **baseline,
            "bread": {**baseline["bread"], "warning": True},
        }
        assert json.loads(output.with_suffix(".previous").read_text()) == baseline
        for corrupt in [
            b"<bad",
            raw.replace(b"EUROS", b"FRF"),
            raw.replace(b'REF_AREA="FM"', b'REF_AREA="FE"'),
            raw.replace(b"2005-05", b"2005-04"),
        ]:
            bread.write_bytes(corrupt)
            assert replay(1)["bread"]["warning"]
        bread.write_bytes(raw)
        assert replay() == baseline
        ipc = root / "ipc"
        text = ipc.read_text()
        ipc.write_text(text.replace("Base 2025", "Base 2015"))
        assert replay(1)["ipc"]["warning"]
        ipc.write_text(text.replace("72.64", "72.65"))
        assert replay()["ipc"]["rows"]["ipc"]["values"]["2005"] == 72.65
        ipc.write_text(text)
        assert replay() == baseline
        print(
            "Rejeu, panne, corruption, monnaie, champ, lacune, base, révision et reprise OK"
        )


if __name__ == "__main__":
    main()

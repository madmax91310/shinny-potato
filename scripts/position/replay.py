"""Rejouer les quatre pages et le flux d'une collecte locale, hors réseau."""
from pathlib import Path
import tempfile
import subprocess
import json
import shutil
import sys
import os

with tempfile.TemporaryDirectory() as work:
    path = Path(work)
    inputs = path/'inputs'
    shutil.copytree(sys.argv[1],inputs)
    out = path/'data.json'
    def run(status):
        result = subprocess.run([sys.executable,Path(__file__).with_name('collect.py')],
            env=dict(os.environ,POSITION_OUT=str(out),POSITION_REPLAY=str(inputs),POSITION_CACHE=work))
        assert result.returncode==status
        return json.loads(out.read_text())
    original = run(0)
    stamp = out.stat().st_mtime_ns
    assert run(0)==original and out.stat().st_mtime_ns==stamp
    wage = inputs/'9087193'
    raw = wage.read_bytes()
    wage.unlink()
    for failure in ('absence','corruption'):
        expected = dict(original,S=dict(original['S'],warning=True))
        assert run(1)==expected
        wage.write_bytes(b'broken')
    wage.write_bytes(raw)
    assert run(0)==original
    print('Rejeu, conservation, alerte isolée et reprise OK')

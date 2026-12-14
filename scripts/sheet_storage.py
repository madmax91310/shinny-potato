"""Serialize the final comparison and replacement across local Linux collectors."""
import json
import os
from pathlib import Path
import tempfile


def replace_snapshot(path, previous, result):
    import fcntl
    directory = os.open(path.parent, os.O_RDONLY)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX)
        if (json.loads(path.read_text()) if path.exists() else {}) != previous:
            raise RuntimeError('Modification concurrente, relancer la collecte')
        with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as tmp:
            tmp.write(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + '\n')
        try:
            os.replace(tmp.name, path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    finally:
        os.close(directory)

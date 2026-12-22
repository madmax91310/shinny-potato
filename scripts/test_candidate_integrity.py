import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import check_candidate_integrity as check


class ColdRecovery(unittest.TestCase):
    def test_delta_and_digest_are_never_full_recovery(self):
        for lane in check.SCOPE:
            files = dict.fromkeys(check.scope(lane), 'a'*64)
            self.assertEqual(check.coverage(lane, files, 0, 0), ('octets conformes', []))
            self.assertEqual(check.coverage(lane, files, 1, 0)[0], 'incomplète')
            self.assertEqual(check.coverage(lane, files, 0, 1)[0], 'divergente')
            name = next(iter(files))
            del files[name]
            self.assertEqual(check.coverage(lane, files, 0, 0), ('incomplète', [name]))

    def test_isolated_archive_only(self):
        oid = 'a'*40
        name = 'src/data/automated-economic.json'
        raw = b'{"a":{"asOf":"2026-11-30","currency":"EUR","value":0}}'
        manifest = dict(schema=1, family='economic-data', status='quarantined', rules='b'*64,
                        source=dict(commit='c'*40, run='25'), hashes={name:hashlib.sha256(raw).hexdigest()})
        def git(command, mode, key):
            self.assertEqual(command, 'cat-file')
            self.assertTrue(key.startswith(oid+':'))
            data = json.dumps(manifest).encode() if key.endswith(':capture.json') else body
            if data is None:
                raise FileNotFoundError()
            return {'-s':str(len(data)).encode(), '-t':b'blob', 'blob':data}[mode]

        with tempfile.TemporaryDirectory() as root, patch.object(check, 'git', git):
            target = Path(root)/'cold'
            for body in [None, raw[:-1], raw.replace(b'EUR',b'USD')]:
                with self.assertRaises((ValueError, FileNotFoundError)):
                    check.unpack('economic-data', oid, target)
                self.assertFalse(target.exists())
            body = raw
            manifest['hashes']['src/data/automated-etf.json'] = manifest['hashes'][name]
            with self.assertRaises(ValueError):
                check.unpack('economic-data', oid, target)
            self.assertFalse(target.exists())
            del manifest['hashes']['src/data/automated-etf.json']
            self.assertEqual(check.unpack('economic-data', oid, target), (manifest['hashes'],0))
            self.assertEqual((target/name).read_bytes(), raw)
            with self.assertRaises(ValueError):
                check.unpack('economic-data', oid, target)

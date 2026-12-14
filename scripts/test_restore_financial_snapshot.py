import concurrent.futures
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import restore_financial_snapshot as recovery


class Restore(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.out = Path(tmp.name)/'offline'
        self.name = 'src/data/automated-economic.json'
        self.old = b'{"checkedAt":"2025-01-01"}'
        self.new = b'{"checkedAt":"2026-01-01"}'
        self.manifest = dict(schema=1, family='economic-data', status='quarantined',
            source=dict(commit='c'*40, run='1'), rules='a'*64,
            hashes={self.name:hashlib.sha256(self.old).hexdigest()})
        self.payload = self.target = self.old
        def get(sha, key):
            if key == 'capture.json':
                return json.dumps(self.manifest).encode()
            return self.payload if sha=='a'*40 else self.target
        for stub in (patch.object(recovery,'get',get), patch.object(recovery,'git',return_value=b'commit')):
            stub.start()
            self.addCleanup(stub.stop)

    def restore(self):
        return recovery.restore('economic-data','a'*40,'b'*40,self.out)

    def test_nav_only_publication_has_no_equity_batch(self):
        levels = 'src/data/anniversary-levels.json'
        files = {levels: self.old, 'equities.json': b'{}'}
        def run():
            self.manifest.update(family='publication', hashes={
                k: hashlib.sha256(v).hexdigest() for k, v in files.items()})
            def get(sha, key):
                if key == 'capture.json':
                    return json.dumps(self.manifest).encode()
                if sha == 'b'*40:
                    return self.target
                return files[key]
            with patch.object(recovery, 'get', get):
                return recovery.restore('publication', 'a'*40, 'b'*40, self.out)
        for key, raw in [(levels, b'{}'), ('equities.json', b'[]'),
                         ('equities.json', b'{'), ('withheld.json', b'{}')]:
            with patch.dict(files, {key: raw}), self.assertRaises(ValueError):
                run()
            self.assertFalse(self.out.exists())
        self.target = self.new
        self.assertEqual(run()['different'], [levels])
        self.assertFalse(self.out.exists())
        self.target = self.old
        self.assertEqual(list(run()['restored']), [levels])
        self.assertEqual((self.out/levels).read_bytes(), self.old)
        self.assertFalse((self.out/'equities.json').exists())

    def test_interrupted_and_racing(self):
        with patch.object(Path,'rename',side_effect=InterruptedError), self.assertRaises(InterruptedError):
            self.restore()
        self.assertFalse(self.out.exists())
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            jobs=[pool.submit(self.restore) for _ in range(2)]
        self.assertEqual(sum(f.exception() is None for f in jobs),1)
        self.assertEqual((self.out/self.name).read_bytes(), self.old)
        self.assertEqual(json.loads((self.out/'recovery.json').read_text())['status'],'historical-only')

    def test_corruption_and_newer_target(self):
        for self.payload in (self.old[:-1], self.new, b''):
            with self.assertRaisesRegex(ValueError,'Corrupt'):
                self.restore()
            self.assertFalse(self.out.exists())
        self.payload, self.target = self.old, self.new
        self.assertEqual(self.restore()['different'],[self.name])
        self.assertFalse(self.out.exists())
        self.payload=self.new
        self.manifest['hashes'][self.name]=hashlib.sha256(self.new).hexdigest()
        self.restore()
        self.assertEqual((self.out/self.name).read_bytes(),self.new)

    def test_missing_and_paths(self):
        with patch.object(recovery,'get',side_effect=FileNotFoundError), self.assertRaises(FileNotFoundError):
            self.restore()
        self.manifest['hashes']={'../out':'0'*64}
        with self.assertRaisesRegex(ValueError,'Unknown path'):
            self.restore()
        self.assertFalse(self.out.exists())

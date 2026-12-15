import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).with_name('archive_inventory.py').resolve()


class TestInventory(unittest.TestCase):
    def test_candidate_requires_preserved_copy(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location('archive_inventory', SCRIPT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        path, other = next(iter(module.PILOT.items()))
        row = dict(path=path, mode='100644', references=[], sha256='same')
        copies = {other: dict(row, path=other)}
        self.assertEqual(module.classify(row, copies)[0], 'candidat')
        self.assertEqual(module.classify(row, {})[0], 'à confirmer')
        for change in (dict(mode='120000'), dict(references=['test']), dict(sha256='different')):
            self.assertEqual(module.classify(row | change, copies)[0], 'à confirmer')
        doc = 'docs/investor-redesign-2026-11-16.md'
        refs = row | dict(references=[doc])
        copies[doc] = dict(blob='0c27d1741313c8a6279813e805c3ef07da7c7004')
        self.assertEqual(module.classify(refs, copies)[0], 'candidat')
        copies[doc]['blob'] = 'updated'
        self.assertEqual(module.classify(refs, copies)[0], 'à confirmer')
        protected = row | dict(path='reports/donnees-consolidees/preuve')
        self.assertEqual(module.classify(protected, copies)[0], 'indispensable')

    def test_snapshot(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            root.mkdir()

            def run(*cmd, check=True):
                return subprocess.run(cmd, cwd=root, capture_output=True, check=check)

            run('git', 'init')
            folder = root / 'reports' / 'été 2026'
            folder.mkdir(parents=True)
            for name in ('témoin 1.txt', 'copie', 'copie 2'):
                (folder / name).write_bytes(b'abc')
            (root / 'doc.md').write_text('reports/été 2026/témoin 1.txt')
            (root / 'lien').symlink_to('reports', target_is_directory=True)
            (root / 'boucle').symlink_to('.')
            run('git', 'add', '.')
            run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.org',
                'commit', '-m', 'fixture')
            (folder / 'copie').write_bytes(b'modified')
            (root / 'hors index').touch()
            linked = Path(tmp) / 'linked'
            run('git', 'worktree', 'add', '--detach', linked, 'HEAD')
            output = Path(tmp) / 'out.json'
            cmd = (sys.executable, SCRIPT)
            run(*cmd, output)
            audit = json.loads(output.read_text())
            self.assertEqual(len(audit['files']), 6)
            self.assertEqual(audit['duplicateBytes'], 6)
            self.assertEqual(audit['reportDuplicateBytes'], 6)
            self.assertEqual(audit['reportBytes'], 9)
            self.assertEqual(audit['trackedFiles'], 6)
            self.assertEqual(audit['top20'][0][1], 9)
            rows = {r['path']: r for r in audit['files']}
            self.assertEqual(rows['lien']['mode'], '120000')
            self.assertEqual(rows['lien']['sha256'], hashlib.sha256(b'reports').hexdigest())
            self.assertEqual(rows['reports/été 2026/témoin 1.txt']['references'], ['doc.md'])
            self.assertEqual(len(audit['duplicates'][hashlib.sha256(b'abc').hexdigest()]), 3)
            for target in (output, root / 'out', root / 'lien/out', linked / 'out'):
                self.assertNotEqual(run(*cmd, target, check=False).returncode, 0)
            self.assertFalse((folder.parent / 'out').exists())


if __name__ == '__main__':
    unittest.main()

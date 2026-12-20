import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from patrimoine_watch import DATASET, RESOURCE, update as collect


def update(directory, request):
    return collect(directory, request, lambda: 'à qualifier')


def fixture():
    return dict(id=DATASET, organization=dict(id='53ae7fb2a3a729709f56d4f0'),
                license='fr-lo', description='test', access_type='open',
                resources=[dict(id=RESOURCE, last_modified='2024-01-02',
                                url='http://www.hatvp.fr/livraison/merge/declarations.xml')])


class Watch(unittest.TestCase):
    def test_replay(self):
        with TemporaryDirectory() as tmp:
            directory = Path(tmp)
            path = directory / 'hatvp.json'
            original = update(directory, fixture)
            unavailable = collect(directory, fixture, lambda: 'XML indisponible')
            self.assertEqual(unavailable['metadata'], original['metadata'])
            self.assertEqual(update(directory, fixture), original)
            stamp = path.stat().st_mtime_ns
            self.assertEqual(update(directory, fixture), original)
            self.assertEqual(path.stat().st_mtime_ns, stamp)
            for request in [lambda: {} , lambda: int('corrompu'), lambda: self.offline()]:
                failed = update(directory, request)
                self.assertFalse(failed['export'])
                self.assertEqual(failed['metadata'], original['metadata'])
                self.assertEqual(update(directory, fixture), original)
            path.write_text('{')
            self.assertEqual(update(directory, fixture)['metadata']['sha256'], original['metadata']['sha256'])
            revised = update(directory, lambda: {**fixture(), 'description':'rectifié'})
            self.assertIn('rectification', revised['status'])
            for denied in [None, {**fixture(),'license':'incertaine'}, {**fixture(),'resources':[]}]:
                update(directory, fixture)
                self.assertNotIn('metadata',update(directory,lambda: denied))
                self.assertNotIn('sha256',path.read_text())

    def offline(self):
        raise TimeoutError()


if __name__ == '__main__':
    unittest.main()

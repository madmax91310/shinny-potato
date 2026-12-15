import unittest
from report_growth import measure


def tree(*paths):
    return {'truncated': False, 'tree': [
        dict(path=p, type='blob', sha='same', size=5) for p in paths]}


class ReportGrowth(unittest.TestCase):
    def test_existing_and_renamed(self):
        a = tree('reports/preuve', 'reports/archive')
        self.assertEqual(measure(a, tree('reports/preuve', 'reports/renommé'))['copies'], 0)

    def test_group_and_external_reference(self):
        a = tree('docs/source')
        b = tree('docs/source', 'reports/preuve 1', 'reports/preuve 2')
        self.assertEqual(measure(a, b), dict(delta=10, copies=2, duplicate_bytes=10, groups=['same']))
        self.assertEqual(measure(tree(), tree('reports/a', 'reports/b'))['copies'], 1)

    def test_collection_and_truncation(self):
        self.assertEqual(measure(tree(), tree('src/data/collecte'))['delta'], 0)
        self.assertEqual(measure(tree(), tree('reports/justificatif'))['copies'], 0)
        with self.assertRaises(ValueError):
            measure(tree(), dict(tree(), truncated=True))


if __name__ == '__main__':
    unittest.main()

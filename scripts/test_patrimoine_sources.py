import unittest
from copy import deepcopy

from patrimoine_sources import review


class Evidence(unittest.TestCase):
    def test_outage_and_recovery(self):
        report = {'ref': 'test', 'published': '2017-05-11', 'url': 'fixture', 'values': [12345]}
        entries = [{'id': 'test', 'name': 'Exemple', 'reports': [report]}]
        before = deepcopy(entries)

        def fetch(_):
            return 'Exemple XII. - Le passif 123,45 € XIII.'.encode()

        def outage(_):
            raise TimeoutError()

        for _ in range(2):
            self.assertEqual(review(entries, fetch), [])
        self.assertEqual(review(entries + entries, outage), ['test/test'])
        self.assertEqual(review(entries, lambda _: b'page de maintenance'), ['test/test'])
        self.assertEqual(review(entries, fetch), [])
        self.assertEqual(entries, before)

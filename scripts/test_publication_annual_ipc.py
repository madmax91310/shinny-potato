import json
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree as ET
from refresh_annual_ipc import PREFIX, SERIES, SCOPE, refresh


def fixture():
    root = ET.Element('DataSet')
    for key, (code, name) in SERIES.items():
        series = ET.SubElement(root, 'Series', **SCOPE, IDBANK=key, COICOP2018=code,
                               TITLE_FR=PREFIX+name, PRIX_CONSO='4007' if code == 'SO' else 'SO')
        for year in range(2010, 2016):
            ET.SubElement(series, 'Obs', TIME_PERIOD=str(year), OBS_VALUE=str(year-1910),
                          OBS_TYPE='A', OBS_STATUS='A', OBS_QUAL='DEF')
    return root


class AnnualIPC(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name)/'ipc.json'
        self.root = fixture()
        for series in self.root:
            series.remove(series[-1])
        self.assertTrue(refresh(self.path, 2014, self.download))
        self.old = self.path.read_bytes()

    def download(self):
        return ET.tostring(self.root)

    def test_wait_then_publish_once(self):
        self.assertFalse(refresh(self.path, 2014, self.download))
        self.assertFalse(refresh(self.path, 2015, self.download))
        self.root = fixture()
        self.root[0].remove(self.root[0][-1])
        self.assertFalse(refresh(self.path, 2015, self.download))
        self.root = fixture()
        self.root[0][-1].set('OBS_QUAL', 'P')
        self.assertFalse(refresh(self.path, 2015, self.download))
        self.assertEqual(self.old, self.path.read_bytes())
        self.root = fixture()
        self.assertTrue(refresh(self.path, 2015, self.download))
        self.assertTrue(all('2015' in s for s in json.loads(self.path.read_text()).values()))
        self.assertFalse(refresh(self.path, 2015, self.download))

    def test_reject(self):
        def outage():
            raise TimeoutError()
        for mutate in [lambda r: r.remove(r[0]), lambda r: r[0].set('BASIND','2030'),
                       lambda r: r[0].append(r[0][0]), lambda r: r[0][0].set('OBS_VALUE','0'),
                       lambda r: r[0].remove(r[0][1]), lambda r: r[0].set('REF_AREA','FM')]:
            self.root = fixture()
            mutate(self.root)
            with self.assertRaises(ValueError):
                refresh(self.path, 2015, self.download)
            self.assertEqual(self.old, self.path.read_bytes())
        for download, error in [(outage, TimeoutError), (lambda: b'bad', ET.ParseError)]:
            with self.assertRaises(error):
                refresh(self.path, 2015, download)
            self.assertEqual(self.old, self.path.read_bytes())

    def test_revision(self):
        self.root = fixture()
        self.root[0][0].set('OBS_VALUE','99')
        with self.assertRaises(ValueError):
            refresh(self.path, 2015, self.download)
        self.assertEqual(self.old, self.path.read_bytes())
        self.assertTrue(refresh(self.path, 2015, self.download, corrections=True))
        self.assertNotIn('2015', self.path.read_text())

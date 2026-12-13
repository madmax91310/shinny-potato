import io
import unittest
import zipfile

from check_france_sources import check, fingerprint, quarantine


def workbook(value):
    binary = io.BytesIO()
    with zipfile.ZipFile(binary, 'w') as archive:
        archive.writestr('xl/worksheets/sheet1.xml', '<v>'+value+'</v>')
    return binary.getvalue()


class SourceChanges(unittest.TestCase):
    def test_revision_and_unavailable_source_are_independent(self):
        def read(url):
            if url == 'missing':
                raise TimeoutError()
            return workbook('104')
        refs = {k: {'url': k} for k in ('ok.xlsx', 'revised.xlsx', 'missing')}
        baseline = {k: [k, fingerprint(k, workbook(v))] for k, v in [('ok.xlsx', '104'), ('revised.xlsx', '100')]}
        report = check(refs, baseline, read)
        self.assertEqual(report['missing']['status'], 'indisponible')
        self.assertEqual(report['ok.xlsx']['status'], 'stable')
        self.assertEqual(report['revised.xlsx']['status'], 'à revoir')
        self.assertEqual(set(quarantine(report, {'older': 'keep'})), {'revised.xlsx', 'older'})

    def test_definition_change(self):
        def html(label):
            return fingerprint('sheet', ('<main>'+'Observations '*40+label+' 12</main>').encode())
        self.assertNotEqual(html('ménages'), html('personnes'))
        with self.assertRaises(ValueError):
            fingerprint('data.pdf', b'error page')

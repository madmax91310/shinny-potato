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

    def test_scheduled_triage(self):
        from check_france_sources import holds, inspect_documents
        from france_proofs import signature, classify
        def body(word='ménages', value='14,2', year='2025'):
            return ('<main>'+'Observations '*40+word+' '+value+' % en '+year+'</main>').encode()
        def sign(raw):
            return signature('sheet', raw, {'E01':[14.2], 'E02':[30]})
        old = sign(body())
        self.assertEqual(classify(old, sign(body().replace(b'main', b'article'))), ('présentation', []))
        self.assertEqual(classify(old, sign(body('personnes')))[0], 'définition à vérifier')
        self.assertEqual(classify(old, sign(body(year='2026')))[1], [])
        report = inspect_documents({'K':{'url':'sheet'}}, {'K':['sheet','old']}, {'K':old},
            [dict(code=k, source='K', values=[n]) for k,n in [('E01',14.2),('E02',30)]],
            loader=lambda url:body(value='14,3'))
        self.assertEqual(set(holds(report, {'older':'keep'})), {'older','E01'})
        for url in ['new','missing']:
            def read(address):
                if address=='missing':
                    raise TimeoutError()
                return body()
            report=inspect_documents({'K':{'url':url}}, {'K':['sheet','old']},{'K':old},[], loader=read)
            self.assertEqual(report['K']['status'],'indisponible' if url=='missing' else 'nouvelle adresse à qualifier')
            self.assertFalse(holds(report, {}))

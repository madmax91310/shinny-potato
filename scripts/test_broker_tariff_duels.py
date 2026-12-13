import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

import broker_tariff_duels as terms
from broker_document_sources import SourceDocument
from broker_tariff_extensions import parse


class RenewalTest(unittest.TestCase):
    url = 'https://www.fortuneo.fr/files/tarifs_fortuneo.pdf'
    rule = next(r for r in terms.RULES if r.key == 'account')
    body = 'Droits de garde GRATUIT Frais de tenue de compte GRATUIT Frais de courtage'

    def test_section(self):
        def read(text, effect='2026-08-06'):
            return terms.qualify(self.rule, SourceDocument(text,self.url), '2026-12-13', effect, {'asOf':'2026-08-06'})
        first = read(self.body)
        self.assertEqual(first,read(self.body))
        edited = read('Nouvelle pagination '+self.body)
        self.assertEqual(first['clauseSha256'],edited['clauseSha256'])
        self.assertNotEqual(first['sha256'],edited['sha256'])
        for text in ['Erreur 200', self.body[:-12], self.body*2, self.body.replace('GRATUIT','5 €'),
                     self.body.replace('compte GRATUIT','compte GRATUIT si actif')]:
            with self.assertRaises(ValueError):read(text)
        for date in ['2027-01-01','2026-01-01']:
            with self.assertRaises(ValueError):read(self.body,date)

    def test_recovery(self):
        doc = SourceDocument(self.body,self.url)
        item = dict(sourceUrl=self.url,sha256=terms.digest(doc),asOf='2026-08-06',
                    duel={'account':dict(checkedAt='2026-12-04')})
        def unavailable(url):
            raise HTTPError(url,503,'Service unavailable',None,None)
        def run(fetch):
            return terms.renew({'fortuneo':item},'2026-12-13',fetch,{'fortuneo':self.url},['fortuneo'])
        with patch.object(terms,'RULES',(self.rule,)):
            self.assertIn('503',run(unavailable)['fortuneo.account'])
            self.assertEqual(item['duel']['account']['checkedAt'],'2026-12-04')
            changed = SourceDocument(self.body.replace('GRATUIT','10 €'),self.url)
            item['sha256'] = terms.digest(changed)
            self.assertIn('fortuneo.account',run(lambda url:changed))
            self.assertTrue(item['duel']['account']['suspended'])
            self.assertEqual(item['duel']['account']['checkedAt'],'2026-12-04')
            item['sha256'] = terms.digest(doc)
            self.assertFalse(run(lambda url:doc))
            self.assertNotIn('suspended',item['duel']['account'])
            self.assertEqual(item['duel']['account']['checkedAt'],'2026-12-13')

    def test_truncated_pdf(self):
        from collect_broker_tariffs import fetch_content
        with patch('collect_broker_tariffs.download',return_value=(b'%PDF-test',self.url)):
            with self.assertRaisesRegex(ValueError,'PDF incomplet'):
                fetch_content(self.url)

    def test_bd_layout(self):
        txt = (Path(__file__).parent/'fixtures/broker-tariffs/bd.txt').read_text()
        txt = txt.replace('MONTANT DE L’ORDRE','Montant de l’ordre').replace('inclus2','inclus')
        self.assertEqual(parse('bd',txt,'2026-12-13')['values']['fee3'],3.8)
        self.assertEqual(parse('bd',txt,'2026-12-13')['values']['buyMinimumPea'],80)
        for changed in [txt.replace('Entre 500','Entre 550'),txt.replace('1,90','1,99',1),txt.replace('198 €','199 €')]:
            with self.assertRaises(ValueError):parse('bd',changed,'2026-12-13')

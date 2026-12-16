import copy
import json
import pathlib
import unittest
from broker_profiles import parse
from broker_document_sources import SourceDocument
from broker_tariff_facts import GRIDS, PAGES, qualify, digest, renew_facts

ROOT = pathlib.Path(__file__).parent/'fixtures'
EXCERPTS = json.loads((ROOT/'broker-tariffs/x-20261216.json').read_text())
DAY = '2026-12-16'


def sample(broker,key):
    if broker=='bd' and key!='plan':
        doc=SourceDocument((ROOT/'broker-tariffs/bd.txt').read_text(),'https://www.boursedirect.fr/pdf/tarifs_bd.pdf')
        return doc,dict(sha256=digest(doc),sourceUrl=doc.source_url,asOf='2026-01-06')
    source = EXCERPTS.get(broker+'.'+key) or EXCERPTS[broker+'.grid']
    doc = SourceDocument(source['excerpt'],source['sourceUrl'])
    grid = dict(sourceUrl=doc.source_url,asOf=source['asOf'],sha256=digest(doc))
    if broker=='fortuneo':
        grid.update(values=dict(freeFee=0,threshold=500,rate=.35),
                    duel={'us':{'values':dict(rate=.2,minimum=20,thirdParty=30)}})
    return doc,grid


class Facts(unittest.TestCase):
    def test_scoped_documents_all_eight(self):
        for broker,key in [(b,k) for b,keys in GRIDS.items() for k in keys]+list(PAGES):
            with self.subTest(broker=broker,key=key):
                doc,grid=sample(broker,key)
                proof=qualify(broker,key,doc,grid,DAY)
                self.assertEqual(proof['reviewBy'],'2026-12-21')
                self.assertEqual(proof['sha256'],digest(doc))
                self.assertEqual(proof['clauseSha256'],digest(proof['statement']))
                self.assertEqual(proof['units'].keys(),proof['values'].keys())

    def test_wrong_column_and_future_grid(self):
        doc,grid=sample('fortuneo','usPlans')
        for change in (doc.replace('9,50 € pour un ordre inférieur ou égal à','9,50 € pour un ordre supérieur à'),
                       doc.replace('TARIF PROGRESS','TARIF CLASSIC'),
                       doc.replace(' '*30+'9,50 € pour un ordre','  9,50 € pour un ordre'),
                       doc.replace('0,20 % min.', '0,25 % min.')):
            self.assertNotEqual(doc,change)
            with self.assertRaises(ValueError):
                qualify('fortuneo','usPlans',SourceDocument(change,doc.source_url),dict(grid,sha256=digest(change)),DAY)
        with self.assertRaises(ValueError):
            qualify('fortuneo','usPlans',doc,dict(grid,asOf='2027-01-01'),DAY)

    def test_idempotence_change_loss_return_and_network(self):
        doc,grid=sample('saxo','transfer')
        records={'saxo':grid}
        def refresh(raw):
            grid.update(sha256=digest(raw))
            def fetch(url): return SourceDocument(raw,url)
            renew_facts(records,DAY,fetch,{'saxo':doc.source_url},['saxo'])
            return grid['facts']['transfer']
        initial=refresh(doc)
        stable=copy.deepcopy(records)
        self.assertEqual(initial,refresh(doc))
        self.assertEqual(records,stable)
        self.assertEqual(refresh(doc.replace('50 € par ligne','55 € par ligne'))['values']['fee'],55)
        self.assertIn('suspended',refresh('Transfert sortant de Compte-titres'))
        self.assertEqual(initial,refresh(doc))
        renew_facts(records,'2026-12-17',None,{},[])
        self.assertEqual(grid['facts']['transfer'],initial)

    def test_plan_conflict_and_recovery(self):
        docs={PAGES['bourso',key][0]:sample('bourso',key)[0] for key in ('plan','planFaq')}
        brokers={'bourso':{}}
        for change in (True,False):
            def fetch(url):
                doc=docs[url]
                return SourceDocument(doc.replace('0,59','0,69') if change and 'question' in url else doc,url)
            renew_facts(brokers,DAY,fetch,{},[])
            for key in ('plan','planFaq'):
                self.assertEqual('suspended' in brokers['bourso']['facts'][key],change)

    def test_error_page_and_empty_selection(self):
        doc,grid=sample('fortuneo','selection')
        for value in ('','<title>Forbidden</title>'+doc,doc.replace('FR0013346681','')):
            with self.assertRaises(ValueError):
                qualify('fortuneo','selection',SourceDocument(value,doc.source_url),grid,DAY)

    def test_xtb_legal_ceiling_not_subscription(self):
        raw={'xtbPea':'PEA Jeunes (18-25 ans) : 20 000 €.',
             'xtbComparison':(ROOT/'broker-profiles/xtbComparison.txt').read_text()}
        result=parse('xtb','jeune',raw,DAY)
        self.assertIs(result['available'],False)
        self.assertEqual(result['decisiveDocument'],'xtbComparison')
        raw['xtbPea']='XTB propose désormais un PEA Jeune.'
        with self.assertRaises(ValueError): parse('xtb','jeune',raw,DAY)

    def test_bd_cash_separate_accounts(self):
        raw={'bdCto':'Ouverture du compte-titres ordinaire.',
             'peaCashRules':'Le compte espèces du PEA fonctionne comme un compte de dépôt. Il n’est pas rémunéré.'}
        o=parse('bd','cash',raw,DAY)
        self.assertEqual(o['status'],'partiel')
        self.assertIsNone(o['available'])
        self.assertEqual(o['decisiveDocument'],'peaCashRules')
        raw['bdCto']='Les espèces du compte-titres ordinaire sont rémunérées.'
        self.assertIs(parse('bd','cash',raw,DAY)['available'],True)

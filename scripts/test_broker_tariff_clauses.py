import copy
from pathlib import Path
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from broker_document_sources import SourceDocument
from broker_tariff_clauses import RULES, renew_clauses
from broker_tariff_extensions import parse
from broker_tariff_facts import digest
from broker_profiles import parse as parse_profile
from collect_broker_tariffs import conditional_document, _public_bytes

DAY = '2026-12-16'


class ReviewedClauses(unittest.TestCase):
    def test_return_and_ambiguity(self):
        grid = {'sourceUrl': 'grid', 'checkedAt': DAY}
        clause = RULES['ibkr']['frVenues']['clause']
        def run(body):
            grid['sha256'] = digest(body)
            renew_clauses({'ibkr':grid}, DAY, lambda url:SourceDocument(body,url),
                          {'ibkr':'grid'}, ['ibkr'])
            return grid['facts']['frVenues']
        first = copy.deepcopy(run(clause))
        self.assertEqual(first,run(clause))
        self.assertIn('suspended',run(clause+clause))
        self.assertIn('suspended',run(''))
        self.assertEqual(first,run(clause))

    def test_reviewed_bourso_names(self):
        for name in ['Amundi', 'Amundi Investment Solutions']:
            row = '0 € à l’achat 0 € à la vente ETF '+name+' Oui Vide'
            def check(text):
                return parse_profile('bourso','boursomarkets',{'boursoMarkets':text},DAY)
            self.assertTrue(check(row)['available'])
            for changed in [row+row,row.replace('Oui Vide','Vide Oui'),row.replace('Oui Vide','Oui Oui')]:
                with self.assertRaises(ValueError):
                    check(changed)

    def test_bourse_direct_titles(self):
        text = (Path(__file__).parent/'fixtures/broker-tariffs/bd.txt').read_text()
        variant = text.replace('BOURSES ETRANGÈRES','BOURSES ÉTRANGÈRES').replace('VIREMENTS ET TRANSFERTS','VIREMENTS & TRANSFERTS')
        data = parse('bd',variant,DAY)
        self.assertEqual(set(data['fields']),{'garde','change','sortant'})
        self.assertEqual(digest(variant),data['sha256'])
        with self.assertRaises(ValueError):
            parse('bd', variant.replace('sauf autres marchés','tous marchés'), DAY)

    def test_independent_bourse_direct_components(self):
        text = (Path(__file__).parent/'fixtures/broker-tariffs/bd.txt').read_text()
        text = text.replace('VIREMENTS ET TRANSFERTS','').replace('BOURSES ETRANGÈRES','').replace('NEW YORK (NYSE et NASDAQ)','NEW YORK  (NYSE et NASDAQ)')
        for removed,field in [('Facturée trimestriellement','garde'),('sauf autres marchés','change'),('plafonné à 150 €','sortant')]:
            errors={}
            result=parse('bd',text.replace(removed,'...'),DAY,field_errors=errors)
            self.assertEqual(list(errors),[field])
            self.assertEqual(result['values']['fee0'],.99)
            self.assertEqual(set(result['fields']),{'garde','change','sortant'}-{field})

    def test_conditional_revalidation_no_offline_success(self):
        url = 'https://example.org/official'
        with patch.dict(_public_bytes,{},clear=True),patch('collect_broker_tariffs.download') as get:
            get.return_value=(b'body',dict(url=url,headers={'ETag':'"abc"'}))
            self.assertEqual(conditional_document(url,None),(b'body',url))
            get.side_effect=HTTPError(url,304,'Not Modified',{},None)
            self.assertEqual(conditional_document(url,None),(b'body',url))
            self.assertEqual(get.call_args.kwargs['headers']['If-None-Match'],'"abc"')
            get.side_effect=HTTPError(url,503,'Unavailable',{},None)
            with self.assertRaises(HTTPError):
                conditional_document(url,None)

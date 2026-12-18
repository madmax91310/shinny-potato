import copy
import datetime as dt
import hashlib
import json
import unittest
from urllib.error import HTTPError

import test_dca_complete_realestate as fixture
from collect_dca_complete_holdings import collect_blackrock_complete
from recover_index_books import recover


class IndexBooks(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 18, tzinfo=dt.timezone.utc)
        self.body = fixture.CompleteRealEstate().body()
        self.body.update(productId=315592, currencyCode='USD')
        self.item = dict(isin='IE00BMG6Z448', benchmark='Exact', currency='USD',
                         dates=['2026-12-16'], external='2026-12-15')
        components = self.body['componentsByNameMap']
        self.facts = components['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']
        self.facts.update(isin={'value':self.item['isin']}, assetClass={'value':'Equity'},
                          indexSeriesName={'value':'Exact'})
        self.points = components['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
        self.points.update(asOfDate={'value':20261216}, sectorName={'value':['Technology','Other']},
                           holdingPercent={'value':[99.64996,0.00004]})

    def collect(self):
        config = dict(self.item, url='https://www.blackrock.com/?portfolioId=315592')
        return collect_blackrock_complete(config,self.now,lambda *args:json.dumps(self.body))[0]

    def test_exact_other_and_serialization(self):
        book = json.loads(json.dumps(self.collect()))
        facts = book['compositionFacts']
        self.assertEqual(facts['sectors']['rows'][-1],dict(name='Non classé',weightPct=.00004))
        for key in ('countries','sectors'):
            block = facts[key]
            self.assertAlmostEqual(sum(r['weightPct'] for r in block['rows']),99.65)
            self.assertEqual(block['sha256'],hashlib.sha256(json.dumps(self.body).encode()).hexdigest())
            for field in ('subjectIsin','productId','currency','basis','asOf','sourceUrl','sha256'):
                self.assertEqual(block[field],book[field])
        for key in ('countryOfRisk','sectorName'):
            for value in (None,'','-','Unknown',' Unknown ','other'):
                with self.subTest(key=key,value=value):
                    previous = self.points[key]['value'][1]
                    self.points[key]['value'][1] = value
                    self.assertNotIn('compositionFacts',self.collect())
                    self.points[key]['value'][1] = previous
        self.facts['isin']['value'] = self.item['isin'] = 'IE00B0M63284'
        self.assertNotIn('compositionFacts',self.collect())

    def test_distinct_caps(self):
        for weight,allowed in [(40,True),(40.1,False),(40.5,False)]:
            self.points['holdingPercent']['value'] = [60,weight]
            self.assertEqual('compositionFacts' in self.collect(),allowed)
        for weight in (40.50001,float('nan'),-1,10):
            self.points['holdingPercent']['value'] = [60,weight]
            with self.assertRaises(ValueError):
                self.collect()

    def test_dated_response_and_failures(self):
        for change in ('ok','date','product','currency','share','partial','empty','429','offline'):
            dated = copy.deepcopy(self.body)
            p = dated['componentsByNameMap']['holdings']['containersByNameMap']['all']['dataPointsByNameMap']
            if change == 'date': p['asOfDate']['value'] = 20261215
            if change == 'product': dated['productId'] += 1
            if change == 'currency': dated['currencyCode'] = 'EUR'
            if change == 'share':
                dated['componentsByNameMap']['keyFundFacts']['containersByNameMap']['default']['dataPointsByNameMap']['isin']['value'] = 'wrong'
            if change == 'partial': p['holdingPercent']['value'].pop()
            if change == 'empty': p.clear()
            calls = []
            def fetch(url,*args):
                calls.append(url)
                if change == '429': raise HTTPError(url,429,'rate limited',{},None)
                if change == 'offline': raise TimeoutError('offline')
                return json.dumps(dated if 'asOfDate=' in url else self.body)
            result = recover([self.item],self.now,fetch)[self.item['isin']]
            self.assertLessEqual(len(calls),2)
            self.assertEqual('error' in result,change != 'ok')
            if change == 'ok':
                self.assertIn('asOfDate=20261216',calls[-1])
                self.assertEqual(result['2026-12-16']['asOf'],'2026-12-16')


class DirectDwsPortfolio(unittest.TestCase):
    def test_missing_index_cannot_certify_a_proxy(self):
        from collect_dws_etf import parse_product
        share = {'isin': 'LU0274209237', 'currency': 'USD'}
        facts = {'ISIN': share['isin'], 'Share class currency': 'USD', 'UCITS compliant': True,
                 'Fund all-in fee (TER)': '0.12%', 'Investment methodology': 'Direct Replication (physically)'}
        def parse(portfolio_only=True):
            sections = {'keyFacts': [dict(key=k, value=v) for k,v in facts.items()]}
            return parse_product({'pdpResult': {'pageSections': sections}}, share, None,
                                 portfolio_only=portfolio_only)
        self.assertEqual(parse(), {'replication': 'Direct Replication (physically)'})
        with self.assertRaises(KeyError):
            parse(False)
        for key, wrong in [('ISIN', 'XX'), ('Share class currency', 'EUR'),
                           ('Investment methodology', 'Synthetic'), ('UCITS compliant', False)]:
            old = facts[key]
            facts[key] = wrong
            with self.assertRaises(ValueError):
                parse()
            facts[key] = old

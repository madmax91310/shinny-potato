import copy
import datetime as dt
import hashlib
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch
from collect_insurance import collect, parse_contract, parse_fund, refresh, validate, qualify_vie_guarantees, vie_notice_url, qualify_avenir_plus, contract_url, AVENIR_PLUS_FEES, VERTESSIMA_NOTICE
TODAY=dt.date(2026,10,10)
ROOT=pathlib.Path(__file__).resolve().parents[1]
VIE_RECEIPT=json.loads((ROOT/'scripts/fixtures/linxea-vie-current-20261122.json').read_text())

class InsuranceTests(unittest.TestCase):
    def test_exact_vie_source_transition_preserves_history_and_waits_for_first_return(self):
        fixture=VIE_RECEIPT
        today=dt.date.fromisoformat(fixture['sourceCheckedAt'])
        old=fixture['legacyRecord']
        contract=contract_url('linxea-vie')
        page=contract+'supports-disponibles-sur-linxea-vie/fonds-euro/'
        docs={contract:fixture['contractHtml'], page:fixture['fundsHtml'],
              vie_notice_url(fixture['contractHtml']):fixture['contractNotice'],
              VERTESSIMA_NOTICE:fixture['fundNotice']}
        empty={**old,'euroFunds':[]}
        stamp=dt.datetime.combine(today,dt.time(10),dt.timezone.utc)
        times=iter((stamp,stamp+dt.timedelta(seconds=2)))
        with patch('collect_insurance.fetch',side_effect=lambda url:docs[url].encode()), \
             patch('collect_insurance.parse_contract',return_value=empty), \
             patch('collect_insurance.pdf_text',side_effect=lambda data,**_:data.decode()):
            result,observations=refresh({'records':[old]},{'linxea-vie':lambda day:collect('linxea-vie',day)},today,clock=lambda:next(times))
        self.assertEqual(observations[0]['status'],'success')
        self.assertEqual(observations[0]['attemptedAt'],stamp.isoformat())
        self.assertEqual(observations[0]['checkedAt'],(stamp+dt.timedelta(seconds=2)).isoformat())
        self.assertNotIn('asOf',observations[0])
        from producer_report_contract import finish
        from producer_report_plans import build_plan
        from publish_automation_status import read_report
        plan={**build_plan('collect_insurance',[]),'producer':'collect_insurance',
              'reportStem':'insurance-observation','declaredAt':stamp.isoformat(),
              'nonce':'isolated-test'}
        plan['sha256']=hashlib.sha256(json.dumps(plan,sort_keys=True).encode()).hexdigest()
        with tempfile.TemporaryDirectory() as tmp:
            path=pathlib.Path(tmp)/'insurance-observation.json'
            path.write_text(json.dumps(finish({'observations':observations},plan)))
            successes=read_report(path,'update-insurance.yml')['successes']
        proof=next(row for row in successes if row['id']=='linxea-vie')
        self.assertTrue(proof['verifiedInAttempt'])
        self.assertEqual(proof['checkedAt'],observations[0]['checkedAt'])
        self.assertEqual(proof['sourceUrls'],[contract])
        record=result['records'][0]
        netissima,vertessima=record['euroFunds']
        self.assertEqual(netissima['years'][-1],{'year':2025,'return':3.0})
        self.assertEqual(netissima['years'][0]['condition'],'selon la part en unités de compte détenue')
        eurossima=next(f for f in old['euroFunds'] if f['name']=='Eurossima')
        self.assertEqual(record['archivedEuroFunds'],[{**eurossima,'lastQualifiedAt':old['checkedAt']}])
        self.assertEqual(vertessima['guarantee'],99.25)
        self.assertEqual(vertessima['publication'],{'latestPublishedYear':None,'expectedYear':2026,'awaitingPublication':True})
        self.assertEqual(vertessima['years'],[])
        self.assertIsNone(vertessima['asOf'])
        with self.assertRaises(ValueError):validate(copy.deepcopy(record),dt.date(2027,7,1))
        renewed_document=copy.deepcopy(record)
        renewed_document['euroFunds'][1]['fundEvidence']['documentDate']='2027-06-01'
        retained,events=refresh(result,{'linxea-vie':lambda _:renewed_document},dt.date(2027,7,1))
        self.assertEqual(events[0]['status'],'failure','A new KID never defers the missing annual return')
        self.assertIn('attemptedAt',events[0])
        self.assertNotIn('checkedAt',events[0])
        self.assertEqual(retained,result)
        without_closure=copy.deepcopy(record);without_closure.pop('eurossimaClosure')
        self.assertEqual(refresh({'records':[old]},{'linxea-vie':lambda _:without_closure},today)[0],{'records':[old]})

    def test_successor_is_archived_without_refreshing_old_terms(self):
        html = '<link rel="canonical" href="https://www.linxea.com/assurance-vie/linxea-avenir-2/"><section><h1>Linxea Avenir 2+</h1><p>Successeur de Linxea Avenir 2, le contrat idéal</p></section><p>géré par Suravenir</p>'
        previous = self.previous()
        old = next(r for r in previous['records'] if r['id'] == 'linxea-avenir-2')
        result, observations = refresh(previous, {'linxea-avenir-2': lambda day: parse_contract(html, 'linxea-avenir-2', day)}, TODAY)
        archived = next(r for r in result['records'] if r['id'] == old['id'])
        self.assertEqual(observations[0]['status'], 'superseded')
        self.assertEqual(archived['availability']['successorName'], 'Linxea Avenir 2+')
        self.assertEqual({k:v for k,v in archived.items() if k != 'availability'}, {k:v for k,v in old.items() if k != 'availability'})
        for bad in [html.replace('Successeur de Linxea Avenir 2,', ''), html.replace('Suravenir', 'Autre'), html.replace('Linxea Avenir 2+', 'Autre contrat')]:
            retained, observations = refresh(previous, {'linxea-avenir-2': lambda day: parse_contract(bad, 'linxea-avenir-2', day)}, TODAY)
            self.assertEqual(observations[0]['status'], 'failure')
            self.assertEqual(retained, previous)

    def test_avenir_plus_exact_identity_and_tariff_proof(self):
        html = self.contract().replace('Linxea Spirit 2', 'Linxea Avenir 2+').replace('Spirica', 'Suravenir').replace('Transactions ETF</td>', 'Transactions ETF*</td>')
        record = parse_contract(html, 'linxea-avenir-2-plus', TODAY)
        self.assertEqual(record['sourceUrl'], contract_url('linxea-avenir-2'))
        notice = """Les frais du contrat LINXEA AVENIR 2+ Contrat d'assurance-vie de type multisupport n°2284
        Montant minimal de versement initial 500.00 € Support unités de compte 0.50 % frais maximal
        Frais sur versement 0.00 % Frais d'arbitrage Proportionnels ou forfaitaires 0.00 %
        Document mis à jour le 07/10/2026."""
        qualify_avenir_plus(record, notice, AVENIR_PLUS_FEES, TODAY)
        self.assertEqual(record['contractEvidence']['contractNumber'], '2284')
        for bad in [notice.replace('2+', '2'), notice.replace('2284', '0000'), notice.replace('0.50', '0.60'), notice.replace('07/10/2026', '07/10/2027')]:
            with self.assertRaises(ValueError): qualify_avenir_plus(record, bad, AVENIR_PLUS_FEES, TODAY)
        with self.assertRaises(ValueError): parse_contract(html.replace('2+', '2'), 'linxea-avenir-2-plus', TODAY)
        with self.assertRaises(ValueError): parse_fund('Fonctionnement des Fonds euros de Linxea Avenir 2', 'linxea-avenir-2-plus', 'Suravenir Opportunités 2', 'Suravenir Opportunités 2', contract_url('linxea-avenir-2'), TODAY)

    def test_vie_current_notice_wording(self):
        notice = (ROOT/'scripts/fixtures/linxea-vie-essential.txt').read_text()
        notice = notice.replace('fonds en euros', 'support(s) en euros', 1).replace('du contrat libellée', "de l'adhésion libellée")
        record = copy.deepcopy(next(r for r in self.previous()['records'] if r['id']=='linxea-vie'))
        qualify_vie_guarantees(record, notice, 'https://www.linxea.com/document/conditions-generales-linxea-vie/')
        self.assertEqual([f['guarantee'] for f in record['euroFunds']], [99.25, 99.25])

    def test_conditional_ceiling_bounds_and_allocation_must_agree(self):
        record=copy.deepcopy(next(r for r in self.previous()['records'] if r['id']=='linxea-vie'))
        fund=next(f for f in record['euroFunds'] if f['name']=='Eurossima')
        self.assertIsNone(fund['ceiling'])
        self.assertEqual(fund['ceilingEvidence']['openingYearUpperBound'],50000)
        self.assertEqual(fund['ceilingEvidence']['followingYearUpperBound'],25000)
        fund['ceilingEvidence']['openingYearUpperBound']=-1
        with self.assertRaises(ValueError):validate(record,TODAY)
        record=copy.deepcopy(next(r for r in self.previous()['records'] if r['id']=='linxea-avenir-2'))
        fund=next(f for f in record['euroFunds'] if f['name']=='Suravenir Rendement 2')
        self.assertEqual(fund['ceilingEvidence']['minimumUnits'],30)
        fund['maxAllocation']=100
        with self.assertRaises(ValueError):validate(record,TODAY)

    def test_temporary_ceiling_expiry_and_lost_conditional_proof(self):
        previous=self.previous()
        record=copy.deepcopy(next(r for r in previous['records'] if r['id']=='linxea-vie'))
        fund=next(f for f in record['euroFunds'] if f['name']=='Netissima')
        self.assertEqual(fund['ceilingEvidence']['validUntil'],'2026-12-31')
        fund['ceilingEvidence']['validUntil']='2027-12-31'
        with self.assertRaises(ValueError):validate(record,TODAY)
        record=copy.deepcopy(next(r for r in previous['records'] if r['id']=='linxea-vie'))
        next(f for f in record['euroFunds'] if f['name']=='Eurossima').pop('ceilingEvidence')
        retained,observations=refresh(previous,{'linxea-vie':lambda day:record},TODAY)
        self.assertEqual(retained,previous)
        self.assertEqual(observations[0]['status'],'failure')

    def test_ceiling_evidence_date_survives_rollover_but_not_future(self):
        record=copy.deepcopy(next(r for r in self.previous()['records'] if r['id']=='linxea-zen'))
        validate(copy.deepcopy(record),dt.date(2027,1,1))
        record['euroFunds'][0]['ceilingEvidence']['checkedAt']=(TODAY+dt.timedelta(days=1)).isoformat()
        with self.assertRaises(ValueError):
            validate(copy.deepcopy(record),TODAY)

    def test_unlimited_ceiling_is_scoped_and_revalidated(self):
        html='''LE FONDS EUROS Euroflex 100 % en fonds € 3,25 % Net en 2025 1 % Net en 2024 Les performances passées
        Fonctionnement des Fonds euros de Linxea Zen Apicil Euroflex Stratégie d’investissement
        Ce fonds en euros est accessible sans limite de montant et sans conditions d’unités de compte.
        1,6 % de frais de gestion annuel Garantie en capital à hauteur de 98,4 %
        Arbitrages 2 % de pénalité en cas d’arbitrage rachat total en cours d’année entraîne la perte de tout droit Documents applicables'''
        url='https://www.linxea.com/assurance-vie/linxea-zen/fonds-euro/'
        fund=parse_fund(html,'linxea-zen','Apicil Euroflex','Euroflex',url,TODAY)
        self.assertIsNone(fund['ceiling'])
        self.assertEqual(fund['ceilingEvidence']['status'],'unlimited')
        self.assertEqual(fund['ceilingEvidence']['sourceUrl'],url)
        self.assertEqual(len(fund['ceilingEvidence']['sha256']),64)
        with self.assertRaises(ValueError):
            parse_fund(html.replace('Ce fonds en euros est accessible sans limite de montant','Ce fonds en euros est accessible dans la limite de 100 000 euros'),'linxea-zen','Apicil Euroflex','Euroflex',url,TODAY)
        previous=self.previous()
        record=copy.deepcopy(next(r for r in previous['records'] if r['id']=='linxea-zen'))
        for f in record['euroFunds']: f.pop('ceilingEvidence',None)
        retained,observations=refresh(previous,{'linxea-zen':lambda day:record},TODAY)
        self.assertEqual(retained,previous)
        self.assertEqual(observations[0]['status'],'failure')

    def test_vie_notice_net_guarantee_and_conflicting_fees(self):
        notice=(ROOT/'scripts/fixtures/linxea-vie-essential.txt').read_text()
        record=copy.deepcopy(next(r for r in self.previous()['records'] if r['id']=='linxea-vie'))
        qualify_vie_guarantees(record,notice,'https://www.linxea.com/document/conditions-generales-linxea-vie/')
        self.assertEqual([f['guarantee'] for f in record['euroFunds']],[99.25,99.25])
        self.assertIn('calculé',record['euroFunds'][1]['guaranteeBasis'])
        for altered in [notice.replace('0 ,75','0 ,80'),notice.replace('nettes\nde frais','brutes\nde frais'),notice.replace('Eurossima','Autre fonds')]:
            with self.assertRaises(ValueError):qualify_vie_guarantees(record,altered,'https://www.linxea.com/document/notice/')

    def test_notice_discovery_and_missing_qualified_condition(self):
        self.assertEqual(vie_notice_url('<a href="/document/notice/">Conditions générales du contrat</a>'),'https://www.linxea.com/document/notice/')
        for html in ['', '<a href="https://other.test/notice">Conditions générales du contrat</a>']:
            with self.assertRaises(ValueError):vie_notice_url(html)
        previous=self.previous()
        for field in ('guarantee','maxAllocation','ceiling'):
            bad=copy.deepcopy(previous['records'][0]);bad['euroFunds'][0][field]=None
            result,obs=refresh(previous,{bad['id']:lambda day:bad},TODAY)
            self.assertEqual(result,previous);self.assertEqual(obs[0]['status'],'failure')

    def contract(self):
        return '''<section><h1>Linxea Spirit 2</h1><img alt="Spirica">ETF SCPI Private Equity Actions</section>
        <h2>Plus de 1100 supports disponibles</h2>Accessible dès 500€ de versement initial
        Versement libre dès 100€ Versement programmé dès 100€/mois
        <table><tr><td>Versement</td><td>0 %</td><td>3 %</td></tr>
        <tr><td>Arbitrage en ligne</td><td>0 %</td></tr>
        <tr><td>Gestion des unités de compte / an</td><td>0,5 %</td></tr>
        <tr><td>Transactions ETF</td><td>0,06 %</td></tr></table>
        Simulation 20 ans : versement initial 10000€ Bonus 5 %'''
    def previous(self):
        data=json.loads((ROOT/'src/data/automated-insurance.json').read_text())
        data['records']=[copy.deepcopy(VIE_RECEIPT['legacyRecord']) if r['id']=='linxea-vie' else r for r in data['records']]
        # Keep the fixed-date fixtures independent of daily proof refreshes.
        for record in data['records']:
            for fund in record['euroFunds']:
                if fund.get('ceilingEvidence'):
                    fund['ceilingEvidence']['checkedAt']=TODAY.isoformat()
        return data
    def test_contract_column_not_simulation_or_average(self):
        r=parse_contract(self.contract(),'linxea-spirit-2',TODAY)
        self.assertEqual(r['fees']['subscription'],0)
        self.assertEqual(r['fees']['units'],.5)
        self.assertEqual(r['access']['initial'],500)
        with self.assertRaises(ValueError):parse_contract(self.contract().replace('Spirica','Inconnu'),'linxea-spirit-2',TODAY)
    def test_fund_history_excludes_bonus_and_future(self):
        html='''LE FONDS EUROS Nouvelle Génération 3,08 % Net en 2025 3,13 % Net en 2024 3,13 % Net en 2023 8 % Net en 2026 Accessible à 100 % Les rendements passés Bonus 5 % en 2025 garantie nette de frais de gestion de 98 % frais de gestion de 2 % sans conditions d’unités de compte jusqu’à 5 millions d’euros'''
        r=parse_fund(html,'linxea-spirit-2','Euro Nouvelle Génération','Nouvelle Génération','https://www.linxea.com',TODAY)
        self.assertEqual(r['years'],[{'year':2023,'return':3.13},{'year':2024,'return':3.13},{'year':2025,'return':3.08}])
        with self.assertRaises(ValueError):parse_fund(html.replace('en 2025','en 2022'),'linxea-spirit-2','Euro Nouvelle Génération','Nouvelle Génération','https://www.linxea.com',TODAY)
    def test_conditional_range_is_not_presented_as_one_return(self):
        html="""LE FONDS EUROS Netissima Accessible à 100 % 3 % Net en 2025 3 % net en 2024 3,10 % à 4,12 % net en 2023 selon la part UC détenue (1) Net de frais
        Fonctionnement des Fonds euros de Linxea Vie Netissima Stratégie d’investissement
        ce fonds en euros est accessible sans limite de montant et sans conditions d’unités de compte jusqu’au 31/12/2026. 0,75 % par an de frais de gestion pour les contrats ouverts après 2017.
        Rachat total : Taux Minimum Garanti Arbitrages Documents applicables"""
        r=parse_fund(html,'linxea-vie','Netissima','Netissima','https://www.linxea.com',TODAY,'capital est garanti à hauteur de 99,25 %')
        self.assertEqual(r['years'][0],{'year':2023,'returnMin':3.1,'returnMax':4.12,'condition':'selon la part UC détenue'})
        self.assertEqual(r['accessValidUntil'],'2026-12-31')
        with self.assertRaises(ValueError):parse_fund(html.replace('31/12/2026','31/12/2025'),'linxea-vie','Netissima','Netissima','https://www.linxea.com',TODAY,'capital est garanti à hauteur de 99,25 %')
    def test_zen_penalty_and_available_history(self):
        html="""LE FONDS EUROS Euroflex 100 % en fonds € 3,25 % Net en 2025 1 % en 2024 Les performances passées
        Fonctionnement des Fonds euros de Linxea Zen Apicil Euroflex Stratégie d’investissement
        Ce fonds en euros est accessible sans limite de montant et sans conditions d’unités de compte. 1,6 % de frais de gestion annuel Garantie en capital à hauteur de 98,4 %
        2 % de pénalité en cas d’arbitrage. Un rachat total en cours d’année entraîne la perte de tout droit Arbitrages Documents applicables"""
        r=parse_fund(html,'linxea-zen','Apicil Euroflex','Euroflex','https://www.linxea.com',TODAY)
        self.assertEqual([v['year'] for v in r['years']],[2024,2025])
        self.assertIn('2 % de pénalité',r['operations'])
        self.assertIn('rachat total',r['notes'])

    def test_failed_contract_preserved_other_updated(self):
        previous=self.previous();updated=copy.deepcopy(previous['records'][1]);updated['fees']['units']=.7
        def failed(day):raise ValueError('Source changed')
        result,obs=refresh(previous,{previous['records'][0]['id']:failed,updated['id']:lambda day:updated},TODAY)
        self.assertEqual(result['records'][0],previous['records'][0]);self.assertEqual(result['records'][1]['fees']['units'],.7)
        self.assertEqual([o['status'] for o in obs],['failure','success'])
    def test_invalid_or_old_history_preserves_previous(self):
        previous=self.previous();bad=copy.deepcopy(previous['records'][0]);bad['euroFunds'][0]['years'].pop()
        self.assertEqual(refresh(previous,{bad['id']:lambda day:bad},TODAY)[0],previous)
        bad=copy.deepcopy(previous['records'][0]);bad['euroFunds'][0]['managementFeeMax']=float('nan')
        with self.assertRaises(ValueError):validate(bad,TODAY)


class SubscriptionTests(unittest.TestCase):
    def test_zen_subscription_is_not_a_missing_etf_label(self):
        day = dt.date(2026, 12, 20)
        url = contract_url('linxea-zen')
        page = f"""<link rel="canonical" href="{url}"><section><h1>Linxea Zen</h1>
        <p>Le contrat Linxea Zen n'est plus disponible à la souscription.</p></section>"""
        previous = json.loads((ROOT/'src/data/automated-insurance.json').read_text())
        def check(html):
            with patch('collect_insurance.fetch', return_value=html.encode()):
                result, events = refresh(previous, {'linxea-zen':lambda d:collect('linxea-zen',d)}, day)
            self.assertEqual(result, previous)
            self.assertEqual(events[0]['status'], 'failure')
            return events[0]['reason']
        for html in [page, page.replace("'", "’")]:
            self.assertIn('fermé aux nouvelles souscriptions', check(html))
        for html in ['', page.replace(url, url+'autre/'), page.replace('plus', 'pas'),
                     page.replace('<p>', '</section><footer>'), page.replace('<h1>Linxea Zen', '<h1>Linxea Vie')]:
            self.assertNotIn('fermé aux nouvelles souscriptions', check(html))
        self.assertIn('requalifier', check(page.replace("n'est plus", "est")))
        self.assertIn('fermé aux nouvelles souscriptions', check(page))

if __name__=='__main__':unittest.main()

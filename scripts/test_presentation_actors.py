import copy
import datetime as dt
import json
import pathlib
import unittest
from collect_presentation_actors import parse,refresh,SOURCES,platform_activity
ROOT=pathlib.Path(__file__).parent
TODAY=dt.date(2026,10,9)
class ActorTermsTests(unittest.TestCase):
 def test_valley_exact_product_isin_and_pdf(self):
  from collect_presentation_actors import collect
  from unittest.mock import patch
  docs=self.fixtures()['france-valley']
  day=dt.date(2026,12,15)
  original=docs[3]
  for bad in [original.replace('FR001400NIQ1','FR001400NIQ2'),original.replace('GFI FRANCE VALLEY PATRIMOINE','GFI FRANCE VALLEY PATRIMOINE PART B'),original+' Code ISIN : FR0000000000',original.replace('20/04/2026','20/04/2027'),original+' Date de production du document d’informations clés : 21/04/2026']:
   with self.subTest(case=bad[-42:]),self.assertRaises(ValueError):
    parse('france-valley',docs[:3]+[bad],day)
  for raw in [b'<html>not found</html>',b'%PDF-1.6 truncated',b'%PDF-1.7\n<html>error</html>\n%%EOF']:
   with patch('collect_presentation_actors.fetch',side_effect=[b'a',b'b',b'c',raw]),self.assertRaises(ValueError):
    collect('france-valley',day)

 def test_hectarea_two_commission_bases_and_withdrawal(self):
  day=dt.date(2026,12,15)
  docs=self.fixtures()['hectarea']
  docs[0]=("""Hectarea. Nous touchons une commission de 8 % à 10 % au moment de l'investissement.
   Elle est payée par le projet et comprise dans le montant collecté. sur certains projets, nous prenons une commission de 5 % à 12 % sur les fermages.
   Les loyers annoncés en sont déjà nets. À la revente du terrain, notre commission est de 10 % de la plus-value , seulement s'il y en a une.
   Nous ne prenons aucun frais sur les montants sous gestion. Mis à jour le 15 décembre 2026.
   Le taux de commission est de 8 % à 10 %. sur certains projets seulement, 5 % à 12 % des fermages.
   Lors de la revente du terrain, Hectarea perçoit 10 % de la plus-value, seulement s'il y en a une. Mis à jour le 22 juillet 2026.""")
  docs[1]=("Retrait à partir de 10€ (offert dès 50 €, 1.2 € TTC de frais en de-çà). "
           "Retrait de votre Portefeuille d'un montant inférieur à 50€ (1.2 € TTC de frais). Fermages versés systématiquement et mensuellement.")
  offer=parse('hectarea',docs,day)['offers'][0]
  fees=offer['fields']['fees']['value']
  self.assertIn('5 à 12 % sur les fermages',fees)
  self.assertIn('10 % de la plus-value',fees)
  self.assertIn('1,20 € TTC',fees)
  self.assertIn('Retrait dès 10 €',fees)
  self.assertNotIn('effectiveAt',offer['fields']['fees'])
  self.assertEqual(offer['highlights'][1],['Sur gain à la revente','10 %'])
  self.assertFalse(offer['missing'])
  previous={'hectarea':parse('hectarea',docs,day)}
  retained,report=refresh(previous,{'hectarea':lambda date:parse('hectarea',self.fixtures()['hectarea'],date)},day)
  self.assertEqual(previous,retained)
  self.assertEqual(report['observations'][0]['status'],'failure')
  for index,old,new in [(0,'5 % à 12 % des','6 % à 12 % des'),(0,'perçoit 10 %','perçoit 9 %'),
                        (0,'sur certains projets seulement','sur tous les projets'),(0,'seulement s\'il y en a une','sans condition'),
                        (1,'1.2 € TTC de frais en','2 € TTC de frais en'),(1,'offert dès 50','offert dès 60'),(1,'à partir de 10€','à partir de 80€')]:
   bad=docs.copy()
   bad[index]=bad[index].replace(old,new)
   self.assertNotEqual(bad,docs)
   with self.assertRaises(ValueError):parse('hectarea',bad,day)
 def fixtures(self):return json.loads((ROOT/'fixtures/presentation-actors/public-terms.json').read_text())
 def test_enerfip_effective_version(self):
  old=self.fixtures()['enerfip'][0]
  heading='Convention Investisseur Version en vigueur au 30/11/2026.'
  current=heading+' '+old.replace('Convention du 22/05/2026.', '')
  day=dt.date(2026,12,12)
  record=parse('enerfip',[current],day)
  self.assertEqual({f['effectiveAt'] for f in record['offers'][0]['fields'].values()},{'2026-11-30'})
  for invalid in [current+heading,old+heading,current.replace('30/11','31/11'),
                  current.replace('30/11','31/12'),current.replace(heading,'30/11/2026')]:
   with self.subTest(document=invalid[:45]), self.assertRaises(ValueError):
    parse('enerfip',[invalid],day)
  data,report=refresh({'enerfip':record},{'enerfip':lambda now:parse('enerfip',[old],now)},day)
  self.assertEqual(data['enerfip'],record)
  self.assertEqual(report['observations'][0]['status'],'failure')
 def test_scoped_terms_and_fee_exceptions(self):
  parsed={id_:parse(id_,['<article>'+t+'</article>' for t in docs],TODAY) for id_,docs in self.fixtures().items()}
  self.assertEqual(set(parsed),set(SOURCES))
  self.assertEqual([o['id'] for o in parsed['fundora']['offers']],['classique','horizon'])
  self.assertIn('2 à 3 %',parsed['fundora']['offers'][0]['fields']['fees']['value'])
  self.assertIn('0,3 à 0,5 %',parsed['fundora']['offers'][1]['fields']['fees']['value'])
  self.assertIn('2316 €/UC',parsed['mymarguerit']['offers'][0]['fields']['access']['value'])
  self.assertIn('2500 € non libéré',parsed['enerfip']['offers'][0]['fields']['fees']['value'].replace('2 500','2500'))
  self.assertIn('n’est pas une durée de blocage',parsed['bacchus']['offers'][0]['fields']['duration']['value'])
  self.assertIn('sur les fermages',parsed['hectarea']['offers'][0]['fields']['fees']['value'])
  self.assertIn('au-delà',parsed['france-valley']['offers'][0]['fields']['fees']['value'])
  self.assertEqual(len(parsed['matis']['offers'][0]['warnings']),1)
  for record in parsed.values():
   for offer in record['offers']:
    if record['id'] in ('tudigo','lendosphere'):
     self.assertEqual(set(offer['fields']), {'access','fees','duration','income','exit'})
     self.assertIn('distinct',offer['scope'])
    elif record['id'] in ('bricks','enerfip','matis'):
     self.assertEqual(offer['missing'],[])
    else:self.assertTrue(offer['missing'])
    self.assertEqual(set(offer['fields']),{'access','fees','duration','income','exit'})
 def test_platform_scope_keeps_general_fee_gap_and_project_boundaries(self):
  for id_ in ('bricks','enerfip','hectarea','matis'):
   o=parse(id_,self.fixtures()[id_],TODAY)['offers'][0]
   self.assertEqual(o['scopeType'],'platform')
   self.assertTrue(o['projectRequirements'])
   self.assertIn('échéance' if id_!='matis' else 'durée',o['projectRequirements'][0])
   self.assertEqual(bool(o['missing']),id_=='hectarea')
   if id_=='hectarea':self.assertIn('petits retraits',o['missing'][0])
  matis=parse('matis',self.fixtures()['matis'],TODAY)['offers'][0]
  self.assertTrue(matis['warnings'])
  self.assertIn('bases et montants propres',matis['fields']['fees']['value'])
 def test_wrong_page_disappearing_qualifier_and_unit_price_conflict(self):
  fixtures=self.fixtures()
  for id_,old,new in [('mymarguerit','2 316','2 999'),('enerfip','fonds n’ont pas été libérés','fonds ont été libérés'),('france-valley','0,018% TTC','variable'),('fundora','possibles extensions','sans extensions'),('hectarea','sur la plus-value lors du rachat','sur une autre base')]:
   docs=copy.deepcopy(fixtures[id_]);docs[0]=docs[0].replace(old,new)
   with self.assertRaises(ValueError,msg=id_):parse(id_,docs,TODAY)
  with self.assertRaises(ValueError):parse('matis',['<h1>Autre placement</h1>','Matis'],TODAY)
  with self.assertRaises(ValueError):parse('hectarea',fixtures['hectarea'][:1],TODAY)
 def test_offer_specific_fees_ownership_and_closed_status(self):
  docs=self.fixtures()
  anaxago=parse('anaxago',docs['anaxago'],TODAY)
  e,b=anaxago['offers']
  self.assertEqual(e['id'],'axclimat-i')
  self.assertIn('1,9 %/an',e['fields']['fees']['value'])
  self.assertNotIn('20 % à la souscription',e['fields']['access']['value'])
  self.assertIn('1,7 %/an',b['fields']['fees']['value'])
  self.assertIn('20 % à la souscription',b['fields']['access']['value'])
  self.assertEqual(e['availability']['asOf'],'2026-02-04')
  for changed in [docs['anaxago'][0].replace('Part E : 1,90%','Part E : inconnu'),docs['anaxago'][0].replace('part E qui','part A qui'),docs['anaxago'][0].replace('SLP','AUTRE')]:
   with self.assertRaises(ValueError):parse('anaxago',[changed,docs['anaxago'][1]],TODAY)
  with self.assertRaises(ValueError):parse('anaxago',[docs['anaxago'][0],docs['anaxago'][1].replace('Souscriptions terminées','Ouvert')],TODAY)
  with self.assertRaises(ValueError):parse('anaxago',[docs['anaxago'][0],docs['anaxago'][1].replace('04/02/2026','04/02/2027')],TODAY)
  valley=parse('france-valley',docs['france-valley'],TODAY)
  p,f,s=valley['offers']
  self.assertEqual([o['id'] for o in valley['offers']],['gfi-patrimoine','gfi-forets','fonciere-europe'])
  self.assertIn('10200 € TTC',f['fields']['fees']['value'])
  self.assertIn('6000 € TTC/an',s['fields']['fees']['value'])
  self.assertIn('Actions de la SAS',s['presentation']['vehicle'])
  self.assertIn('0,6 % TTC/an',s['fields']['fees']['value'])
  self.assertEqual(p['fields']['exit']['effectiveAt'],'2026-04-20')
  self.assertTrue(p['fields']['exit']['sourceUrl'].endswith('.pdf'))
  with self.assertRaises(ValueError):parse('france-valley',[docs['france-valley'][0],docs['france-valley'][2],docs['france-valley'][1],docs['france-valley'][3]],TODAY)
  bricks=parse('bricks',docs['bricks'],TODAY)['offers'][0]
  self.assertIn('1,2 € TTC',bricks['fields']['fees']['value'])
  self.assertIn('année glissante',bricks['fields']['fees']['value'])
  with self.assertRaises(ValueError):parse('bricks',[docs['bricks'][0],docs['bricks'][1].replace('offrons 2 retraits','offrons 3 retraits')],TODAY)
 def test_axclimat_redesigned_official_card_preserves_both_parts(self):
  docs=self.fixtures()['anaxago']
  card=(ROOT/'fixtures/presentation-actors/anaxago-financed-card.html').read_text()
  expected=parse('anaxago',docs,TODAY)
  for page in (card,card.replace('Clôturé','Cloturé'),docs[1]+card):
   with self.subTest(page=page[:80]):
    actual=parse('anaxago',[docs[0],page],TODAY)
    self.assertEqual(actual['offers'],expected['offers'])
    self.assertEqual([s['url'] for s in actual['sources']],SOURCES['anaxago'])
 def test_axclimat_missing_conflicting_and_reopened_evidence_is_atomic(self):
  docs=self.fixtures()['anaxago']
  card=(ROOT/'fixtures/presentation-actors/anaxago-financed-card.html').read_text()
  prior={'anaxago':parse('anaxago',docs,TODAY)}
  cases={
   'missing card':'<main>Opérations financées</main>',
   'other fund':card.replace('AxClimat I','AxClimat II'),
   'date outside card':card.replace('Clôturé le 04/02/2026','')+'Clôturé le 04/02/2026',
   'open':card.replace('Clôturé le 04/02/2026','Souscriptions ouvertes'),
   'missing status class':card.replace('front-tag--status','other'),
   'duplicate status':card.replace('Clôturé le 04/02/2026','Clôturé le 04/02/2026</span><span class="front-tag--status">Souscriptions ouvertes'),
   'future':card.replace('04/02/2026','04/02/2027'),
   'invalid date':card.replace('04/02/2026','31/02/2026'),
   'duplicate card':card+card,
   'conflicting dates':docs[1]+card.replace('04/02/2026','05/02/2026'),
   'legacy open':docs[1].replace('Souscriptions terminées','Ouvert')+card,
   'new open':docs[1]+card.replace('Clôturé le 04/02/2026','Souscriptions ouvertes'),
   'duplicate legacy':docs[1]+docs[1],
   'legacy proof disappeared':docs[1].replace('campaign-widget-axclimat-i','removed'),
  }
  for label,page in cases.items():
   with self.subTest(case=label):
    with self.assertRaises(ValueError):parse('anaxago',[docs[0],page],TODAY)
    data,report=refresh(prior,{'anaxago':lambda day:parse('anaxago',[docs[0],page],day)},TODAY)
    self.assertEqual(data,prior)
    self.assertEqual(report['observations'][0]['status'],'failure')
  with self.assertRaisesRegex(ValueError,'evidence unavailable'):
   parse('anaxago',[docs[0],cases['missing card']],TODAY)
 def test_atomic_preservation_and_independent_recovery(self):
  # Stable fixture dates: production observations advance on each automatic refresh.
  previous={id_:parse(id_,docs,TODAY) for id_,docs in self.fixtures().items()}
  one=copy.deepcopy(previous['fundora']);one['offers'].pop()
  def failure(day):raise ValueError('Page indisponible')
  data,report=refresh(previous,{'fundora':lambda day:one,'matis':failure,'bricks':lambda day:copy.deepcopy(previous['bricks'])},TODAY)
  self.assertEqual(data,previous)
  self.assertEqual([o['status'] for o in report['observations']],['failure','failure','success'])
  self.assertIn('disappeared',report['observations'][0]['reason'])
  newer=copy.deepcopy(previous['mymarguerit']);newer['offers'][0]['fields']['fees']['effectiveAt']='2025-01-01'
  data,report=refresh(previous,{'mymarguerit':lambda day:newer},TODAY)
  self.assertEqual(data,previous);self.assertEqual(report['observations'][0]['status'],'failure')
class PlatformActivityTests(unittest.TestCase):
 def test_real_notice_identity_dates_and_consistent_routes(self):
  doc=(ROOT/'fixtures/presentation-actors/tudigo-cessation-20261023.html').read_text()
  day=dt.date(2026,10,23);a=platform_activity('tudigo',[doc,doc],day)
  self.assertEqual(a['status'],'ceased');self.assertEqual(a['judgmentAt'],'2026-10-12')
  self.assertEqual(a['checkedAt'],'2026-10-23')
  for changed in [doc.replace('Tudigo','Autre plateforme'),doc.replace('12 octobre 2026','12 octobre 2027')]:
   with self.assertRaises(ValueError):platform_activity('tudigo',[changed,changed],day)
  unknown=doc.replace('Vos accès ne sont pas encore ouverts','Accès ouverts')
  partial=platform_activity('tudigo',[unknown,unknown],day)
  self.assertEqual(partial['status'],'ceased');self.assertEqual(partial['runoffAccess'],'not-published')
  self.assertNotIn('accès ne sont pas encore ouverts',partial['notice'])
  with self.assertRaises(ValueError):platform_activity('tudigo',[doc,'Conditions Tudigo'],day)
 def test_activity_does_not_renew_archived_terms_or_silently_reopen(self):
  doc=(ROOT/'fixtures/presentation-actors/tudigo-cessation-20261023.html').read_text();day=dt.date(2026,10,23)
  old=parse('tudigo',ActorTermsTests().fixtures()['tudigo'],TODAY);previous={'tudigo':old}
  activity=platform_activity('tudigo',[doc,doc],day)
  merged,report=refresh(previous,{'tudigo':lambda d:{'id':'tudigo','activity':activity}},day)
  self.assertEqual(report['observations'][0]['scope'],'platform-activity')
  self.assertEqual(merged['tudigo']['offers'],old['offers']);self.assertEqual(merged['tudigo']['checkedAt'],old['checkedAt'])
  self.assertNotIn('activity',previous['tudigo'])
  reopened=parse('tudigo',ActorTermsTests().fixtures()['tudigo'],day)
  kept,report=refresh(merged,{'tudigo':lambda d:reopened},day)
  self.assertEqual(kept,merged);self.assertEqual(report['observations'][0]['status'],'failure')
if __name__=='__main__':unittest.main()

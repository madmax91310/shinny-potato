import {document} from '../radar-lot2/examples.mjs'
import {qualify,emptyState} from '../radar-lot2/qualifier.mjs'
const state=emptyState()
const claims=[
  document({actor:'Banque Démo',broad:true,angle:'Un nouveau PEA arrive. Avant de transférer le vôtre, comparez le prix des ordres et les frais de transfert.',uncertainty:'Barème de transfert à confirmer.'}),
  document({actor:'Observatoire fictif',stage:'study',fact:'étude / octobre',material:'enquête',effective:null,
    url:'https://observatoire.example.invalid/epargne',change:'Une enquête compare les réserves de précaution des ménages.',
    audience:'Épargnants français',impact:'La médiane permet de se situer sans se comparer aux patrimoines les plus élevés.',
    costOfWaiting:null,todayReason:'Les résultats par tranche de revenus viennent de paraître.',
    angle:'Quelle somme garder de côté ? La médiane donne un repère, vos dépenses déterminent le besoin.',
    uncertainty:'Résultats déclaratifs.'}),
  document({actor:'Agence fictive',fact:'barème',stage:'project',effective:null,costOfWaiting:null,
    change:'Une révision du barème est à l’étude.',impact:'Aucun changement applicable.',url:'https://agence.example.invalid/projet'}),
  document({actor:'Réseau fictif',fact:'souscription',stage:'rumor',effective:null,primary:false,press:true,
    change:'La presse évoque une ouverture.',impact:'Conditions inconnues.',costOfWaiting:null,url:'https://presse.example.invalid/annonce'})
]
console.log(JSON.stringify({now:'2026-10-12T08:30:00Z',rows:claims.map(c=>qualify(state,c))},null,2))

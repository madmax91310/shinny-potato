import { overlapNotes } from './controls.js'
import { assetEditorial } from './asset-editorial.js'
import { compactRole } from './compact.js'
import { assetReturn } from './performance.js'
import { INSTRUMENT_FACTS_BY_ISIN } from '../../data/instrument-facts.js'

export const portfolioPostName = asset => asset.name.replace(/ UCITS ETF/gi,' ETF') + (asset.instrumentType==='EQUITY'?' · action en direct':'')
export const postWeight = value => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 20 })} %`

const kind = asset => assetEditorial(asset).kind
const worldKinds = ['world-developed', 'world-all', 'world-imi']
const usKinds = ['us', 'us-equal', 'us-small', 'nasdaq']
const bondKinds = ['bond', 'short-bond', 'long-bond', 'inflation', 'high-yield', 'em-bond']
const worldName = asset => ({
  'world-developed': 'World', 'world-imi': 'ACWI IMI',
  'world-all': asset.name.includes('All-World') ? 'All-World' : 'ACWI',
})[kind(asset)]

const modelCopy = {
  'all-weather': {
    euro: [
      '🌦️ Le portefeuille All Weather est pensé pour traverser les hauts et les bas de l’économie. Il mélange des placements qui réagissent différemment quand la croissance ralentit ou que l’inflation repart.',
      'Voici un exemple de portefeuille All Weather avec des obligations en euros 👇',
    ],
    inflation: [
      '🌦️ Le portefeuille All Weather, dans cette variante, fait une place aux obligations indexées sur l’inflation. Une partie des paiements obligataires suit ainsi la hausse des prix.',
      'Voici comment se répartit cette variante avec des obligations indexées 👇',
    ],
    shorter: [
      '🌦️ Le portefeuille All Weather, dans cette variante, cherche à rendre ses obligations moins sensibles aux taux. Il donne plus de place aux emprunts qui arrivent plus vite à échéance.',
      'Voici la répartition de cette variante aux échéances obligataires plus courtes 👇',
    ],
  },
  permanent: {
    euro: [
      '🧩 Le Permanent Portfolio de Harry Browne cherche à répartir les risques entre plusieurs situations économiques. Il met la même somme en actions, en obligations longues, en monétaire et en or.',
      'Voici ses quatre poches dans une adaptation avec des obligations et du monétaire en euros 👇',
    ],
  },
  'golden-butterfly': {
    'euro-bonds': [
      '🦋 Le Golden Butterfly cherche à profiter de la croissance des entreprises en répartissant le capital sur cinq poches égales. En Bourse, il associe les grands groupes américains à de petites entreprises choisies pour leur valorisation.',
      'Voici ses cinq poches, avec des obligations d’État en euros 👇',
    ],
  },
  'stock-bond': {
    '60-40': [
      '⚖️ Dans un 60/40, les actions visent la croissance et les obligations apportent des intérêts. Rien ne garantit que les deux évolueront en sens inverse.',
      'Voici le partage entre actions des pays développés et obligations mondiales couvertes en euros 👇',
    ],
    '40-60': [
      '⚖️ Le portefeuille 40/60 donne la majorité du capital aux obligations pour moins dépendre de la Bourse.',
      'Voici comment il répartit le capital entre obligations mondiales couvertes en euros et actions des pays développés 👇',
    ],
    '80-20': [
      '⚖️ Le portefeuille 80/20 mise d’abord sur la croissance des entreprises. Il garde un cinquième du capital en obligations pour diversifier ses sources de rendement.',
      'Voici la composition de cette version qui donne la priorité aux actions 👇',
    ],
  },
  ivy: {
    'euro-regions': [
      '🎓 L’Ivy Portfolio statique cherche à diversifier ses sources de rendement avec cinq poches égales. Il ajoute de l’immobilier coté et des matières premières aux actions et aux obligations.',
      'Voici une adaptation qui répartit les actions étrangères entre l’Europe, le Japon et le Pacifique hors Japon 👇',
    ],
  },
  larry: {
    euro: [
      '🎯 Le Larry Portfolio met 70 % du capital en obligations. Côté actions, il fait la part belle aux petites entreprises décotées et aux émergents.',
      'Voici un exemple avec des obligations d’État en euros 👇',
    ],
  },
  merriman: {
    ucits: [
      '🇺🇸 Paul Merriman donne la moitié de son Four Fund Combo aux petites entreprises américaines. Il renforce aussi les sociétés qui se paient moins cher en Bourse.',
      'Voici les quatre poches de ce portefeuille 100 % actions américaines 👇',
    ],
  },
  pinwheel: {
    euro: [
      '🧭 Le Pinwheel Portfolio fait de la place à l’immobilier coté, au monétaire et à l’or aux côtés des actions et des obligations.',
      'Voici un exemple qui utilise du monétaire et des obligations en euros 👇',
    ],
  },
  swensen: {
    'euro-regions': [
      '🏛️ Le portefeuille Swensen 2005 cherche la croissance à long terme avec des actions et de l’immobilier coté. Il garde aussi une poche d’obligations, dont une partie suit l’inflation.',
      'Voici cette adaptation régionale avec des obligations d’État en euros 👇',
    ],
  },
}

function allocationCopy(rows) {
  const [top, next] = rows
  if (!top) return ['Ce portefeuille est encore vide.']
  if (!next) return ['', '']

  const world = rows.find(row => worldKinds.includes(kind(row)))
  const sp500 = rows.find(row => kind(row) === 'us')
  const us = rows.find(row => usKinds.includes(kind(row)))
  const emerging = rows.find(row => kind(row) === 'emerging')
  const exUs = rows.find(row => kind(row) === 'world-ex-us')
  const crypto = rows.find(row => ['bitcoin', 'ethereum'].includes(kind(row)))
  const euros = rows.find(row => kind(row) === 'euros')
  const dividend = rows.find(row => kind(row) === 'dividend')
  const europe = rows.find(row => kind(row) === 'europe')
  const short = rows.find(r=>['oblig_etat_eur_short','oblig_0_1_ishares'].includes(r.id))
  if (euros && short && euros.pct+short.pct>=50) return [
    `${postWeight(euros.pct+short.pct)} entre fonds en euros et dette publique courte. Ces deux placements offrent-ils la même protection ?`,
    'La garantie du fonds en euros dépend du contrat. Le cours des obligations, lui, peut baisser.',
  ]
  if (world && sp500 && rows.some(r=>kind(r)==='nasdaq')) return [
    'Trois indices, mais combien de paris différents ?',
    'Le S&P 500 et le Nasdaq-100 renforcent le poids des grandes sociétés américaines du fonds mondial.',
  ]
  if (world && sp500) return [
    `Avec un ETF ${worldName(world)} et du S&P 500 en plus, ce portefeuille donne encore plus de poids aux grandes entreprises américaines.`,
    'Voici le poids de chaque placement 👇',
  ]
  if (world && emerging) return [
    kind(world) === 'world-developed'
      ? `Ce portefeuille complète son ETF World avec ${postWeight(emerging.pct)} sur les marchés émergents, absents du World.`
      : `Ce portefeuille renforce les marchés émergents déjà présents dans son ETF ${worldName(world)} avec une ligne dédiée.`,
    'Voici comment les placements se répartissent 👇',
  ]
  if (exUs && us) return [
    'Ce portefeuille choisit séparément le poids des actions américaines et celui des autres pays développés.',
    'Voici la place donnée à chaque ligne 👇',
  ]
  if (crypto && euros) return [
    `Ce portefeuille garde ${postWeight(euros.pct)} en fonds euros et consacre ${postWeight(crypto.pct)} à ${assetEditorial(crypto).label}.`,
    'Voici la place de ces deux choix dans la répartition 👇',
  ]
  if (crypto && bondKinds.includes(kind(top))) return [
    `Ce portefeuille met ${postWeight(top.pct)} sur ${assetEditorial(top).label} et réserve ${postWeight(crypto.pct)} à ${assetEditorial(crypto).label}.`,
    'Voici comment le capital est réparti autour de ces deux choix 👇',
  ]
  if (dividend === top) return [
    `Ce portefeuille consacre ${postWeight(dividend.pct)} à des actions choisies pour leurs dividendes.`,
    'Voici les placements qui complètent cette ligne 👇',
  ]
  if (world && euros) return [
    `Ce portefeuille investit ${postWeight(world.pct)} dans un ETF mondial et garde ${postWeight(euros.pct)} en fonds euros, à l’écart des variations de la Bourse.`,
    'Voici comment se répartissent les placements 👇',
  ]
  if (kind(top) === 'money' && world) return [
    `Ce portefeuille garde ${postWeight(top.pct)} sur un fonds qui suit les taux courts en euros et ${postWeight(world.pct)} en actions mondiales.`,
    'Voici le poids de chaque ligne 👇',
  ]
  if (world && us) return [
    `Ce portefeuille associe un ETF ${worldName(world)} à ${portfolioPostName(us)} pour donner plus de poids aux actions américaines.`,
    'Voici le poids de chaque placement 👇',
  ]
  if (world && rows.some(row => kind(row) === 'gold')) return [
    `Ce portefeuille associe un ETF ${worldName(world)} à de l’or pour faire dépendre une partie du résultat du cours du métal.`,
    'Voici la place de l’or dans la composition 👇',
  ]
  if (europe && top.id === 'smallcap_europe') return [
    `Ce portefeuille donne ${postWeight(top.pct)} aux petites entreprises européennes, à côté d’un fonds qui suit les grands et moyens groupes européens.`,
    'Voici la place de chaque fonds dans cette allocation 👇',
  ]
  const bonds = rows.filter(r=>bondKinds.includes(kind(r))).reduce((n,r)=>n+r.pct,0)
  const inflation = rows.find(row=>kind(row)==='inflation')
  if (bonds>=40 && inflation) return [`Des obligations indexées pour ${postWeight(inflation.pct)} du portefeuille. Que couvre réellement cette indexation ?`, 'Les paiements suivent un indice de prix. Entre deux échéances, le cours peut tout de même baisser.']
  if (bonds>=40 && short) return [`Pourquoi choisir des emprunts courts pour ${postWeight(short.pct)} du capital ?`, 'Leur cours réagit moins aux variations de taux que celui des emprunts longs. En revanche, il faut réinvestir plus souvent aux taux du moment.']
  if (bonds>=40) return [`Avec ${postWeight(bonds)} d’obligations, quelle place reste-t-il pour les autres placements ?`, 'Le cours des obligations peut baisser quand les taux montent. Les échéances longues y sont généralement plus sensibles.']
  if (euros===top && dividend) return [`Fonds en euros et actions à dividendes : à quel revenu pouvez-vous vous attendre ?`, 'Le taux du fonds dépend du contrat. Pour les actions, chaque entreprise décide du montant à distribuer.']
  if (euros===top) return [`Le fonds en euros reçoit ${postWeight(top.pct)} du capital. Comment investir le reste ?`, 'La garantie prévue au contrat ne s’étend pas aux autres lignes.']
  if (world===top) return [`Un fonds mondial pour commencer. Que change la deuxième ligne ?`, `L’indice mondial reste la première ligne avec ${postWeight(top.pct)} du capital.`]
  if (top.pct===next.pct) return ['Des montants égaux pour les deux premières lignes. Les risques aussi ?', 'À poids égal, le placement qui varie le plus a davantage d’effet sur le résultat.']
  if (europe===top && top.pct>50) return [`Avec ${postWeight(top.pct)} sur un fonds européen, quelle place reste-t-il aux autres régions ?`, 'Le lieu de cotation ne dit pas où les entreprises réalisent leurs ventes.']
  if (top.id==='monetaire_xeon' && top.pct>50) return [`Que devient le rendement d’un portefeuille majoritairement monétaire quand les taux courts baissent ?`, 'Le fonds monétaire suit les taux au jour le jour. Il ne fixe donc pas votre rendement pour les années à venir.']
  if (top.pct>50) return [`${portfolioPostName(top)} reçoit à lui seul ${postWeight(top.pct)} du capital.`, 'Une baisse de 10 % de cette ligne coûterait plus de cinq points au portefeuille si le reste ne bougeait pas.']
  return [`Quel rôle donner à ${portfolioPostName(top)} ?`, `La première ligne représente ${postWeight(top.pct)} du capital. Les autres placements se partagent le solde.`]

}

const postRoles = {
  or: 'L’or ajoute un actif dont le prix peut évoluer différemment de celui des actions et des obligations.',
  mp_large: 'Un panier de matières premières qui peut aider quand les prix de l’énergie ou des produits agricoles augmentent.',
  'euro-govt-5-7': 'Ces emprunts d’État apportent des intérêts avec des échéances intermédiaires, moins sensibles aux taux que les obligations longues.',
  oblig_eur_long_ishares: 'Ces emprunts d’État peuvent profiter d’une baisse des taux longs, avec des variations marquées quand les taux bougent.',
  oblig_inflation: 'Les paiements de ces obligations suivent l’inflation, tandis que leur cours reste sensible aux taux réels.',
  oblig_global_agg_eur_hedged: 'On prête à des États et à des entreprises du monde entier en limitant l’effet des variations de change.',
  monetaire_xeon: 'Cette poche suit les taux courts en euros, avec un rendement qui diminue si ces taux baissent.',
  'manual-IE0008471009': 'On donne plus de poids aux grandes entreprises de la zone euro, déjà présentes dans un indice mondial large.',
  'manual-IE00B52MJY50': 'On ajoute des entreprises du Pacifique développé hors Japon, notamment en Australie et à Hong Kong.',
}

export function portfolioPostRole(row, rows) {
  const roleKind = kind(row)
  if(rows.length===1){
    if(row.id==='fonds_euros')return 'Votre capital dépend des conditions de garantie du contrat et du taux servi par l’assureur.'
    if(roleKind==='single-stock')return 'Vous participez aux résultats et aux risques de cette entreprise, sans autre ligne pour amortir une baisse.'
    if(roleKind==='gold')return 'Le résultat dépend du prix de l’or et des frais du produit. Le métal ne verse aucun revenu.'
    if(roleKind==='bitcoin')return 'Vous suivez le cours du bitcoin via un produit coté, avec un risque de forte perte.'
  }
  if (row.basis === 'fund-nav' && roleKind === 'commodity' && /cuivre/i.test(row.name)) {
    return 'Cette ligne expose le portefeuille au cuivre, avec des rendements simulés à partir de la valeur liquidative du produit.'
  }
  if (roleKind === 'emerging' && rows.some(asset => ['world-all', 'world-imi'].includes(kind(asset)))) {
    return 'On donne plus de poids aux marchés émergents déjà présents dans le fonds mondial.'
  }
  if (row.id === 'smallcap_monde' && rows.some(asset => kind(asset) === 'world-imi')) {
    return 'On renforce les petites entreprises des pays développés déjà présentes dans le fonds mondial.'
  }
  if (postRoles[row.id]) return postRoles[row.id]
  if (roleKind === 'fund') {
    const name = portfolioPostName(row)
    const benchmark = INSTRUMENT_FACTS_BY_ISIN[row.isin]?.benchmark
    if (row.cat === 'obligataire') return `Cette poche ajoute une exposition aux taux via ${benchmark ?? name}.`
    if (row.cat === 'matieres_premieres') return `Cette poche rend une partie du résultat sensible aux prix suivis par ${name}.`
    if (benchmark) return `On donne du poids aux entreprises retenues par l’indice ${benchmark}.`
    return `On réserve une partie de la poche actions aux entreprises sélectionnées par ${name}.`
  }
  return compactRole(row, rows, { includeSingleLineIntro: false }).split(/(?<=\.)\s/)[0]
}

function portfolioRemark(rows, perf, annualized) {
  const [risk] = overlapNotes(rows)
  if (risk) return risk
  if (annualized === null || rows.length < 2) return ''
  const low = Math.min(...Object.values(perf))
  if (low >= 0) return 'Aucune année civile en baisse sur cette période. Des pertes en cours d’année restent possibles.'
  const years = Object.keys(perf).filter(y=>perf[y]===low)
  if (years.length>1) return `Les années ${years.join(' et ')} affichent la même baisse annuelle.`
  const year=years[0]
  const contributions=rows.map(r=>r.pct*assetReturn(r,year))
  const drivers=rows.filter((_,i)=>Math.abs(contributions[i]-Math.min(...contributions))<1e-10)
  if (drivers.length>1) return `En ${year}, plusieurs lignes ont contribué à parts égales à la baisse la plus marquée de la période.`
  return `En ${year}, la ligne ${portfolioPostName(drivers[0])} a le plus pesé sur la baisse du portefeuille.`
}

export function portfolioPostEditorial(portfolio, rows, perf, annualized, raw=rows) {
  const family = portfolio.mode==='preset' ? portfolio.familyId : null
  const model = modelCopy[family]?.[portfolio.presetId]
  let [hook, transition] = model ?? allocationCopy(rows)
  const variant=Number(portfolio.hookId?.match(/-(\d+)$/)?.[1]??0)%3
  if (!model && transition?.endsWith('👇')) {
    transition=[transition,'Quelle part du capital pour chaque placement ?','Les placements, par ordre de poids décroissant 👇'][variant]
  }
  else if(portfolio.mode==='manual' && rows.length>1 && variant){
    if(rows[0].pct===rows[1].pct) {
      hook=variant===1?'Les deux premières lignes ont le même poids. Laquelle peut faire le plus varier votre portefeuille ?':'Partager la mise à parts égales ne répartit pas forcément le risque à parts égales.'
      transition=variant===1?'Une variation de 10 % sur l’une de ces lignes a le même effet sur le portefeuille que sur l’autre. Mais leurs cours peuvent fluctuer très différemment.':'À mise identique, la ligne qui bouge le plus pèse davantage sur le résultat de l’année.'
    } else if(variant===1) [hook,transition]=[transition,hook]
    else transition=transition+'\n\nLes poids retenus 👇'
  }
  if(portfolio.mode==='auto'){
    if(portfolio.profileId==='pea'){
      hook='Comment répartir vos actions dans un PEA sans vous limiter aux entreprises européennes ?'
      transition='Ces ETF suivent leurs indices par échange de performance. Leurs titres en portefeuille peuvent donc différer des actions de l’indice.'
    }
    if(portfolio.profileId==='moindre_us'){
      hook='Peut-on réduire le poids des États-Unis tout en restant entièrement investi en actions ?'
      transition='Les fonds régionaux modifient la répartition géographique du fonds mondial.'
    }
    if(portfolio.profileId==='minimaliste'){
      hook=rows.length===2?'Deux ETF pour deux rôles. Quelle part donner à chacun ?':'Trois ETF pour distinguer les marchés développés, les émergents et les emprunts à court terme.'
      transition=''
    }
  }
  let remark = portfolioRemark(raw,perf,annualized)
  if(model && family!=='stock-bond') transition='Adaptation du modèle. '+transition
  if(family==='stock-bond' && portfolio.presetId==='60-40'){
    const year=Object.keys(perf).find(y=>Number.isFinite(perf[y]) && raw.every(r=>assetReturn(r,y)<0))
    if(year){
      transition=hook
      hook='⚖️ Que se passe-t-il quand les actions et les obligations baissent la même année ?'
      remark=`En ${year}, les deux fonds ont reculé. La poche obligataire n’a donc pas compensé la baisse des actions.`
    }
  }
  return {hook,transition,remark}
}

import { CATEGORY_ORDER } from '../../../data/financial-lexicon.js'
import { notions } from './ficheLexiqueCatalogue.js'
import { FICHE_LEXIQUE_EDITORIAL } from './ficheLexiqueEditorial.js'

export const FICHE_LEXIQUE_SUBJECTS = CATEGORY_ORDER.map((categorie) => ({
  categorie,
  items: notions.filter((t) => t.categorie === categorie).map((t) => ({ id: t.id, label: t.titre })),
})).filter((g) => g.items.length)

const ids = new Set(notions.map((t) => t.id))
export const isFicheLexiqueSubject = (id) => ids.has(id)

const accroches = {
  'pea': '🇫🇷 Si vous ouvrez un PEA, regardez à partir de quand le délai fiscal commence à courir 👇',
  'cto': '📂 Si vous envisagez d’ouvrir un compte-titres, voici comment vos gains seront imposés 👇',
  'assurance-vie': '🇫🇷 Si vous avez une assurance-vie ou que vous envisagez d’en ouvrir une, prenez deux minutes pour lire ce qui suit 👇',
  'per': '📅 Avant de verser de l’argent sur votre PER, regardez quand vous pourrez le récupérer 👇',
  'livret-a': '🏦 Si vous mettez de l’argent sur votre Livret A, voici comment vos intérêts sont calculés 👇',
  'ldds': '💶 Si vous épargnez sur un LDDS, regardez ce que vous rapportent vos versements 👇',
  'pee-perco': '💼 Si vous placez votre prime sur un plan d’épargne salariale, vérifiez quand vous pourrez la récupérer 👇',
  'etf': '🛒 Avant d’acheter votre premier ETF, regardez comment se fixe le prix d’une part 👇',
  'action': '📈 Si vous achetez des actions, voici ce que vous détenez dans l’entreprise 👇',
  'obligation': '💶 Si vous comptez acheter une obligation, regardez à qui vous prêtez votre argent 👇',
  'fcp': '🧺 Avant de souscrire à un FCP, regardez comment se fixe le prix de vos parts 👇',
  'scpi': '🏢 Avant d’acheter des parts de SCPI, regardez d’où viennent les revenus que vous pourriez toucher 👇',
  'opci': '🏘️ Si vous envisagez d’investir dans un OPCI, regardez ce qu’il contient en plus de l’immobilier 👇',
  'trackers': '🔎 Si vous achetez un tracker, regardez ce que deviennent les dividendes 👇',
  'dca': '📅 Si vous investissez la même somme chaque mois, regardez ce qui se passe quand les cours baissent 👇',
  'effet-levier': '⚖️ Avant d’investir avec un effet de levier, regardez ce que vous risquez en cas de baisse 👇',
  'diversification': '🧺 Si vous multipliez les placements pour répartir les risques, vérifiez ce qu’ils ont en commun 👇',
  'reequilibrage': '⚖️ Si vos actions ont pris plus de place que prévu dans votre portefeuille, voici comment le rééquilibrer 👇',
  'dca-vs-lumpsum': '💶 Si vous hésitez à investir une somme d’un coup ou petit à petit, comparez les deux approches 👇',
  'vente-a-decouvert': '📉 Si vous envisagez de vendre à découvert, regardez ce qui se passe si le cours monte 👇',
  'dividende': '💸 Si vous achetez une action pour son dividende, regardez ce qui se passe le jour du détachement 👇',
  'reinvestissement-dividendes': '🌱 Si vous réinvestissez vos dividendes, voici comment ils peuvent à leur tour vous rapporter de l’argent 👇',
  'blockchain': '🔗 Quand vous envoyez des cryptos, voici comment la transaction est enregistrée 👇',
  'stablecoin': '💵 Si vous gardez une partie de vos cryptos en stablecoins, regardez ce qui maintient leur valeur 👇',
  'cold-hot-wallet': '🔑 Si vous voulez conserver vos cryptos vous-même, comparez ces deux façons de protéger vos clés 👇',
  'rendement-locatif': '🏠 Avant d’acheter pour louer, regardez ce qu’il vous reste une fois les charges déduites 👇',
  'effet-levier-immo': '🏦 Si vous empruntez pour investir dans l’immobilier, regardez l’effet du crédit sur votre apport 👇',
  'lmnp': '🔑 Si vous louez un logement meublé, voici comment calculer la part imposable de vos loyers 👇',
  'drawdown': '📉 Pour mesurer la plus forte baisse de votre portefeuille, voici les deux valeurs à comparer 👇',
  'volatilite': '📊 Si vous comparez des fonds, regardez aussi de combien leurs cours varient 👇',
  'ratio-sharpe': '⚖️ Si vous hésitez entre deux fonds qui ont gagné autant, comparez les risques pris pour y arriver 👇',
  'ter': '💸 Si vous investissez en ETF sur le long terme, regardez comment les frais annuels pèsent sur votre épargne 👇',
  'capitalisation-boursiere': '🏢 Si vous comparez la taille de deux entreprises en Bourse, voici le calcul à faire 👇',
  'indice-boursier': '📈 Si vous suivez un indice en Bourse, regardez quelles entreprises pèsent le plus dans ses variations 👇',
  'rendement-vs-performance': '💰 Si vous choisissez un placement pour ses revenus, voici comment calculer ce qu’il vous rapporte au total 👇',
  'inflation': '🛒 Si vous laissez votre épargne sur un compte, regardez ce que vous pourrez encore acheter avec 👇',
  'taux-interet': '🏦 Avant de signer un prêt, regardez comment le taux se traduit en euros 👇',
  'taux-sans-risque': '⚖️ Si vous évaluez le rendement d’un placement risqué, voici à quoi le comparer 👇',
  'flat-tax': '🇫🇷 Si vous touchez des dividendes ou vendez des titres en gain, voici comment s’applique la flat tax 👇',
  'abattement-pea': '📅 Si vous prévoyez un retrait sur votre PEA, regardez ce que change la date du premier versement 👇',
  'prelevements-sociaux': '💶 Si vous faites des gains sur vos placements, voici comment calculer les prélèvements sociaux 👇',
  'plus-value-imposable': '📈 Avant de déclarer vos ventes en Bourse, regardez quelle part de vos gains sera imposée 👇',
  'plus-value-immobiliere': '🏠 Si vous comptez vendre un logement, vérifiez dans quels cas votre plus-value sera imposée 👇',
  'halving': '₿ Si vous suivez le Bitcoin, regardez ce qui est réellement divisé par deux lors du halving 👇',
  'tracking-error': '📊 Si vous comparez des ETF sur un même indice, voici comment mesurer la régularité du suivi 👇',
  'tracking-difference': '🔎 Pour savoir si votre ETF a fait mieux ou moins bien que son indice, comparez ces deux rendements 👇',
  'replication-etf': '🧺 Si vous achetez un ETF pour suivre un indice, regardez comment le fonds s’y prend 👇',
  'capitalisant-distribuant': '💸 Si vous hésitez entre deux parts d’un ETF, regardez ce que chacune fait des dividendes 👇',
  'spread': '🛒 Avant de passer un ordre en Bourse, regardez l’écart entre les deux prix affichés 👇',
  'liquidite': '💶 Si vous pensez devoir revendre rapidement votre placement, voici ce qu’il faut vérifier 👇',
  'encours-etf': '🔎 Si vous regardez la taille d’un ETF avant de l’acheter, voici ce que son encours vous indique 👇',
  'risque-change': '💱 Si vous achetez des actions américaines, regardez ce que le cours du dollar change pour vous 👇',
  'couverture-change': '🛡️ Si vous hésitez entre un ETF couvert en euros et sa version sans couverture, lisez la suite 👇',
  'correlation': '📊 Si vous ajoutez un placement pour diversifier votre portefeuille, regardez comment il évolue par rapport aux autres 👇',
  'allocation-actifs': '🧭 Si vous préparez votre portefeuille, voici comment répartir votre argent entre plusieurs placements 👇',
  'interets-composes': '🌱 Si vous laissez vos intérêts sur votre compte, regardez ce qu’ils peuvent rapporter à leur tour 👇',
  'per-boursier': '🔎 Si vous utilisez le PER pour comparer des actions, regardez ce que vous payez pour chaque euro de bénéfice 👇',
  'flux-tresorerie': '💶 Si vous étudiez les comptes d’une entreprise, regardez combien il lui reste après ses investissements 👇',
  'marge-operationnelle': '📊 Si vous comparez la rentabilité de deux entreprises, regardez leur marge opérationnelle 👇',
  'rachat-actions': '🏢 Si une entreprise dont vous êtes actionnaire rachète ses titres, regardez ce que ça change pour votre part 👇',
  'cycles-boursiers': '📈 Si vous suivez la Bourse sur plusieurs années, voici comment repérer les phases de hausse et de baisse 👇',
  'correction-krach': '📉 Quand votre portefeuille baisse, voici comment distinguer une correction d’un krach 👇',
  'fonds-euros': '🛡️ Si vous placez votre épargne sur un fonds en euros, vérifiez ce que votre assureur garantit 👇',
  'unites-compte': '📂 Avant de choisir des unités de compte pour votre assurance-vie, regardez comment leur valeur évolue 👇'
}

export function getFicheLexiqueSections(id) {
  if (!ids.has(id)) return []
  const paragraphs = FICHE_LEXIQUE_EDITORIAL[id]
  if (!paragraphs.length) return []
  // Seul le ratio de Sharpe commence déjà par une accroche.
  const body = id === 'ratio-sharpe' ? paragraphs.slice(1) : paragraphs
  return [accroches[id], ...body].map((contenu) => ({ contenu }))
}

export function getFicheLexiqueText(id) {
  return getFicheLexiqueSections(id)
    .map((section) => section.contenu)
    .join('\n\n')
}

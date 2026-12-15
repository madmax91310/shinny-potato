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
  'pea': '🇫🇷 Le délai de cinq ans court-il déjà si vous n’avez encore rien versé sur votre PEA ? 👇',
  'cto': '💶 Faut-il déclarer votre gain en Bourse même si vous réinvestissez tout de suite l’argent de la vente ? 👇',
  'assurance-vie': '🇫🇷 Si vous avez une assurance-vie ou que vous envisagez d’en ouvrir une, prenez deux minutes pour lire ce qui suit 👇',
  'per': '🔐 Votre argent est-il vraiment bloqué jusqu’à la retraite sur un PER ? 👇',
  'livret-a': '📅 Sur votre Livret A, quelle différence entre un versement le 15 et un versement le 16 ? 👇',
  'ldds': '🏦 Faut-il remplir votre Livret A avant d’ouvrir un LDDS ? 👇',
  'pee-perco': '💼 Si vous placez votre prime sur un plan d’épargne salariale, vérifiez quand vous pourrez la récupérer 👇',
  'etf': '🛒 Pourquoi le prix que vous payez pour une part d’ETF peut-il dépasser sa valeur estimée ? 👇',
  'action': '📈 L’entreprise dont vous êtes actionnaire peut doubler ses ventes et finir l’année dans le rouge 👇',
  'obligation': '📉 Votre obligation verse toujours le même coupon, mais son prix de revente peut baisser 👇',
  'fcp': '🕛 Vous passez un ordre à midi. Comptera-t-il pour le prochain calcul de la valeur de la part ? 👇',
  'scpi': '🏢 Un locataire quitte les lieux. Vos revenus de SCPI vont-ils baisser tout de suite ? 👇',
  'opci': '🏘️ Votre fonds immobilier peut perdre de la valeur même si le prix des immeubles ne bouge pas 👇',
  'trackers': '🔎 Si vous achetez un tracker, regardez ce que deviennent les dividendes 👇',
  'dca': '📅 Vous investissez la même somme chaque mois. Une baisse des cours peut-elle jouer en votre faveur ? 👇',
  'effet-levier': '⚖️ Votre fonds vise le double de la variation de l’indice chaque jour. Sur plusieurs jours, le calcul change 👇',
  'diversification': '🧺 Vous avez plusieurs fonds en portefeuille, mais ce sont peut-être les mêmes entreprises qui pèsent le plus 👇',
  'reequilibrage': '⚖️ Vos actions ont pris trop de place dans votre portefeuille. Faut-il en vendre ? 👇',
  'dca-vs-lumpsum': '💶 Vous venez de recevoir 12 000 €. Tout investir aujourd’hui ou étaler les achats ? 👇',
  'vente-a-decouvert': '📉 Vous vendez à découvert une action à 50 €. Votre perte peut dépasser ces 50 € 👇',
  'dividende': '💸 Acheter une action juste avant le détachement du dividende, ça vous rapporte quoi ? 👇',
  'reinvestissement-dividendes': '🌱 Vos dividendes peuvent augmenter même si l’entreprise verse toujours autant par action 👇',
  'blockchain': '🔗 Pourquoi serait-il si difficile de modifier un ancien paiement en bitcoins à votre insu ? 👇',
  'stablecoin': '💵 Votre stablecoin vaut toujours un dollar. Comment avez-vous pu perdre de l’argent en euros ? 👇',
  'cold-hot-wallet': '🔑 Vos bitcoins sont-ils vraiment dans le boîtier que vous rangez chez vous ? 👇',
  'rendement-locatif': '🏠 Du rendement affiché à ce qu’il vous reste après les travaux et les charges, faisons le calcul 👇',
  'effet-levier-immo': '🏦 Vous revendez votre logement à perte. Que reste-t-il de votre apport après avoir remboursé la banque ? 👇',
  'lmnp': '🔑 Vous louez un meublé. Pour déclarer vos loyers, forfait ou dépenses réelles ? 👇',
  'drawdown': '📉 Votre portefeuille perd 50 %, puis regagne 50 %. Combien vous manque-t-il encore ? 👇',
  'volatilite': '📊 Votre placement perd exactement 1 % chaque mois. Quelle est sa volatilité ? 👇',
  'ratio-sharpe': '⚖️ Vos deux fonds ont gagné autant. Lequel vous a le mieux rémunéré pour le risque pris ? 👇',
  'ter': '💸 Comment payez-vous les frais annuels de votre ETF si rien n’est débité de votre compte ? 👇',
  'capitalisation-boursiere': '🏢 Entre une action à 5 € et une autre à 500 €, comment repérez-vous la plus grosse entreprise en Bourse ? 👇',
  'indice-boursier': '📈 Neuf actions sur dix baissent. Comment votre indice peut-il finir la séance en hausse ? 👇',
  'rendement-vs-performance': '💶 Votre placement vous a versé 6 % de revenus. Avez-vous gagné de l’argent pour autant ? 👇',
  'inflation': '🛒 Pourquoi vos courses peuvent-elles augmenter plus vite que l’inflation annoncée ? 👇',
  'taux-interet': '🏦 Même somme empruntée, même taux, même durée. Pourquoi vos intérêts peuvent-ils être différents ? 👇',
  'taux-sans-risque': '⚖️ Votre fonds a rapporté 4 %. Combien de plus qu’un placement presque sans risque sur la même durée ? 👇',
  'flat-tax': '🇫🇷 Sur 1 000 € de gain en Bourse, combien vous reste-t-il après la flat tax ? 👇',
  'abattement-pea': '📅 Pour retirer de l’argent de votre PEA, c’est l’âge du plan qui compte ou celui de chaque versement ? 👇',
  'prelevements-sociaux': '💶 Même gain sur votre compte-titres et votre assurance-vie. Mêmes prélèvements sociaux ? 👇',
  'plus-value-imposable': '📈 Vous avez acheté la même action à des prix différents. Lequel retenir quand vous en revendez une partie ? 👇',
  'plus-value-immobiliere': '🏠 Si vous comptez vendre un logement, vérifiez dans quels cas votre plus-value sera imposée 👇',
  'halving': '₿ Si vous suivez le Bitcoin, regardez ce qui est réellement divisé par deux lors du halving 👇',
  'tracking-error': '📊 Vos deux ETF s’écartent autant de leur indice en moyenne. Lequel le suit le plus régulièrement ? 👇',
  'tracking-difference': '🔎 Votre ETF a fait un peu moins bien que son indice. Comment mesurer l’écart, frais compris ? 👇',
  'replication-etf': '🌍 Comment votre ETF peut-il suivre la Bourse américaine en détenant des actions européennes ? 👇',
  'capitalisant-distribuant': '💸 Sur votre ETF, où vont les dividendes que vous ne recevez pas sur votre compte ? 👇',
  'spread': '🛒 Même sans frais de courtage, vous pouvez perdre de l’argent en revendant une part aussitôt après l’achat 👇',
  'liquidite': '📖 Le meilleur acheteur propose 20 €. Pouvez-vous lui vendre vos 100 actions à ce prix ? 👇',
  'encours-etf': '📈 L’encours de votre ETF augmente. Est-ce forcément parce que les épargnants y ont versé de l’argent ? 👇',
  'risque-change': '💱 Votre action américaine monte en dollars. Pourquoi votre compte affiche-t-il une perte en euros ? 👇',
  'couverture-change': '🛡️ La mention « EUR Hedged » sur votre ETF, ça vous protège de quoi exactement ? 👇',
  'correlation': '📊 Même avec une corrélation proche de zéro, vos placements peuvent chuter ensemble 👇',
  'allocation-actifs': '🏠 Vous signez dans six mois. Une baisse de la Bourse peut suffire à entamer votre apport 👇',
  'interets-composes': '🌱 À taux constant, vos intérêts peuvent augmenter sans que vous ajoutiez un euro 👇',
  'per-boursier': '🔎 Un PER de 15 vous dit combien vous payez pour un euro de bénéfice par action 👇',
  'flux-tresorerie': '💶 Vous lisez qu’une entreprise a fait des bénéfices. Combien d’argent lui reste-t-il après ses investissements ? 👇',
  'marge-operationnelle': '📊 Pour comparer deux entreprises de tailles différentes, regardez ce qu’elles gagnent sur chaque euro de ventes 👇',
  'rachat-actions': '🏢 Vous gardez exactement le même nombre d’actions et pourtant votre part de l’entreprise augmente 👇',
  'cycles-boursiers': '📈 Le marché a rebondi de 20 % et vous êtes toujours en perte. Voici comment c’est possible 👇',
  'correction-krach': '📉 Votre portefeuille perd 15 % en une séance ou en six mois. À quel moment parle-t-on de krach ? 👇',
  'fonds-euros': '🛡️ Sur votre fonds en euros, quelle somme l’assureur garantit-il une fois les frais déduits ? 👇',
  'unites-compte': '📂 Vous n’avez rien vendu. Pourquoi avez-vous moins d’unités de compte sur votre assurance-vie ? 👇'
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

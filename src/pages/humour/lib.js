import { monthlyEffective } from '../../lib/simulation-rates.js'
import { fmtEUR } from '../../lib/format-currency.js'

const number = n => n.toLocaleString('fr-FR')
const money = n => Number.isInteger(n) ? fmtEUR(n) : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

export function savings(amount, rate) {
  const monthly = monthlyEffective(rate / 100)
  const paid = amount * 504
  const total = monthly === 0 ? paid : amount * Math.expm1(504 * Math.log1p(monthly)) / monthly
  return { paid, total, gain: total - paid }
}

const pct = n => number(n) + ' %'

const calculations = {
  cafe({ amount, rate }) {
    const { paid, total, gain } = savings(amount, rate)
    return {
      amount: money(amount), rate: pct(rate), total: fmtEUR(total), paid: money(paid), interest: fmtEUR(gain),
      detail: `504 versements de ${money(amount)} en fin de mois. Taux mensuel = (1 + ${rate}/100)^(1/12) − 1. ${money(paid)} versés et ${fmtEUR(gain)} d’intérêts simulés. Sans frais ni impôts. À taux nul, seuls les versements restent.`,
    }
  },
  retour({ price }) {
    const low = price / 2
    const end = low * 2
    return {
      price: money(price), low: money(low), gain: money(end - price), bill: money(320),
      detail: `Baisse de 50 % puis rebond de 100 % depuis ${money(low)}. Cours final ${money(end)}, gain de ${money(end - price)} hors frais et dividendes. Le dîner de 320 € est une dépense personnelle.`,
    }
  },
  passif({ checks }) {
    return {
      checks: number(checks), views: number(checks * 365),
      detail: `Un achat par mois pendant 12 mois. ${checks} consultations par jour × 365 jours = ${number(checks * 365)}. Aucune statistique sur la population.`,
    }
  },
  alerte({ drop }) {
    const target = 150 * (100 - drop) / 100
    return {
      drop: pct(drop), target: money(target), extra: money(target - 100),
      detail: `La baisse de ${pct(drop)} s’applique au sommet de 150 €. Achat à ${money(target)}, soit ${money(target - 100)} au-dessus du prix initial. Baisse limitée à 30 % pour conserver un surcoût.`,
    }
  },
  frais({ capital }) {
    const cents = capital / 20
    return {
      capital: money(capital), saving: `${cents} centimes`,
      detail: `${money(capital)} constants × (0,20 % − 0,15 %) = ${money(cents / 100)} par an. Le dîner de 32 € est indépendant des frais.`,
    }
  },
  moyenne: () => ({ mean: money((100 + 50) / 2), detail: 'Deux titres de même poids, sans frais. (100 € + 50 €) ÷ 2 = 75 €.' }),
  bilan() {
    const change = 487, deposit = 500
    return { change: money(change), deposit: money(deposit), loss: money(deposit - change),
      detail: 'Aucun autre flux. La variation du solde comprend le versement, le résultat est donc de 487 € − 500 € = −13 €.' }
  },
  limite: () => ({ detail: 'Budget initial de 50 €. Le plus bas dépasse la limite de 0,01 €, donc aucun achat.' }),
  equilibre() {
    const start = 8000, stocks = 6000, invoice = 500, end = start - invoice
    return {
      before: pct(stocks / start * 100), cash: pct((start - stocks) / start * 100), after: pct(stocks / end * 100),
      start: money(start), end: money(end), invoice: money(invoice), stocks: money(stocks),
      detail: '6 000 € d’actions inchangées. Les 500 € du garage sont payés sur les 2 000 € de liquidités. Le total passe de 8 000 € à 7 500 €.',
    }
  },
}

const descriptions = {
  cafe: 'Ticket du café. Après 42 ans à {amount} par mois à {rate} par an, {paid} versés et {interest} d’intérêts donnent {total} hors frais et impôts. Expresso barré, remplacé par un chocolat chaud.',
  retour: 'Courbe de {price} à {low} puis retour à {price}. Gain hors frais et dividendes : {gain}. Sur l’addition avec homard, le seul montant à payer est de {bill}.',
  passif: 'CDD de deux semaines en août. Deux compteurs affichent 12 achats automatiques et {views} consultations, soit {checks} par jour pendant 365 jours. Mission : ouvrir, souffler du nez, refermer.',
  alerte: 'Étiquette promo à −{drop} sur 150 €. Prix soldé : {target}. C’est {extra} de plus que les 100 € de départ.',
  diversification: 'Trois enveloppes ouvertes, PEA, assurance vie et compte-titres. Chacune contient le même ETF Monde. Seuls les mots de passe changent.',
  dividendes: 'Liste de courses avec 2,40 € de dividendes. Au milieu des courses du ménage, seul le persil est surligné.',
  horizon: 'Deux cases cochées sur le questionnaire. Horizon de placement de 25 ans et alertes de cours toutes les secondes.',
  krach: 'Deux petites annonces. L’ETF perd 2 %, tandis que la Clio reste à prix ferme.',
  frais: 'Deux tickets du samedi. Pour {capital} constants, les frais passent de 0,20 % à 0,15 %, soit {saving} économisés par an. Le dîner livré coûte 32 €.',
  urgence: 'La jauge de précaution affiche six mois sur six. Sous la réserve intacte, des chaussettes lavées à la main sèchent sur un fil.',
  cadeau: 'Bon cadeau pour les 6 ans d’un enfant. Une part d’ETF Monde et des milliers d’entreprises. Une question manuscrite : « On va où ? »',
  moyenne: 'Deux achats à 100 € et 50 € donnent un prix moyen de {mean}. Deux boîtes de bottes illustrent la même méthode.',
  bilan: 'Relevé mensuel. Le solde monte de {change} grâce à un versement de {deposit}. Sans autre flux, le résultat est une perte de {loss}.',
  retraite: 'Calendrier de retraite. Seuls samedi et dimanche sont encadrés. Reprise du travail lundi.',
  limite: 'Budget de 50 €. Zoom entre la limite à 49,99 € et le plus bas à 50 €. Un centime a suffi pour rater l’achat avant la remontée à 65 €.',
  crypto: 'Écran du téléphone le samedi. Après la vente des cryptos, la rubrique « Si j’avais gardé » a été ouverte 17 fois.',
  famille: 'Plan de table de Noël après une perte de 40 %. Le beau-frère et le narrateur sont installés aux deux extrémités.',
  independance: 'Discussion familiale. Au projet de revenir chez ses parents avec 1 500 € par mois, les parents répondent par trois annonces de location.',
  equilibre: 'Avant et après le garage. Les {stocks} d’actions passent de {before} de {start} à {after} de {end}. Le garagiste a rééquilibré le portefeuille avec une facture de {invoice} payée en liquidités.',
  papier: 'Avis de recherche depuis 2019. La famille cherche un papier plié en quatre. Aucune vente panique depuis sa disparition.',
}

export function compose(idea, inputs = {}) {
  const values = {}
  for (const [key, , fallback, min, max, step = 1] of idea.fields) {
    const n = inputs[key]
    values[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n / step) * step)) : fallback
  }
  const id = idea.id
  const facts = calculations[id]?.(values) ?? {}
  const fill = template => template.replace(/\{(\w+)\}/g, (_, key) => facts[key])
  return {
    ...facts, values, id, tweet: fill(idea.template), alt: 'Fiction. ' + fill(descriptions[id]),
    detail: facts.detail ?? 'Scène inventée, sans donnée historique ni témoignage réel.',
  }
}

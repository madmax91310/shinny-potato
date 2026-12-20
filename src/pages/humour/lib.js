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

const scenes = {
  cafe({ amount, rate }) {
    const { paid, total, gain } = savings(amount, rate)
    const capital = fmtEUR(total)
    const terms = `${money(amount)}/mois à ${rate} % par an`
    return {
      tweet: `Paul a attendu 42 ans pour commander un café.

Imaginons qu’il place son budget café de 18 à 60 ans. Avec ${money(amount)} par mois à ${rate} % par an, ça donnerait ${capital} hors frais et impôts.

— Un café, s’il vous plaît.
— Vous avez la carte de fidélité ?
— Non, j’ai un PEA.`,
      rows: [['Versements', money(paid)], ['Intérêts', fmtEUR(gain)]],
      capital, terms,
      alt: `Ticket fictif du Café des intérêts. De 18 à 60 ans, ${terms}, soit ${money(paid)} versés et ${fmtEUR(gain)} d’intérêts. Capital simulé hors frais et impôts : ${capital}. Temps d’attente pour le premier café : 42 ans.`,
      detail: 'Simulation sans capital initial, frais ni fiscalité. 504 versements en fin de mois. Taux mensuel = (1 + taux annuel effectif)^(1/12) − 1. Chaque mois, le capital produit ses intérêts avant le versement. À 0 %, seuls les versements restent.',
    }
  },
  retour({ price }) {
    const start = money(price), low = money(price / 2)
    return {
      start, low,
      tweet: `Imagine la tête du serveur.

« Du champagne pour tout le monde ! Mon action vient de faire +100 % ! »

Achetée ${start}, tombée à ${low}, remontée à ${start}.

Bilan depuis l’achat, hors frais et dividendes : 0 €.

Avec le champagne : −320 €.`,
      alt: `Sous une pluie de confettis, le cours fictif passe de ${start} à ${low} puis revient à ${start}. Le rebond de 100 % vaut un trophée pour un gain de 0 € depuis l’achat, hors frais et dividendes.`,
      detail: `Fiction. ${start} ÷ 2 = ${low}. Depuis le creux, ${low} × 2 = ${start}. Variation depuis l’achat : ${start} − ${start} = 0 €, hors frais et dividendes. Dépense fictive de champagne : 320 €.`,
    }
  },
  passif({ checks }) {
    const views = number(checks * 365)
    return {
      tweet: `Offre d’emploi fictive. CDD en août.

Luc a automatisé son achat mensuel d’ETF. Il consulte son portefeuille ${checks} fois par jour.

En 365 jours, ça fait 12 achats et ${views} consultations.

Il cherche quelqu’un de confiance pour ne rien faire à sa place.`,
      rows: [['Achats automatiques', '12'], ['Consultations manuelles', views]],
      note: `365 jours × ${checks} coups d’œil`, line: 'La gestion passive recrute.',
      alt: `Deux compteurs fictifs sur 365 jours. Face aux 12 achats automatiques d’ETF, Luc cumule ${views} consultations à raison de ${checks} par jour. Sa gestion passive devient un emploi à plein temps.`,
      detail: `Fiction individuelle, sans statistique sur la population. Un achat par mois × 12 mois. ${checks} consultations × 365 jours = ${views}, week-ends compris.`,
    }
  },
  frais({ capital }) {
    const saved = money(capital / 1000)
    return {
      tweet: `Imagine quatre heures à comparer deux ETF.

Sur ${money(capital)} constants, passer de 0,30 % à 0,20 % de frais annuels, c’est ${saved} d’économie par an.

Tu as fait tes calculs en terrasse.

L’addition du café : 5 €.`,
      rows: [['Temps de recherche', '4 h'], ['Économie annuelle', saved]],
      note: `${money(capital)} × 0,10 %`, line: 'Café : 5 €',
      detail: 'Fiction. Encours constant × 0,001, sans autre coût de placement.',
    }
  },
  alerte({ drop }) {
    const target = money(100 - drop)
    return {
      tweet: `Imaginons une action à 100 €.

« À −${drop} %, j’achète les yeux fermés. »

L’alerte sonne à ${target}.

« Attends, je vais quand même regarder pourquoi. »`,
      rows: [['Cours de départ', '100 €'], ['Alerte déclenchée', target]],
      note: `Baisse de ${drop} %`, line: 'Ordres passés : aucun.',
      detail: 'Fiction. Seuil = 100 € × (1 − baisse en pourcentage / 100).',
    }
  },
  vote({ shares }) {
    const weight = (shares / 10000).toLocaleString('fr-FR', { maximumFractionDigits: 4 }) + ' %'
    return {
      tweet: `Imagine le silence dans la salle.

Sur un million de voix, René en détient ${shares}. Soit ${weight} des droits de vote.

À l’assemblée générale, il prend le micro.

« Je suis prêt à céder le contrôle. »`,
      rows: [['Voix de René', String(shares)], ['Droits de vote', weight]],
      note: '1 million de voix', line: 'Le micro est à vous.',
      detail: 'Fiction. Une voix par action. Part = actions détenues ÷ 1 000 000 × 100.',
    }
  },
}

export function compose(idea, inputs = {}) {
  const values = {}
  for (const [key, , fallback, min, max] of idea.fields) {
    const n = inputs[key]
    values[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
  }
  const scene = scenes[idea.id](values)
  const alt = scene.alt ?? `Scène fictive. ${scene.note}. ${scene.rows.map(([label, value]) => label + ' : ' + value).join('. ')}. ${scene.line}`
  return { ...scene, alt, values, id: idea.id }
}

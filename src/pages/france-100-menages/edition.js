import bank from './editions.json' with { type: 'json' }
import sources from './references.json' with { type: 'json' }
import review from './review.json' with { type: 'json' }
import { HOUSEHOLD_STATISTICS } from '../../data/household-statistics.js'

export const format = (n, digits) =>
  n
    .toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits ?? 2 })
    .replaceAll('\u202f', ' ')
export const catalog = bank
export const archive = HOUSEHOLD_STATISTICS.find((r) => r.id === 'bills-on-time')
const dependencies = { N05: 'W', P74: 'W', N08: 'H' }
export function needsReview(item, observations = HOUSEHOLD_STATISTICS, changes = review) {
  const keys = [item.source, dependencies[item.code]]
  if (['E10', 'E11', 'E26', 'E29'].includes(item.code)) keys.push('X')
  if (keys.some((key) => changes[key]))
    return 'La publication source a changé. Vérification du tableau nécessaire.'
  for (const entry of bank) {
    if (!entry.evidence || !keys.includes(entry.source)) continue
    const observed = observations.find((r) => r.id === entry.id)?.automatedEvidence
    for (const [field, value] of Object.entries(entry.evidence)) {
      if (observed?.[field] !== value)
        return (
          entry.title +
          ' • ' +
          field +
          ' (fiche ' +
          value +
          ', collecte ' +
          (observed?.[field] ?? 'absente') +
          ').'
        )
    }
  }
  return ''
}

export function loan(capital, rate, years) {
  const i = rate / 1200,
    months = 12 * years
  const payment = i === 0 ? capital / months : (capital * i) / -Math.expm1(-months * Math.log1p(i))
  return { payment, interest: payment * months - capital }
}
function history(item, start) {
  const index = item.years.indexOf(start)
  if (index < 0 || index >= item.years.length - 1) throw Error('Période non comparable')
  const years = item.years.slice(index),
    end = years.at(-1)
  const values = item.values.map((series) => series.slice(index))
  if (values.some((row) => row.length !== years.length || !row.every(Number.isFinite)))
    throw Error('Observation manquante')
  const [first, second] = values,
    a = first[0],
    b = first.at(-1)
  const period = start + '–' + end
  let text,
    method = item.method,
    caption = item.caption
  const delta = (n) => (n > 0 ? '+' : '') + format(n, 1)
  if (item.code === 'N08') {
    const c = second[0],
      d = second.at(-1)
    if (a === c || b <= a || d >= c) throw Error('Tendance à revoir')
    text = `En ${start}, quel placement trouvait-on le plus souvent chez les ménages en France métropolitaine, l’assurance-vie ou l’épargne logement ?

${a > c ? 'L’assurance-vie' : 'L’épargne logement'} arrivait en tête. ${format(a)} % des ménages avaient une assurance-vie et ${format(c)} % un produit d’épargne logement.

Début ${end}, l’Insee en comptait respectivement ${format(b)} % et ${format(d)} %. Sur la période, la part des ménages avec une assurance-vie a progressé de ${format(b - a)} ${b - a < 2 ? 'point' : 'points'}. Celle des ménages avec une épargne logement a reculé de ${format(c - d)} points.

Si vous avez fermé votre PEL, qu’avez-vous fait de l’argent ?`
    caption = 'Part des ménages détenteurs • enquêtes en métropole'
  } else {
    if (a <= 0) throw Error('Base non positive')
    const rate = delta((100 * (b - a)) / a)
    if (item.code === 'P07') {
      if (b <= a) throw Error('Tendance à revoir')
      text = `💶 Combien valait une heure au Smic en ${start} ? En moyenne ${format(a, 2)} € bruts, contre ${format(b, 2)} € en ${end}.

Sur une semaine de 35 heures, ça représente environ ${format(35 * (b - a), 2)} € bruts de plus.

Le Smic peut changer plusieurs fois dans l’année. La comparaison porte sur les moyennes annuelles publiées par l’Insee pour la France hors Mayotte. La hausse de ${rate.slice(1)} % est en euros courants, sans déduire la hausse des prix.`
    } else {
      caption += ' • indice 100 en 1996'
      text = `💶 Une fois la hausse des prix déduite, comment a évolué le salaire médian du privé en France entre ${start} et ${end} ?

${rate} % sur la période. L’indice de l’Insee passe de ${format(a, 1)} à ${format(b, 1)}, avec une base de 100 en 1996.

On compare le salaire net avant impôt au milieu du classement, en équivalent temps plein, à deux dates. La personne qui occupait cette place en ${start} a très bien pu décrocher une promotion depuis.`
    }
    method += ' (' + format(b) + ' / ' + format(a) + ' − 1) × 100 = ' + rate + ' %.'
  }
  return { years, values, text, method, caption, period }
}
export function edition(item, year = item.years?.[0]) {
  const result = { ...item, reference: sources[item.source] }
  if (item.values.flat().some((v) => typeof v !== 'string' && !Number.isFinite(v)))
    throw Error('Chiffre manquant')
  const figures = item.values.flat().filter((v) => typeof v === 'number')
  result.text = item.text.replace(/\{v(\d+)\}/g, (_, index) => {
    if (!Number.isFinite(figures[index])) throw Error('Chiffre manquant')
    return format(figures[index])
  })
  if (item.years) Object.assign(result, history(item, year))
  if (item.code === 'P64') {
    result.values = item.values.map((c) =>
      [20, 25].map((y) => Math.ceil((loan(c, 3.5, y).payment + (c * 0.003) / 12) / 0.35)),
    )
    const [a, b] = result.values[2]
    result.text = `🏠 Pour emprunter 300 000 € sur 25 ans, quel revenu faut-il si vous consacrez 35 % de vos revenus au crédit ?

Dans cette simulation, comptez ${format(b)} € nets par mois avant impôt pour le foyer. Sur 20 ans, il faudrait ${format(a)} €.

Le calcul suppose un taux fixe hypothétique de 3,5 % par an et une assurance à 0,30 % du capital initial, soit 75 € par mois en plus de la mensualité du prêt.

On suppose que vous n’avez aucun autre crédit et que vous payez les frais à part. La banque regardera aussi ce qu’il vous reste pour vivre.`
  }
  return result
}

import { investmentHistory } from './currency.js'
import { publicationNote, subject, difference } from './lib.js'
import { qualifyHistoryWindow } from '../../data/history-window-quality.js'
import { ASSETS, LATEST_YM, MONTHS_FULL, getAssetMinDate, SPARSE_MONTHLY_DATA_IDS, INCONSISTENT_MONTHLY_DATA_IDS } from '../../data/calculator-history.js'
import { computeAssetSeries, monthsBetween, fmtEUR } from './lib.js'

// Fixed editorial dates, shared by every asset: never optimize the entry dates
// using that asset's future returns or present these as its exact peak/trough.
export const CRISES = [
  { id: 'covid', label: 'Covid (2020)', dates: ['2019-12', '2020-03', '2020-06'] },
  { id: 'inflation', label: 'Inflation et hausse des taux (2022)', dates: ['2021-12', '2022-06', '2023-01'] },
]
export const ENTRY_LABELS = ['Avant la crise', 'Pendant la crise', 'Après la crise']
export const crisisDateLabel = ym => `${MONTHS_FULL[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`

export function lossMonths(result) {
  let total = 0, longest = 0, current = 0
  result.series.forEach((value, i) => {
    if (value < result.invested[i] - Math.max(1, result.invested[i]) * 1e-10) {
      total++; current++; longest = Math.max(longest, current)
    } else current = 0
  })
  return { total, longest, stillUnderwater: current > 0 }
}

export function compareCrisis({ assetId, crisisId, amount, mode, currency }) {
  const asset = ASSETS[assetId], crisis = CRISES.find(c => c.id === crisisId)
  const blocked = message => ({ available: false, message })
  if (!asset || !crisis) return blocked('Choisis un actif avec un historique et une crise.')
  if (!Number.isFinite(amount) || amount <= 0) return blocked('Indique un montant supérieur à 0.')
  if (!['lump', 'dca'].includes(mode)) return blocked('Choisis un mode de versement.')
  if (SPARSE_MONTHLY_DATA_IDS.has(assetId) || INCONSISTENT_MONTHLY_DATA_IDS.has(assetId)) {
    return blocked('Cette option nécessite un historique mensuel fiable pour mesurer les périodes en perte.')
  }
  const endYm = [asset.points.at(-1).date, LATEST_YM].sort()[0]
  if (crisis.dates[0] < getAssetMinDate(assetId) || crisis.dates.at(-1) > endYm) {
    return blocked('L’historique de cet actif ne couvre pas les trois dates de cette crise. Choisis une autre crise ou un autre actif.')
  }
  const points = new Map(asset.points.map(p => [p.date, p.price]))
  if (!monthsBetween(crisis.dates[0], endYm).every(ym => Number.isFinite(points.get(ym)) && points.get(ym) > 0)) {
    return blocked('Des clôtures mensuelles manquent sur cette période. Choisis une autre crise ou un autre actif.')
  }
  const quality=qualifyHistoryWindow(asset, crisis.dates[0], endYm)
  if(!quality.qualified)return blocked(quality.reason)
  let selected
  try { selected = investmentHistory(asset, currency, crisis.dates[0], endYm) }
  catch (error) { return blocked(error.message) }
  const entries = crisis.dates.map((startYm, i) => {
    const result = computeAssetSeries(selected.points, startYm, endYm, amount, mode)
    return { label: ENTRY_LABELS[i], startYm, result, loss: lossMonths(result) }
  })
  if (entries.some(({result}) => ![...result.series, ...result.invested].every(Number.isFinite))) return blocked('Réduisez le montant saisi.')
  return { available: true, asset: selected, assetId, crisis, amount, mode, endYm, entries }
}

export function crisisMethodNote(asset) {
  if (asset.methodNote) return asset.methodNote
  if (asset.priceMethod === 'adjusted') return asset.isin && asset.instrumentType !== 'EQUITY'
    ? 'Cours ajustés, revenus réinvestis, frais du produit inclus ; hors frais du courtier et fiscalité.'
    : 'Dividendes réinvestis et divisions d’actions pris en compte ; hors frais et fiscalité.'
  return asset.returnNote || 'Simulation sur les cours historiques de l’actif ; hors frais et fiscalité.'
}

export function buildCrisisTweet(comparison) {
  if (!comparison.available) return ''
  const { asset, assetId, crisis, amount, mode, endYm, entries } = comparison
  const [first, middle, last] = entries
  const monthly = mode === 'dca'
  const average = asset.historyConvention === 'monthly-average'
  const money = n => fmtEUR(n, asset.currency)
  const date = e => crisisDateLabel(e.startYm)
  const when = average ? 'en' : 'fin'
  const end = crisisDateLabel(endYm)
  const name = subject(asset)
  const capital = e => money(e.result.finalValue)
  const paid = e => money(e.result.totalInvested)
  const delta = (a,b) => difference(a, b, asset.currency)
  const rowDate = e => date(e)[0].toUpperCase() + date(e).slice(1)
  const lines = [monthly
    ? '📅 Si vous investissez chaque mois, regardez ce que change la date du premier versement en pleine crise 👇'
    : '📉 Si vous attendez une baisse pour investir, comparez ces trois dates d’achat 👇']
  const a = first.result, b = middle.result
  const delay = a.months.length - b.months.length
  const interval = delay === 3 ? 'trois' : delay === 6 ? 'six' : String(delay)
  if (monthly) {
    const gap = a.finalValue - b.finalValue
    const extra = a.totalInvested - b.totalInvested
    const net = gap - extra
    const same = capital(first) === capital(middle)
    lines.push(same
      ? `${delay} mois de versements en plus sur ${name}, pour le même capital à l’unité près.`
      : `${delta(a.finalValue, b.finalValue)} de ${gap > 0 ? 'plus' : 'moins'} sur votre compte en commençant ${interval} mois plus tôt sur ${name}.`)
    if (gap > extra && !same && Math.abs(net) >= 1) {
      lines.push('Quelle part de cet écart vient de vos versements ?')
    }
    lines.push(`En démarrant en ${date(first)} plutôt qu’en ${date(middle)}, vous auriez versé ${delta(a.totalInvested, b.totalInvested)} de plus.`,
      `Avec ${money(amount)} par mois ${average ? 'jusqu’en' : 'jusqu’à fin'} ${end} 👇`,
      entries.map(e => `${rowDate(e)} → ${paid(e)} versés → ${capital(e)}`).join('\n'))
    const bothGain = a.finalValue > a.totalInvested && b.finalValue > b.totalInvested
    if (Math.abs(net) < 0.5) {
      lines.push(`Une fois vos versements déduits, moins de ${money(1)} sépare les deux premiers départs.`)
    } else {
      const winner = net > 0 ? first : middle
      const narrows = net > 0 && Math.round(gap) > Math.round(net)
      lines.push(`Une fois les versements déduits, l’écart de ${bothGain ? 'gain' : 'résultat'} ${narrows ? 'tombe à' : 'est de'} ${delta(gap, extra)} en faveur du départ en ${date(winner)}.`)
    }
  } else {
    const at = e => a.series[a.months.indexOf(e.startYm)]
    const mid = at(middle), later = at(last)
    lines.push(`${average ? 'En' : 'Fin'} ${date(first)}, vous placez ${money(amount)} en une seule fois sur ${name}.`)
    if (Number.isFinite(mid) && Number.isFinite(later) && money(mid) !== money(amount)) {
      const follow = mid < later && later < amount && money(later) !== money(amount) ? 'vous êtes encore à' : 'votre placement vaut'
      lines.push(`${interval[0].toUpperCase() + interval.slice(1)} mois plus tard, ${mid < amount ? 'il vous reste' : 'votre placement vaut'} ${money(mid)}.\n${average ? 'En' : 'Fin'} ${date(last)}, ${follow} ${money(later)}.`)
    }
    lines.push(`Et si vous aviez attendu pour investir ces ${money(amount)} ?`,
      `Capital ${when} ${end} selon le mois d’achat 👇\n\n` + entries.map(e => `${rowDate(e)} → ${capital(e)}`).join('\n'))
    const months = a.months.length - last.result.months.length
    if (capital(first) === capital(last)) lines.push(`À ${months} mois d’intervalle, les achats de ${date(first)} et de ${date(last)} donnent le même capital arrondi.`)
    else lines.push(`Attendre ${months} mois pour investir vos ${money(amount)}, de ${date(first)} à ${date(last)}, vous aurait laissé ${delta(last.result.finalValue, a.finalValue)} de ${last.result.finalValue > a.finalValue ? 'plus' : 'moins'} à l’arrivée.`)
  }
  const timing = average ? '' : monthly ? 'Versements en fin de mois. ' : 'Achat en fin de mois. '
  lines.push(timing + publicationNote(asset, assetId))
  return lines.join('\n\n')
}

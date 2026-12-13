import { investmentHistory } from './currency.js'
import { publicationNote } from './lib.js'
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
  const money = n => fmtEUR(n, asset.currency)
  const date = e => crisisDateLabel(e.startYm)
  const heading = e => date(e)[0].toUpperCase() + date(e).slice(1)
  const capital = e => money(e.result.finalValue)
  const paid = e => money(e.result.totalInvested)
  const gap = first.result.finalValue - (monthly ? middle : last).result.finalValue
  const lines = []
  if (monthly) {
    lines.push(Math.abs(gap) < 1 ? 'Des capitaux presque identiques, avec des efforts d’épargne différents.'
      : `En commençant en ${date(first)}, vous auriez terminé avec ${money(Math.abs(gap))} de ${gap > 0 ? 'plus' : 'moins'} qu’en commençant en ${date(middle)}.`,
      `Mais vous auriez aussi versé ${money(first.result.totalInvested - middle.result.totalInvested)} de plus.`)
  } else {
    lines.push(crisis.id === 'covid' ? 'Investir juste avant le krach du Covid, ça donnait quoi à l’arrivée ?'
      : 'J’ai comparé trois dates de départ autour de la hausse des taux de 2022.')
  }
  const average = asset.historyConvention === 'monthly-average'
  lines.push(`${asset.label} · ${money(amount)} ${monthly ? 'par mois' : 'en une seule fois'}. Voilà ce que vous auriez eu ${average ? 'en' : 'fin'} ${crisisDateLabel(endYm)} 👇`,
    entries.map(e => `${heading(e)}${monthly ? ' · ' + paid(e) + ' versés' : ''} → ${capital(e)}`).join('\n'))
  const intermediate = first.result.series[first.result.months.indexOf(middle.startYm)]
  const subsequent = first.result.series[first.result.months.indexOf(last.startYm)]
  if (!monthly && !average && intermediate < amount && subsequent > intermediate) {
    lines.push(`En partant en ${date(first)}, vos ${money(amount)} seraient passés à ${money(intermediate)} en ${date(middle)}, puis à ${money(subsequent)} en ${date(last)}.`)
  }
  if (!monthly && Math.abs(gap) >= 1) lines.push(`${money(Math.abs(gap))} séparent les départs de ${date(first)} et de ${date(last)}.`)
  lines.push((average ? '' : 'Versements en fin de mois. ') + publicationNote(asset, assetId))
  return lines.join('\n\n')
}

import { ASSETS } from './market-history.js'
import { DIVERSIFICATION_HISTORY } from './diversification-history.js'
import { MSCI_HISTORY } from './msci-history.js'
import { COMPANY_HISTORY } from './company-history.js'
import { MONTHLY_HISTORY_ADDITIONS } from './monthly-history-additions.js'
// Calcul sur les seules clôtures mensuelles ajustées, jamais sur des prix interpolés.
// Le drawdown mensuel peut sous-estimer une baisse entre deux clôtures.
const baselineHistories = { ...COMPANY_HISTORY, ...MONTHLY_HISTORY_ADDITIONS, ...DIVERSIFICATION_HISTORY, msciWorldSmallCap: MSCI_HISTORY.msciWorldSmallCap }
const histories = Object.fromEntries(Object.keys(baselineHistories).map(id => [id, ASSETS[id]]))
export const HISTORY_STATISTIC_IDS = Object.keys(histories)
const monthIndex = date => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
export function monthlyDrawdown(points) {
  if (!points.length || points.some(p => !Number.isFinite(p.price) || p.price <= 0)) throw new Error('Série de prix invalide')
  let peak = 0
  let result = { drawdown: 0, peak: points[0], trough: points[0], recovery: points[0], monthsToRecovery: 0 }
  for (let i = 1; i < points.length; i++) {
    if (points[i].price > points[peak].price) peak = i
    const drawdown = (points[i].price / points[peak].price - 1) * 100
    if (drawdown < result.drawdown) {
      const recovery = points.slice(i + 1).find(p => p.price >= points[peak].price) ?? null
      result = { drawdown, peak: points[peak], trough: points[i], recovery,
        monthsToRecovery: recovery ? monthIndex(recovery.date) - monthIndex(points[peak].date) : null }
    }
  }
  return result
}

// Les audits de propagation comparent les deux stratégies sur la même période.
export const HISTORY_STATISTICS = Object.fromEntries(HISTORY_STATISTIC_IDS.map(id => {
  const { points, currency } = histories[id]
  const drawdown = monthlyDrawdown(points)
  const initial = points.length * 100
  const last = points.at(-1)
  const lump = initial * last.price / points[0].price
  const dca = points.reduce((units, point) => units + 100 / point.price, 0) * last.price
  return [id, { start: points[0].date, end: last.date, currency, initial, lump, dca, drawdown }]
}))

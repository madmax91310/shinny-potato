import { annualPerformanceInCurrency } from '../../data/annual-performance-currency.js'
import { ETF_PUBLICATION_DATA } from './records.js'

export function getAnnualPerformance(etf) {
  return annualPerformanceInCurrency(ETF_PUBLICATION_DATA[etf.isin]?.performance ?? null, etf.performanceCurrency)
}

export function formatAnnualPerformance(series) {
  const entries = performanceEntries(series)
  if (!entries.length) return series.note
  return entries.map(({ label, value, asOf }) => `${label} ${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %${asOf ? ` (au ${formatPerformanceDate(asOf)})` : ''}`).join(' · ')
}

export function annualPerformanceRange(series) {
  const first = series.values.findIndex(Number.isFinite)
  if (first < 0) return series.observations?.length ? 'sur les périodes publiées' : 'non encore publiées'
  const last = series.values.findLastIndex(Number.isFinite)
  return first === last ? String(series.calendarYears?.[first] ?? 2020 + first) : `${series.calendarYears?.[first] ?? 2020 + first}–${series.calendarYears?.[last] ?? 2020 + last}`
}

export function formatPerformanceDate(date) {
  return date.split('-').reverse().join('/')
}

export function performanceEntries(series, now = new Date()) {
  const annual = series.values.flatMap((value, index) => Number.isFinite(value) && (series.calendarYears?.[index] ?? 2020 + index) < now.getUTCFullYear() ? [{ label: String(series.calendarYears?.[index] ?? 2020 + index), value }] : [])
  return annual.length ? annual : series.observations ?? []
}

export function performanceImageHeading(series) {
  if (series.sourceKind === 'adjusted-market-price') return `Cours ajustés · ${annualPerformanceRange(series)} · ${series.currency}`
  if (series.values.some(Number.isFinite)) return `Performances annuelles · ${annualPerformanceRange(series)} · ${series.currency}`
  const asOf = series.observations?.[0]?.asOf
  return asOf ? `Performances · ${series.currency} · au ${formatPerformanceDate(asOf)}` : 'Historique de performance'
}

// Les observations datées (YTD, depuis le lancement…) ne deviennent pas des années complètes.
export function formatTweetPerformance(series, { includeIcon = true, annualOnly = false, noIncome = false, now = new Date() } = {}) {
  const entries = performanceEntries(series, now)
    .filter(({ label }) => !annualOnly || /^\d{4}$/.test(label))
  if (annualOnly && !entries.length) return ''
  const heading = series.sourceKind === 'adjusted-market-price' ? 'Performances annuelles · cours ajustés, distributions réinvesties' : !entries.length ? 'Historique de performance' : series.values.some(Number.isFinite) ? 'Performances annuelles' : 'Performances sur les périodes publiées'
  const lines = entries.map(({ label, value, asOf }) => `${value < 0 ? '🔴' : '🟢'} ${label} : ${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %${asOf ? ` (au ${formatPerformanceDate(asOf)})` : ''}`)
  const method = series.sourceKind === 'adjusted-market-price' ? ''
    : /NAV/i.test(series.method ?? '') ? !noIncome && /income|revenus/i.test(series.method ?? '')
      ? annualOnly ? 'Revenus réinvestis, frais inclus.' : 'Valeur liquidative, revenus réinvestis, frais du fonds inclus.'
      : annualOnly ? 'Frais inclus.' : 'Valeur liquidative, frais inclus.'
    : /share total return/i.test(series.method ?? '') ? noIncome ? 'Frais inclus.' : 'Performance de la part, revenus réinvestis, frais du fonds inclus.' : ''
  return `${includeIcon ? '📈 ' : ''}${heading} (${series.currency})\n${lines.length ? lines.join('\n') : series.note}${method ? '\n'+method : ''}`
}

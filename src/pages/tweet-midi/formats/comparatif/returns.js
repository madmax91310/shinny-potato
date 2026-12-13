import { calendarRate, convertCalendarReturn, yearEndReferenceDate } from '../../../../data/calendar-fx.js'
import { lastCompleteYear } from '../../../../data/annual-window.js'

export const amount = (value, digits = 2) => Number.isFinite(value)
  ? value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—'
export function pct(x, signed = false) {
  if (!Number.isFinite(x)) return '—'
  if (x && Math.abs(x) < .005) return x < 0 ? '> −0,01 %' : '< 0,01 %'
  return (signed && x > 0 ? '+' : '') + amount(x).replace('-', '−') + ' %'
}

function qualified(f) {
  const p = f.perf
  return p?.basis === 'fund' && p.checkedAt && p.currency &&
    /^calendar-year .*total return, (gross |net )?income reinvested, (fund fees included|net of (fund fees|ongoing charges))$/.test(p.method) &&
    (/NAV/.test(p.method) || f.provider === 'Amundi') && p.years
}

export function calendar(funds, requested) {
  const currencies = new Set(funds.map(f => f.perf?.currency))
  const currency = requested === 'native' ? (currencies.size === 1 && currencies.has('USD') ? 'USD' : 'EUR') : requested
  const fail = reason => ({ currency, reason, periods: [] })
  if (!funds.every(qualified)) return fail('Les rendements annuels officiels avec revenus réinvestis ne sont pas documentés pour chaque part.')
  if (new Set(funds.map(f => f.perf.method)).size > 1) return fail('Méthodes de valorisation ou conventions de revenus différentes.')
  const closed = lastCompleteYear()
  const years = Object.keys(funds[0].perf.years).map(Number).filter(y =>
    y <= closed && funds.every(f => (!f.launch || f.launch <= y + '-01-01') &&
      Number.isFinite(f.perf.years[y]) && f.perf.years[y] >= -100 &&
      Number.isFinite(convertCalendarReturn(f.perf.years[y], y, f.perf.currency, currency)))).sort((a,b) => b-a)
  if (!years.length) return fail('Aucune année civile commune avec deux bornes de change vérifiées.')
  const periods = years.map(String)
  for (const n of [3,5]) if (years[n-1] === years[0]-n+1) periods.push(years[n-1] + '–' + years[0])
  return { currency, periods }
}

export function returns(funds, currency, period) {
  const [start, end = start] = period.split('–').map(Number)
  const fx = new Set()
  const values = funds.map(({ perf }) => {
    let factor = 1
    for (let y = start; y <= end; y++) {
      if (currency !== perf.currency) {
        for (const year of [y-1, y]) {
          for (const code of [perf.currency,currency].filter(c=>c!=='EUR'))
            fx.add(yearEndReferenceDate(year) + ' · 1 EUR = ' + String(calendarRate(year, code)).replace('.', ',') + ' ' + code)
        }
      }
      const value = convertCalendarReturn(perf.years[y], y, perf.currency, currency)
      if (!Number.isFinite(value)) throw new Error('Change ou historique incomplet')
      factor *= 1 + value / 100
    }
    return { total: (factor - 1) * 100, annual: (factor ** (1 / (end-start+1)) - 1) * 100 }
  })
  return { period, multi: start !== end, values, currency, fx: [...fx] }
}

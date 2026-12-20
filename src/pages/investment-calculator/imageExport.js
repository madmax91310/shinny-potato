import { ensureCalculatorAsset } from '../../data/calculator-history.js'
import { ASSETS, INCONSISTENT_MONTHLY_DATA_IDS, SPARSE_MONTHLY_DATA_IDS } from '../../data/calculator-history.js'

// Omit the measurement annotation, while preserving product, share and hedge
// identifiers. Full conventions and attribution remain in the app and tweet.
export function investmentImageLabel(label) {
  return label.replace(/\s*\((?:once(?:,\s*moyenne mensuelle)?|moyenne mensuelle)\)/gi, '').trim()
}
export function investmentChartKind(state, d) {
  if (d.isCustom) return 'endpoints'
  if (SPARSE_MONTHLY_DATA_IDS.has(state.assetId) || INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId)) return 'annual'
  // Follow the observed grain of THIS window, even if a future series changes.
  const points = ASSETS[state.assetId].points.filter(p => p.date >= d.startYm && p.date <= d.endYm)
  const complete = points.length === ymIndex(d.endYm) - ymIndex(d.startYm) + 1
    && points[0]?.date === d.startYm && points.at(-1)?.date === d.endYm
    && points.every((p, i) => !i || ymIndex(p.date) - ymIndex(points[i - 1].date) === 1)
  return complete ? 'monthly' : 'annual'
}
export function annualInvestmentCapital(state, d) {
  if (d.isCustom) return [
    { date: d.startYm, value: d.result.totalInvested },
    { date: d.endYm, value: d.result.finalValue },
  ]
  const realDates = new Set(ASSETS[state.assetId].points.map(p => p.date))
  const candidates = d.result.months.map((date, i) => ({ date, value: d.result.series[i] }))
    .filter(p => realDates.has(p.date) && (p.date.endsWith('-12') || p.date === d.startYm || p.date === d.endYm))
  // Annual data: retain the last verified observation in each calendar year,
  // including a non-December point when the source actually ends earlier.
  const selected = new Map(candidates.map(p => [p.date.slice(0, 4), p]))
  for (const p of ASSETS[state.assetId].points.filter(p => p.date >= d.startYm && p.date <= d.endYm)) {
    const previous = selected.get(p.date.slice(0, 4))
    if (!previous || p.date > previous.date) {
      const i = d.result.months.indexOf(p.date)
      if (i >= 0) selected.set(p.date.slice(0, 4), { date: p.date, value: d.result.series[i] })
    }
  }
  return [...selected.values()].sort((a, b) => a.date.localeCompare(b.date))
}
import { fmtPct, pct, ymIndex, investmentBalance } from './lib.js'
import { date, gold, grey, red, mint, serif, sans, white, poster } from './poster.js'

export async function renderInvestmentImage(state, d) {
  if (!d.isCustom) await ensureCalculatorAsset(state.assetId)
  const { result, effectiveMode, startYm, endYm, asset, livretA } = d
  const label = d.isCustom ? state.customLabel?.trim() || 'Placement personnel' : investmentImageLabel(asset.label)
  const { ctx, canvas, text, line, dot, money } = await poster(state.assetId, label, d.currency)
  const monthly = effectiveMode === 'dca'
  const { finalValue, totalInvested, series, months, invested } = result
  const balance = investmentBalance(result, d.currency)
  const tone = balance.sign < 0 ? red : gold
  const unit = ['EUR','USD'].includes(d.currency) || money(d.amount).includes(d.currency) ? '' : ' · ' + d.currency
  text(money(d.amount) + (monthly ? ' par mois' : ' en une fois') + unit, 60, 205, 47, white, sans, 675)
  text(date(startYm) + '  →  ' + date(endYm), 60, 278, 36, grey, sans, 675)
  text(money(finalValue), 50, 418, 157, tone, serif)
  const caption = state.overridePriceRaw ? 'Au prix saisi' : 'Capital final'
  text(caption + '   ·   ' + balance.label, 60, 555, 39, balance.sign < 0 ? red : white, sans, 960)

  const kind = investmentChartKind(state, d)
  const savings = monthly && kind === 'monthly' && livretA
  const rows = kind === 'monthly' ? months.map((date, i) => ({ date, value: series[i] })) : annualInvestmentCapital(state, d)
  if (kind === 'endpoints' || rows.length < 2) {
    line(60, 655, 1020)
    text(kind === 'endpoints' ? 'Deux prix saisis' : 'Une seule observation', 60, 739, 55, white, serif)
    text('Mise initiale', 60, 860, 40, grey)
    text(money(totalInvested), 1020, 860, 50, white, sans, 615, 'right')
    text('Valeur finale', 60, 979, 40, grey)
    text(money(finalValue), 1020, 979, 50, tone, sans, 615, 'right')
    line(60, 1085, 1020)
  } else {
    const max = Math.max(totalInvested, ...rows.map(p => p.value), savings?.finalValue ?? 0)
    const power = 10 ** Math.floor(Math.log10(max / 3))
    const step = Math.ceil(max / 3 / power) * power
    const left = 166, bottom = 1008
    const x = ym => left + (ymIndex(ym) - ymIndex(startYm)) * (1006 - left) / (ymIndex(endYm) - ymIndex(startYm))
    const y = n => bottom - n / (3 * step) * 353
    for (let i = 0; i <= 3; i++) {
      const n = step * i
      line(left, y(n), 1006)
      const tick = n.toLocaleString('fr-FR', { notation: max >= 100000 ? 'compact' : 'standard', maximumSignificantDigits: 3 })
      text(tick, left - 20, y(n), 32, grey, sans, 135, 'right', 600)
    }
    const ticks = rows.length > 2 ? [rows[0], rows[Math.floor(rows.length / 2)], rows.at(-1)] : rows
    for (const point of ticks) {
      const align = point === rows[0] ? 'left' : point === rows.at(-1) ? 'right' : 'center'
      if (align === 'center' && Math.abs(x(point.date) - 586) > 85) continue
      text(date(point.date, true), x(point.date), 1060, 33, grey, sans, 265, align, 600)
    }
    function curve(values, color, dashed = false, shade = false) {
      const path = new Path2D()
      values.forEach((v, i) => path[i ? 'lineTo' : 'moveTo'](x(months[i]), y(v)))
      if (shade) {
        const fill = new Path2D(path)
        fill.lineTo(1006, bottom)
        fill.lineTo(left, bottom)
        const gradient = ctx.createLinearGradient(0, 655, 0, bottom)
        gradient.addColorStop(0, color + '55')
        gradient.addColorStop(1, color + '04')
        ctx.fillStyle = gradient
        ctx.fill(fill)
      }
      ctx.strokeStyle = color
      ctx.lineWidth = dashed ? 5 : 7
      ctx.lineJoin = 'round'
      ctx.setLineDash(dashed ? [16,12] : [])
      ctx.stroke(path)
      ctx.setLineDash([])
      dot(1006, y(values.at(-1)), 10, color)
    }
    if (kind === 'monthly') {
      curve(invested, grey, true)
      if (savings) curve(savings.series, mint)
      curve(series, tone, false, true)
      line(60, 1118, 111, tone, 6)
      text('Capital', 129, 1118, 34, tone)
      line(385, 1118, 436, grey, 6, [12,8])
      text(monthly ? 'Versements' : 'Mise initiale', 454, 1118, 34, grey)
      if (savings) {
        line(785, 1118, 836, mint, 6)
        text('Livret A', 854, 1118, 34, mint)
      }
    } else {
      rows.forEach(p => dot(x(p.date), y(p.value), 11, tone))
      text(rows.every(p => p.date.endsWith('-12')) ? 'Capital en fin d’année' : 'Capital aux dates observées', 60, 1118, 34)
    }
  }
  const rate = pct(finalValue, totalInvested)
  const variation = balance.sign === null || !Number.isFinite(rate) ? 'Variation indisponible'
    : !balance.sign ? '0,0 %'
    : Math.abs(rate) < 0.05 ? (balance.sign < 0 ? 'Baisse' : 'Hausse') + ' < 0,1 %'
    : fmtPct(rate)
  const stat = savings ? 'Livret A ' + money(savings.finalValue) : variation
  text('Versé ' + money(totalInvested) + '    ·    ' + stat, 58, 1201, 39)
  return canvas
}

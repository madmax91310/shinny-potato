// A one-year cumulative return is the supplied annual return, without a
// floating-point round trip that can move a value across a rounding boundary.
export const cumulativePerformance = rows => rows.length === 1 ? rows[0].pct :
  (rows.reduce((acc, row) => acc * (1 + row.pct / 100), 1) - 1) * 100

const decimal = digits => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const standard = decimal(1), precise = decimal(2)

// Keep small nonzero returns visible without changing the underlying calculation.
export function formatPerformancePct(value, extraPrecision = false) {
  const magnitude = Math.abs(value)
  if (magnitude > 0 && magnitude < 0.005) return `${value < 0 ? '−' : '+'}< 0,01 %`
  const formatter = extraPrecision || (magnitude > 0 && magnitude < 0.05) ? precise : standard
  return `${value < 0 ? '−' : '+'}${formatter.format(magnitude)} %`
}

// Entries already share calendar bounds and have been converted and ordered.
// Compare each row independently, including the cumulative row.
export function formatPerformanceEntries(entries) {
  const panels = entries.map(entry => ({ ...entry, total: cumulativePerformance(entry.returns), annualLabels: [] }))
  const comparable = panels.length === 2 && panels[0].asset.currency === panels[1].asset.currency
  function labels(values) {
    const formatted = values.map(value => formatPerformancePct(value))
    return comparable && values[0] !== values[1] && formatted[0] === formatted[1]
      ? values.map(value => formatPerformancePct(value, true)) : formatted
  }
  panels[0].returns.forEach((_, i) => {
    const annual = labels(panels.map(panel => panel.returns[i].pct))
    panels.forEach((panel, j) => panel.annualLabels.push(annual[j]))
  })
  const totals = labels(panels.map(panel => panel.total))
  return panels.map((panel, i) => ({ ...panel, totalLabel: totals[i] }))
}

export function performancePeriod(returns, visual = false) {
  const first = returns[0].year, last = returns.at(-1).year
  if (visual) return first === last ? String(first) : `${first} à ${last}`
  return first === last ? `en ${first}` : `entre ${first} et ${last}`
}

function performanceSubject(asset) {
  const phrase = asset.tweetPhrase.replace(/ · calendrier VL$/, '')
  const type = asset.instrumentType
  if (['ETF', 'ETC', 'ETN', 'ETP'].includes(type) && !phrase.startsWith('un ')) {
    // Drop redundant legal wording only. Keep share classes, hedges and listings.
    const name = phrase.replace(/^l[’']ET[FCPN] /, '').replace(/^State Street SPDR /, 'SPDR ')
      .replace(/ UCITS ETF\b/, '').replace(/ (ETC|ETN|ETP)$/, '')
    return `l’${type} ${name}`
  }
  if (asset.basis?.startsWith('index-')) return `l’indice ${phrase}`
  return phrase
}

// Different histories of the same share may legitimately use the same name.
export function performanceSubjects(assets) {
  const identities = new Map()
  for (const asset of assets) {
    if (!asset.isin) continue
    const name = performanceSubject(asset)
    if (!identities.has(name)) identities.set(name, new Set())
    identities.get(name).add(asset.isin)
  }
  return asset => {
    const name = performanceSubject(asset)
    return identities.get(name)?.size > 1 ? `${name} (${asset.isin})` : name
  }
}

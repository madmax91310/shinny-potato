import policy from '../../src/data/freshness-policy.json' with { type: 'json' }
import { aggregateCompanies, calculateConcentration } from '../../src/data/index-concentration-core.js'
import { holdingsReconciliationDetails } from '../../src/data/holdings-reconciliation.js'

// Reviewed non-traded lines in the 10 December BlackRock NAV files. The
// ordinary security corroborates the book only. Never assign its ISIN or weight.
const reviewed = new Map([
  ['MITAC HOLDINGS CORP DUMMY', ['TW0003706008', 'MITAC HOLDINGS CORP']],
  ['ACCTON TECHNOLOGY CORP DUMMY', ['TW0002345006', 'ACCTON TECHNOLOGY']],
  ['STARLUX AIRLINES CO LTD DUMMY', ['TW0002646007', 'STARLUX AIRLINES LTD']],
])

export function emImiCompanyConcentration(record, identities, exChina = false) {
  const securities = record.rows.filter(row => row.isin !== null)
  if (new Set(securities.map(row => row.isin)).size !== securities.length) {
    return { available: false, reason: 'MSCI EM : identifiant de titre en doublon.' }
  }
  const unidentified = record.rows.filter(row => row.isin === null)
  if (!unidentified.length) return calculateConcentration(record, identities)

  const accounting = holdingsReconciliationDetails(record)
  const positions = accounting?.unidentifiedPositions ?? []
  const exactPlaceholder = positions.length === unidentified.length &&
    new Set(unidentified.map(r => r.name)).size === unidentified.length &&
    unidentified.every(row => {
      if (!reviewed.has(row.name) || (exChina && row.name !== 'ACCTON TECHNOLOGY CORP DUMMY')) return false
      const [isin, name] = reviewed.get(row.name)
      const proof = positions.find(item => item.name === row.name)
      return proof && row.weightPct === proof.weightPct && row.weightPct > 0 &&
        proof.ticker === null && proof.exchange === 'NO MARKET (E.G. UNLISTED)' &&
        proof.currency === 'TWD' && securities.some(item => item.isin === isin && item.name === name)
    })
  const weightPct = unidentified.reduce((sum, row) => sum + row.weightPct, 0)
  if (!exactPlaceholder) {
    return { available: false, reason: 'MSCI EM : ligne sans ISIN non rapprochée.' }
  }
  if (accounting.selectedWeightPct > 100.00001) {
    return { available: false, reason: 'Somme des poids incohérente' }
  }

  const concentration = calculateConcentration({ ...record, rows: securities }, identities)
  if (!concentration.available) return concentration
  const companies = aggregateCompanies(securities, identities)
  const tenth = companies[9].weightPct
  const eleventh = companies[10]?.weightPct ?? 0
  if (tenth - eleventh <= weightPct) {
    return { available: false, reason: 'MSCI EM : le poids sans ISIN peut modifier les dix premiers émetteurs.' }
  }
  return { ...concentration, unidentifiedHolding: {
    ...(positions.length === 1 ? positions[0] : { positions, weightPct }), asOf: record.asOf, sourceUrl: record.sourceUrl, sha256: record.sha256,
    tenthWeightPct: tenth, eleventhWeightPct: eleventh,
  } }
}

// History contains already qualified whole views, never interchangeable bands.
export function latestExChinaView(register) {
  const saved = register?.companies
  const views = [saved, ...Object.entries(register?.companiesHistory ?? {})
    .filter(([date, view]) => date === view?.asOf).map(([, view]) => view)]
  return views.filter(view => {
    const facts = view?.visualFacts
    return view?.available && view.sourceIsin === 'IE00BMG6Z448' &&
      (!saved?.asOf || view.asOf >= saved.asOf) && facts?.asOf === view.asOf &&
      ['countries', 'sectors'].every(key => facts[key]?.length && facts[key].every(pair =>
        pair?.[0] && Number.isFinite(pair[1]) && pair[1] >= 0 && pair[1] <= 100)) &&
      facts.holdings?.length === 10 &&
      view.top?.length === 10 && view.top.every((row, i) =>
        row.name === facts.holdings[i]?.[0] && row.weightPct === facts.holdings[i]?.[1])
  }).sort((a, b) => b.asOf.localeCompare(a.asOf))[0]
}

export function checkExChinaDates(book, allocations, status, now = Date.now()) {
  const rule = policy.fields['etf.default']
  if (status?.status !== 'validated' || status.asOf !== book.asOf || status.lastSuccessAt !== book.checkedAt)
    throw Error('Collecte des positions indisponible ou non validée')
  for (const [value, limit] of [[book.asOf, rule.dataDays], [book.checkedAt, rule.checkDays]]) {
    const age = now - Date.parse(value)
    if (!Number.isFinite(age) || age < 0 || age > limit * 86400000) throw Error('Composition expirée ou date invalide')
  }
  for (const field of ['countries', 'sectors']) {
    const band = allocations?.[field]
    if (!Array.isArray(band?.rows) || !band.rows.length ||
        band.rows.some(row => !(row.name ?? row.label)?.trim() || !Number.isFinite(row.weightPct) || row.weightPct < 0 || row.weightPct > 100))
      throw Error('Ventilation absente ou invalide : ' + field)
    if (allocations === book.compositionFacts) {
      const total = rows => rows.reduce((sum, row) => sum + row.weightPct, 0)
      // Same weights summed in different orders, allow only floating point roundoff.
      const roundoff = Number.EPSILON * (book.rows.length + band.rows.length) * 100
      if (Math.abs(total(band.rows) - total(book.rows)) > roundoff)
        throw Error('Poids incompatibles avec les positions : ' + field)
    }
  }
  if (allocations.countries.asOf !== book.asOf || allocations.sectors.asOf !== book.asOf)
    throw Error('Publications décalées, mise à jour différée sans mélange de dates')
}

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

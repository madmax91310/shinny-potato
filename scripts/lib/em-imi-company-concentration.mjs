import { aggregateCompanies, calculateConcentration } from '../../src/data/index-concentration-core.js'
import { holdingsReconciliationDetails } from '../../src/data/holdings-reconciliation.js'

// The BlackRock book lists the unlisted MiTAC placeholder separately from the
// ordinary share. Leave its NAV weight in the remainder without assigning an ISIN.
export function emImiCompanyConcentration(record, identities) {
  if (new Set(record.rows.map(row => row.isin)).size !== record.rows.length) {
    return { available: false, reason: 'MSCI EM IMI : identifiant de titre en doublon.' }
  }
  const unidentified = record.rows.filter(row => row.isin === null)
  if (!unidentified.length) return calculateConcentration(record, identities)

  const accounting = holdingsReconciliationDetails(record)
  const placeholder = accounting?.unidentifiedPositions[0]
  const [row] = unidentified
  const securities = record.rows.filter(security => security !== row)
  const ordinaryShare = securities.find(security => security.isin === 'TW0003706008')
  const exactPlaceholder = accounting?.unidentifiedPositions.length === 1 && unidentified.length === 1
    && row.name === 'MITAC HOLDINGS CORP DUMMY' && row.name === placeholder?.name
    && row.weightPct === placeholder.weightPct && row.weightPct > 0
    && placeholder.ticker === null && placeholder.exchange === 'NO MARKET (E.G. UNLISTED)'
    && placeholder.currency === 'TWD' && ordinaryShare?.name === 'MITAC HOLDINGS CORP'
  if (!exactPlaceholder) {
    return { available: false, reason: 'MSCI EM IMI : ligne sans ISIN non rapprochée.' }
  }
  if (accounting.selectedWeightPct > 100.00001) {
    return { available: false, reason: 'Somme des poids incohérente' }
  }

  const concentration = calculateConcentration({ ...record, rows: securities }, identities)
  if (!concentration.available) return concentration
  const companies = aggregateCompanies(securities, identities)
  const tenth = companies[9].weightPct
  const eleventh = companies[10]?.weightPct ?? 0
  if (tenth - eleventh <= row.weightPct) {
    return { available: false, reason: 'MSCI EM IMI : le poids sans ISIN peut modifier les dix premiers émetteurs.' }
  }
  return { ...concentration, unidentifiedHolding: {
    ...placeholder, asOf: record.asOf, sourceUrl: record.sourceUrl, sha256: record.sha256,
    tenthWeightPct: tenth, eleventhWeightPct: eleventh,
  } }
}

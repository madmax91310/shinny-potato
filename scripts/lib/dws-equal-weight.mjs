import {aggregateCompanies, calculateConcentration} from '../../src/data/index-concentration-core.js'
import {holdingsReconciliationDetails} from '../../src/data/holdings-reconciliation.js'

// The Xtrackers portfolio is a proxy, never a constituent file from S&P.
// Rank every equity at its original NAV weight. Check 100% on NET NAV,
// including the issuer's signed cash and independently identified money fund.
export function dwsEqualWeight(record, identities) {
  const ordinary = calculateConcentration(record, identities)
  if (ordinary.available || ordinary.reason !== 'Somme des poids incohérente') return ordinary
  const p = holdingsReconciliationDetails(record)
  if (!p || record.sourceUrl !== 'https://etf.dws.com/api/pdp/en-gb/etf/IE00BLNMYC90/holdings' ||
      p.selectedWeightPct <= 100 || p.selectedWeightPct > 100.5 ||
      Math.abs(p.publishedNetWeightPct - 100) > 0.00001 ||
      p.unidentifiedPositions.length || p.qualifiedExcludedPositions?.length !== 1 ||
      new Set(record.rows.map(r => r.isin)).size !== record.rows.length) return ordinary
  const [fund] = p.qualifiedExcludedPositions
  const kind = fund.sourceAssetClass
  const excluded = p.excludedWeightPctByType
  const source = p.sourceWeightPctByType
  // DWS may separate direct REIT holdings from Equities in the same
  // dated book. collect_dws_etf includes these in the selected rows.
  // Never add them to the rows again or treat the money fund as a REIT.
  const reit = 'Real Estate Investment Trust'
  const split = Object.hasOwn(source, reit)
  const equityClasses = split ? ['Equities', reit] : ['Equities']
  if (!(source.Equities > 0) || (split && !(source[reit] > 0))) return ordinary
  const equityWeight = source.Equities + (split ? source[reit] : 0)
  if (fund.isin !== 'IE00BYQNZ507' || !['Mutual Fund','Equities'].includes(kind) ||
      !fund.sourceUrl.startsWith('https://download.dws.com/') || !fund.asOf || fund.asOf > p.asOf ||
      record.rows.some(r => r.isin === fund.isin) || !(fund.weightPct > 0) ||
      Object.keys(excluded).sort().join() !== ['Cash','Future',kind].sort().join() ||
      Object.keys(source).sort().join() !== [...new Set(['Cash','Future',kind,...equityClasses])].sort().join() ||
      excluded.Future !== 0 || source.Future !== 0 || !(excluded.Cash < 0) ||
      excluded.Cash !== source.Cash || excluded[kind] !== fund.weightPct ||
      (kind === 'Mutual Fund' && source[kind] !== fund.weightPct) ||
      Math.abs(equityWeight - p.selectedWeightPct - (kind === 'Equities' ? fund.weightPct : 0)) > 1e-7) return ordinary
  const companies = aggregateCompanies(record.rows, identities)
  const top = companies.slice(0, 10)
  const topWeight = top.reduce((s, row) => s + row.weightPct, 0)
  if (top.length !== 10 || topWeight >= 100 || top.some(r => r.name === '--')) return ordinary
  return {available:true, top, topWeight, otherWeight:100 - topWeight,
    identifiedWeight:p.selectedWeightPct, signedCash:source.Cash,
    excludedMoneyMarket:fund.weightPct, publishedNetWeight:p.publishedNetWeightPct}
}

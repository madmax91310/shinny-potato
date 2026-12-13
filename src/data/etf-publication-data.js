import { AUTOMATED_ETF } from './automated-etf.js'
import { getInstrumentAnnualPerformance } from './instrument-returns.js'
import { INSTRUMENT_AUM_BY_ISIN } from './instrument-aum.js'
import { ETFS } from './etf-cards.js'
import { getInstrumentListings } from './instrument-listings.js'
import { PEA_REVIEWS_BY_ISIN } from './instrument-pea.js'
import { getInstrumentFacts } from './instrument-facts.js'

// Projection propre à Présentation ETF. Ne jamais embarquer de nouvelles URL d’API.
const nasdaq = ETFS.find(e => /PEA Nasdaq-100 UCITS ETF$/i.test(e.name))
const peer = AUTOMATED_ETF[nasdaq?.isin]
export const ETF_PUBLICATION_DATA = Object.fromEntries(ETFS.map(etf => {
  const r = AUTOMATED_ETF[etf.isin]
  const c = r?.characteristics
  const p = PEA_REVIEWS_BY_ISIN[etf.isin]
  const facts = getInstrumentFacts(etf.isin)
  const listings = getInstrumentListings(etf.isin).map(({ticker,mic,exchange,currency,checkedAt,sourceUrl}) =>
    ({ticker,mic,exchange,currency,checkedAt,sourced:Boolean(sourceUrl)}))
  return [etf.isin, {
    holdings:r?.holdings, commodityAllocation:r?.commodityAllocation,
    sourced:Boolean(r?.sourceUrl), listings, checkedAt:c?.checkedAt, fee:c?.terPct,
    incomePolicy:c?.distribution, inception:c?.inceptionDate, benchmark:c?.index || facts.benchmark, structure:c?.replicationMethod,
    aum:r?.aum && {amount:r.aum.amount,scope:r.aum.scope,currency:r.aum.currency,asOf:r.aum.asOf},
    pea:p && {eligible:p.eligible,checkedAt:p.checkedAt,issuer:/^https:\/\/(www\.(amundietf|ssga|blackrock)\.|etf\.deutsche-am\.|dataspanapi\.wisdomtree\.|dng-api\.invesco\.|docfinder\.bnpparibas-am\.)/.test(p.sourceUrl)},
    peer:/MSCI.*World/i.test(c?.index) && /Nasdaq.?100/i.test(peer?.characteristics?.index) ? peer.holdings : null,
    sectors:r?.sectors && {basis:r.sectors.basis,asOf:r.sectors.asOf,rows:r.sectors.rows.slice(0,3)},
    performance:getInstrumentAnnualPerformance(etf.isin),aumSource:INSTRUMENT_AUM_BY_ISIN[etf.isin]?.source,
  }]
}))

import { sheetPeriods } from './sheet-periods.js'
import { AUTOMATED_ETF } from './automated-etf.js'
import { getInstrumentAnnualPerformance } from './instrument-returns.js'
import { INSTRUMENT_AUM_BY_ISIN } from './instrument-aum.js'
import { ETFS } from './etf-cards.js'
import { getInstrumentListings } from './instrument-listings.js'
import peaReports from './etf-sheet-pea.json' with {type:'json'}
import { PEA_REVIEWS_BY_ISIN } from './instrument-pea.js'
import { getInstrumentFacts } from './instrument-facts.js'

import fullBooks from './dca-complete-holdings.json' with {type:'json'}

// The issuer's visible top table may already be rounded to two decimals.
// Join the full book only on the same identity page, scope and observation.
function publicationHoldings(isin, summary) {
  const book=fullBooks[isin]
  if (!summary?.sourceUrl || book?.identitySourceUrl!==summary.sourceUrl || summary.basis!=='fund' || book.asOf!==summary.asOf) return summary
  if (!book.complete || book.basis!==summary.basis || !book.sha256 || !book.sourceUrl) return null
  const top=[...book.rows].sort((a,b)=>b.weightPct-a.weightPct).slice(0,10)
  if (top.length!==10 || top.some((r,i)=>{
    const shown=summary.rows[i]
    return !shown || !r.isin || r.name!==shown.name || (shown.isin && shown.isin!==r.isin) ||
      !Number.isFinite(r.weightPct) || Math.abs(shown.weightPct-r.weightPct)>0.005000001
  })) return null
  return {...summary,rows:top.map(({name,isin,weightPct})=>({name,isin,weightPct})),sourceUrl:book.sourceUrl,sha256:book.sha256}
}

// Projection propre à Présentation ETF. Ne jamais embarquer de nouvelles URL d’API.
const nasdaq = ETFS.find(e => /PEA Nasdaq-100 UCITS ETF$/i.test(e.name))
const peer = AUTOMATED_ETF[nasdaq?.isin]
export const ETF_PUBLICATION_DATA = Object.fromEntries(ETFS.map(etf => {
  const r = AUTOMATED_ETF[etf.isin]
  const c = r?.characteristics
  const p = peaReports[etf.isin]
  const review = PEA_REVIEWS_BY_ISIN[etf.isin]
  const facts = getInstrumentFacts(etf.isin)
  const listings = getInstrumentListings(etf.isin).map(({ticker,mic,exchange,currency,checkedAt,sourceUrl}) =>
    ({ticker,mic,exchange,currency,checkedAt,sourced:Boolean(sourceUrl)}))
  return [etf.isin, {
    issuer:r?.provider, periods:sheetPeriods(etf.isin,r?.provider,getInstrumentAnnualPerformance(etf.isin)),
    holdings:publicationHoldings(etf.isin,r?.holdings), commodityAllocation:r?.commodityAllocation,
    sourced:Boolean(r?.sourceUrl), listings, checkedAt:c?.checkedAt, fee:c?.terPct,
    incomePolicy:c?.distribution, inception:c?.inceptionDate, benchmark:c?.index || facts.benchmark, structure:c?.replicationMethod,
    currencyHedge:c?.currencyHedge,
    aum:r?.aum && {checkedAt:r.aum.checkedAt,amount:r.aum.amount,scope:r.aum.scope,currency:r.aum.currency,asOf:r.aum.asOf},
    pea:p && {eligible:p.eligible,checkedAt:p.checkedAt,reason:p.reason,source:p.source,
      issuer:Boolean(p.sha256 && p.source?.startsWith('https://')),
      conflict:typeof review?.eligible==='boolean' && review.eligible!==p.eligible && review.checkedAt>=p.checkedAt},
    peer:/MSCI.*World/i.test(c?.index) && /Nasdaq.?100/i.test(peer?.characteristics?.index) ? peer.holdings : null,
    sectors:r?.sectors && {basis:r.sectors.basis,asOf:r.sectors.asOf,rows:r.sectors.rows.slice(0,3)},
    performance:getInstrumentAnnualPerformance(etf.isin),aumSource:INSTRUMENT_AUM_BY_ISIN[etf.isin]?.source,
  }]
}))

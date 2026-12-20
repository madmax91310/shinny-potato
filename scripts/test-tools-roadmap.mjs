import { INVESTORS } from '../src/data/investor-roster.js'
import { ASSETS as PORTFOLIO_ASSETS } from '../src/data/portfolio-assets.js'
import { TOOLS } from '../src/tools.js'
import assert from 'node:assert/strict'
import { ETFS } from '../src/data/etf-cards.js'
import { ASSETS } from '../src/data/market-history.js'
import { getAnnualReturnStartYears, getValidYearsBackOptions } from '../src/pages/tweet-midi/data/marketHistory.js'
import simulationIds from '../src/data/simulation-links.json' with {type:'json'}
import links from '../src/data/tool-links.json' with {type:'json'}
import { TOPICS } from '../src/data/practical-sheet-topics.js'
import { references } from '../src/pages/dca-profiles/engine.js'

for(const [isin,rows] of Object.entries(links)) for(const row of rows) {
  const url=new URL(row.href,'https://test.invalid')
  assert(TOOLS.some(tool => tool.to === url.pathname), row.href)
  if(row.kind==='sheet') assert(ETFS.some(e=>e.isin===isin) && url.searchParams.get('isin')===isin)
  else if(row.kind==='practical') assert(TOPICS.find(t=>t.id===url.searchParams.get('fiche'))?.products?.includes(isin))
  else if(row.kind==='dca') assert(url.pathname==='/le-dca-de' && Object.values(references).some(r=>r.isin===isin))
  else if(row.kind==='portfolio') assert.equal(PORTFOLIO_ASSETS.find(a=>a.id===url.searchParams.get('asset'))?.isin,isin)
  else if(row.kind==='performance') assert(Object.entries(ASSETS).some(([id,a])=>a.isin===isin && getAnnualReturnStartYears(id).length))
  else {
    const id=url.searchParams.get('asset')
    assert.equal(ASSETS[id]?.isin,isin)
    if(row.kind==='simulation') assert(simulationIds.includes(id))
    else {assert.equal(row.kind,'anniversary');assert(getValidYearsBackOptions(id,new Date()).length)}
  }
}

assert(TOOLS.find(tool => tool.to === '/portefeuilles-investisseurs').description.includes(`${INVESTORS.length} profils 13F`))

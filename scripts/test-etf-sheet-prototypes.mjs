import assert from 'node:assert/strict'
import './test-sheet-text.mjs'
import twitter from 'twitter-text'
import { holdingName } from '../src/pages/etf-sheets/presentationDetails.js'
import { ETFS, ETF_PUBLICATION_DATA } from '../src/pages/etf-sheets/records.js'
import { getPresentationCopy } from '../src/pages/etf-sheets/editorial.js'
import { publication,ranking,recent } from '../src/pages/etf-sheets/publication.js'
import { annualPerformanceCurrencies } from '../src/data/annual-performance-currency.js'

assert.equal(holdingName('TG THERAPEUTICS INC'), 'TG Therapeutics Inc')
assert.equal(holdingName('CareTrust REIT Inc.'), 'CareTrust REIT Inc.')
assert.equal(holdingName('TG OTHER INC'), 'Tg Other Inc')

const now=new Date('2026-12-13T23:59Z')
const rows=[5.979033,3.756546,3.536549,2,1,.6,.4,.3].map((weightPct,i)=>({name:'Ligne '+i,weightPct,isin:'test'+i}))
const h={rows,basis:'index',asOf:'2026-12-09'}
const rank=diff=>ranking({...h,...diff},'Synthetic',now,true)
assert.equal(rank({}).weight.toFixed(2),'13.27')
assert.equal(rank({rows:[17.629,11.665,10.457,6,5,4,3,2,1,0.5].map((weightPct,i)=>({name:'Titre '+i,weightPct}))}).weight.toFixed(2),'39.75')
assert.equal(rank({rows:[{...rows[0],name:'Ligne A'},...rows.slice(1)]}).rows[0].name,'Ligne A')
for(const diff of [{partial:true},{ranked:false},{rows:rows.slice(0,3)},{rows:rows.toReversed()},{basis:'fund'},
  {asOf:'2026-02-29'},{asOf:'2026-12-14'},{asOf:'2026-09-01'},{rows:[rows[0],rows[0],...rows.slice(2)]},
  ...[NaN,Infinity,-1,110].map(weightPct=>({rows:[{...rows[0],weightPct},...rows.slice(1)]}))])assert.equal(rank(diff),undefined)
assert.equal(recent(null,now,62),false)
assert.equal(ranking(h,'Physical',now,false),undefined)
const e=getPresentationCopy(ETFS.find(x=>x.isin==='FR0013412012'))
const data={...ETF_PUBLICATION_DATA[e.isin],holdings:h,checkedAt:h.asOf,listings:[{...e.listing,checkedAt:h.asOf,sourced:true}]}
const make=(diff,when=now)=>publication(e,e.listing,when,{...data,...diff})
assert.match(make({}).long,/environ 5,98 € de baisse sur ces 1 000 €/)
assert.match(make({holdings:{...h,rows:[{...rows[0],weightPct:25},...rows.slice(1)]}}).long,/environ 25 € de baisse sur ces 1 000 €/)
assert(!make({holdings:null}).long.includes('€ de baisse sur ces 1 000 €'))
assert(make({sourced:false}).blocked)
assert(make({checkedAt:'2026-01-01'}).blocked)
assert.equal(make({aum:{...data.aum,asOf:'2025-11-30'}}).assets,null)
assert.equal(make({inception:'2026-05-01'},new Date('2027-01-01')).heading,'Aucune année civile complète')
assert.equal(make({inception:'2026-05-01'},new Date('2027-01-01')).entries.length,0)
assert.equal(make({structure:'Physical'}).method,'Physique')
assert.match(make({incomePolicy:'No Income'}).structure,/Aucun revenu distribué/)
let variants=0
const intros=new Set(),ends=new Set()
for (const source of ETFS) {
  const d=ETF_PUBLICATION_DATA[source.isin]
  for(const performanceCurrency of ['native',...annualPerformanceCurrencies(d.performance)]) {
    const etf=getPresentationCopy({...source,performanceCurrency})
    for(const l of d.listings) {
      const m=publication(etf,l)
      assert(!m.blocked,source.isin+' '+m.blocked)
      assert(!m.long.includes('Disponibilité en CTO'))
      assert.equal(m.long.includes('🏦 PEA :'),m.pea!=='PEA à vérifier')
      assert(m.note.includes(m.period.asOf.split('-').reverse().join('/')))
      assert(twitter.parseTweet(m.long).weightedLength > 280 && m.long.includes("💬"),m.long)
      assert(m.long.includes(source.isin)&&m.place.exchange===l.exchange&&m.long.includes('('+l.ticker+')'))
      assert.doesNotMatch(m.long,/(?<![\p{L}0-9])(tu|ton|ta|tes|toi|te)(?![\p{L}0-9])|ci-dessous|undefined|\bNaN\b/iu)
      if(performanceCurrency!=='native' && m.entries.length)assert(m.heading.includes(performanceCurrency))
      if (performanceCurrency==='native' && l===d.listings[0]) { intros.add(m.long.split('\n')[0]); ends.add(m.long.split('💬 ')[1]) }
      variants++
    }
  }
}
assert.equal(intros.size,ETFS.length)
assert.equal(ends.size,ETFS.length)
console.log(ETFS.length,'angles distincts,',variants,'variantes, contrôles de publication et simulations validés')

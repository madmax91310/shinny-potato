import assert from 'node:assert/strict'
import { ASSETS, LATEST_YM } from '../src/data/market-history.js'
import { annualProjection } from './project-selected-data.mjs'
import engine from '../src/pages/tweet-midi/engines/performance.js'
import { getAnnualReturns, getAnnualReturnStartYears } from '../src/pages/tweet-midi/data/performanceHistory.js'
import { qualifyIndexCalendar, qualifyFundCalendar } from '../src/data/qualified-annual-calendars.js'
import { CALENDAR_FX_YEARS, calendarRate, yearEndReferenceDate } from '../src/data/calendar-fx.js'
import { latestCommonYears } from '../src/data/annual-window.js'
import official from '../src/data/official-performance-currencies.json' with {type:'json'}
import { coversOfficialPeriod } from '../src/data/official-calendar.js'
import { years, rows, START_YEAR } from './world-expectations.mjs'

const id='msciWorld'
const projected=annualProjection()
const native=getAnnualReturns(id,START_YEAR)
assert.deepEqual(native.map(r=>r.year),years)
assert.deepEqual(projected.years[id].filter(y=>y>=START_YEAR),years)
assert.deepEqual(years.map(y=>projected.returns[id][y]),native)
for(const currency of ['USD','EUR']){
  const item={assetId:id,year:START_YEAR,currency}
  if(rows[currency].includes(null)) {
    assert.throws(()=>engine.getPerformanceEntries(item),/change incomplet/)
    continue
  }
  const [entry]=engine.getPerformanceEntries(item)
  assert.deepEqual(entry.returns.map(r=>r.year),years)
  entry.returns.forEach((row,i)=>assert(Math.abs(row.pct-rows[currency][i])<1e-10))
}
console.log({global:LATEST_YM,asset:ASSETS[id].points.at(-1).date,closed:projected.latestYear-1,node:native.at(-1).year,projection:projected.years[id].at(-1)})
// Local in-memory mutations only. Keep the UTC gate independent of observation dates.
const Original=Date
const world=ASSETS[id], saved=world.points
const fixture=saved.filter(p=>p.date<'2026-01')
const december=[...fixture,...Array.from({length:12},(_,i)=>({date:`2026-${String(i+1).padStart(2,'0')}`,price:20000+i}))]
const january={date:'2027-01',price:21000}
const verify=(stamp,points,last)=>{
  globalThis.Date=class extends Original {constructor(...args){super(...(args.length?args:[stamp]))}}
  world.points=points
  assert.equal(getAnnualReturns(id,2016).at(-1).year,last,stamp)
  assert.equal(getAnnualReturnStartYears(id).includes(2026),last===2026)
  assert.deepEqual(getAnnualReturns(id,2026).map(r=>r.year),last===2026?[2026]:[])
}
try {
  for(const stamp of ['2026-12-16T12:00Z','2026-12-31T23:00Z','2026-12-31T23:59:59Z']) verify(stamp,[...december,january],2025)
  for(const day of ['01','02','04','08','31']){
    const stamp=`2027-01-${day}T00:00Z`
    verify(stamp,fixture,2025)
    verify(stamp,[...december.slice(0,-1),january],2025)
    verify(stamp,december,2026)
  }
  const stamp='2027-01-03T12:00Z'
  for(const price of [0,null,Infinity,NaN]) verify(stamp,[...december.slice(0,-1),{date:'2026-12',price}],2025)
  verify(stamp,december.filter(p=>p.date!=='2026-06'),2025)
  verify(stamp,[...december,december.at(-1)],2025)
  verify(stamp,december,2026)
  // The issuer and ECB publish independently. Check actual conversion and
  // fallback on the same live selection without regenerating the USD prices.
  const fx = CALENDAR_FX_YEARS[2026], originalSheet = official.msciWorld.EUR
  const item = {assetId:id,year:2025,currency:'EUR'}
  const read = () => engine.getPerformanceEntries(item)[0]
  const dollars = () => engine.getPerformanceEntries({...item,currency:'USD'})[0].returns
  const originalUSD = dollars()
  try {
    official.msciWorld.EUR = {...originalSheet,asOf:'2026-11-30',checkedAt:'2027-01-02',
      annualReturns:{2025:7.21,2026:4.25}}
    delete CALENDAR_FX_YEARS[2026]
    assert.throws(read,/change incomplet/)
    CALENDAR_FX_YEARS[2026] = {asOf:'2026-12-30',rates:{EUR:1,USD:1.2}}
    assert.throws(read,/change incomplet/)
    assert.deepEqual(dollars(),originalUSD)
    CALENDAR_FX_YEARS[2026].asOf='2026-12-31'
    read().returns.forEach(({year,pct},i)=>{
      const factor=(1+originalUSD[i].pct/100)*CALENDAR_FX_YEARS[year-1].rates.USD/CALENDAR_FX_YEARS[year].rates.USD
      assert(Math.abs(pct-(factor-1)*100)<1e-10)
    })
    official.msciWorld.EUR.asOf='2026-12-31'
    assert.equal(read().asset.currencyMethod,'official')
    assert.deepEqual(read().returns.map(r=>r.pct),[7.21,4.25])
    official.msciWorld.EUR.annualReturns[2026]=4.75
    assert.equal(read().returns.at(-1).pct,4.75)
    delete official.msciWorld.EUR.annualReturns[2026]
    assert.notEqual(read().asset.currencyMethod,'official')
    delete CALENDAR_FX_YEARS[2026]
    assert.throws(read,/change incomplet/)
  } finally {
    official.msciWorld.EUR=originalSheet
    if(fx) CALENDAR_FX_YEARS[2026]=fx
    else delete CALENDAR_FX_YEARS[2026]
  }
  const revised=structuredClone(december)
  revised.at(-1).price*=1.1
  const previous=getAnnualReturns(id,2026)[0].pct
  verify(stamp,revised,2026)
  assert.notEqual(getAnnualReturns(id,2026)[0].pct,previous)
  verify(stamp,fixture,2025)
} finally {globalThis.Date=Original;world.points=saved}

const now=new Date('2027-01-03T12:00Z')
const sheet={...official.msciWorld.EUR,annualReturns:{2025:7.21,2026:5},checkedAt:'2027-01-02'}
assert(!coversOfficialPeriod(sheet,[2025,2026],now))
sheet.asOf='2026-12-31'
assert(coversOfficialPeriod(sheet,[2025,2026],now))
for(const mutation of [{variant:'NETR'},{currency:'USD'},{checkedAt:'2027-01-04'},{sourceUrl:'https://example.org'},{sha256:''}]){
  assert(!coversOfficialPeriod({...sheet,...mutation},[2026],now))
}
assert(!coversOfficialPeriod(sheet,[2026],new Date('2027-03-01')))
const source={url:sheet.sourceUrl,sha256:sheet.sha256,checkedAt:sheet.checkedAt}
const returns={source,currency:'EUR',variant:'GROSS',performance:{kind:'indice',detail:'MSCI World'},asOf:'2026-11-30',values:[[2025,7.21],[2026,5]]}
assert.deepEqual(qualifyIndexCalendar(id,{returns},now).years,{2025:7.21})
assert.equal(qualifyIndexCalendar(id,{returns:{...returns,values:[[2026,1],[2026,2]]}},now),null)
const isin='LU2196470426', identity={isin,name:'Fixture'}
const performance={currency:'JPY',basis:'fund',method:'calendar-year total return',sourceUrl:'https://example.org',years:{2025:1,2026:2},checkedAt:'2027-01-02',asOf:'2026-11-30'}
const fund=()=>qualifyFundCalendar(isin,{performance},identity,now,{nativeCurrencies:['JPY']})
assert.deepEqual(fund().years,{2025:1})
performance.asOf='2026-12-31'
assert.deepEqual(fund().years,{2025:1,2026:2})
performance.checkedAt='2026-12-01'
assert.equal(fund(),null)
assert.equal(yearEndReferenceDate(2023),'2023-12-29')
for(const asOf of [undefined,'2026-12-30','2026-12-31']){
  assert.equal(calendarRate(2026,'USD',{months:{'2026-12':{asOf,rates:{USD:1.2}}}}),asOf==='2026-12-31'?1.2:null)
}
assert.deepEqual(latestCommonYears([{2024:1,2025:2,2026:3},{2024:1,2025:2}],{length:2,now}),[2024,2025])
console.log('UTC gates, gaps, revisions, proof limits, currency boundaries and shared periods passed')

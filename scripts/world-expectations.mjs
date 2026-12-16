// Independent of the selection pools, monthly engine and Vite projection.
import assert from 'node:assert/strict'
import data from '../src/data/automated-monthly.json' with {type:'json'}
import policy from '../src/data/freshness-policy.json' with {type:'json'}
import fx from '../src/data/monthly-fx.json' with {type:'json'}
import official from '../src/data/official-performance-currencies.json' with {type:'json'}
import { existsSync, readFileSync } from 'node:fs'

const world = data.msciWorld
const proof = JSON.parse(readFileSync(new URL('./source-snapshots/monthly-automated.json', import.meta.url))).msciWorld
for (const record of [world, proof]) {
  assert.deepEqual([record.indexCode, record.currency, record.variant], ['990100','USD','GRTR'])
  assert.match(record.responseSha256, /^[a-f0-9]{64}$/)
}
assert.equal(world.responseSha256, proof.responseSha256)
assert.equal(world.checkedAt,proof.checkedAt)
assert.equal(world.periodEnd,proof.periodEnd)
assert.deepEqual(world.sourceUrls,proof.sourceUrls)
const frequencies=world.sourceUrls.map(url=>{
  const source = new URL(url)
  assert.equal(source.origin,'https://app2.msci.com')
  assert.deepEqual(['index_codes','currency_symbol','index_variant'].map(k=>source.searchParams.get(k)),
    ['990100','USD','GRTR'])
  return source.searchParams.get('data_frequency')
})
assert.deepEqual([...new Set(frequencies)].sort(),['DAILY','END_OF_MONTH'])
const end = year => {
  const d = new Date(Date.UTC(year,11,31))
  while ([0,6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate()-1)
  return d.toISOString().slice(0,10)
}
const rate = year => {
  const row = fx.months[`${year}-12`]
  return row?.asOf === end(year) && row.rates.EUR === 1 && row.rates.USD > 0 ? row.rates.USD : null
}
export const START_YEAR = 2016
export const years = []
const USD = []
for(let year=START_YEAR;year<new Date().getUTCFullYear();year++) {
  const months = [`${year-1}-12`,...Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}`)]
  const rows = world.points.filter(([m])=>months.includes(m))
  if (rows.length!==13 || rows.some(([m,p],i)=>m!==months[i] || !Number.isFinite(p) || p<=0)) break
  for (const [m,p] of [rows[0],rows[12]]) {
    const evidence = proof.proofRows.filter(r=>r.date.startsWith(m))
    assert.equal(evidence.length,1)
    assert.equal(evidence[0].date,end(Number(m.slice(0,4))))
    assert.equal(Number(evidence[0].value.toFixed(world.precision)),p)
  }
  years.push(year)
  USD.push((rows[12][1]/rows[0][1]-1)*100)
}
assert(years.length)
export const LAST_YEAR = years.at(-1)
const sheet = official.msciWorld.EUR
const today = new Date().toISOString().slice(0,10)
if (existsSync('.refresh-rehearsal.json')) {
  const marker = JSON.parse(readFileSync('.refresh-rehearsal.json'))
  assert.equal(marker.synthetic,true)
  assert.equal(Date.parse(marker.reference),Date.now())
  assert.equal(new Date().getTime(),Date.now())
  const target = Number(marker.until.slice(0,4))-Number(marker.until.endsWith('-01'))
  if (['year-rollover','catch-up'].includes(marker.scenario)) assert.equal(LAST_YEAR,target)
  if (['future-data','delayed-world'].includes(marker.scenario)) assert.equal(LAST_YEAR,target-1)
}
const checked = sheet.checkedAt ?? sheet.asOf
const limit = policy.fields['index.returns']
export const hasOfficialEur = sheet.currency==='EUR' && sheet.variant==='GRTR'
  && sheet.sourceUrl==='https://www.msci.com/documents/10199/255599/msci-world-index-eur-gross.pdf'
  && sheet.asOf >= `${LAST_YEAR}-12-31` && sheet.asOf <= checked && checked <= today
  && (Date.parse(today)-Date.parse(checked))/86400000 <= limit.checkDays
  && (Date.parse(today)-Date.parse(sheet.asOf))/86400000 <= limit.dataDays
  && /^[a-f0-9]{64}$/.test(sheet.sha256)
  && years.every(y=>Number.isFinite(sheet.annualReturns[y]))
const EUR = years.map((y,i)=>hasOfficialEur ? sheet.annualReturns[y] :
  rate(y-1) && rate(y) ? ((1+USD[i]/100)*rate(y-1)/rate(y)-1)*100 : null)
export const rows = {USD, EUR}
export const totals = Object.fromEntries(Object.entries(rows).map(([currency,values])=>[currency,
  values.every(Number.isFinite) ? (values.reduce((p,r)=>p*(1+r/100),1)-1)*100 : null]))
console.log({today, observed:world.periodEnd, checked:world.checkedAt, sheet:sheet.asOf, years, totals})

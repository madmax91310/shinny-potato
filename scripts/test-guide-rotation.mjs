import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import { ETF_GUIDES } from '../src/pages/tweet-bank/etf-guides.js'
import { attachCheck, selection, thursday, activeIds } from '../src/pages/tweet-bank/guideChecks.js'
import { contentValidity } from '../src/pages/tweet-bank/validity.js'
import { copyPayload } from '../src/pages/tweet-bank/versions.js'
import { createHash } from 'node:crypto'

const report = JSON.parse(readFileSync('public/data/etf-guide-review.json'))
const day = '2026-12-15'
const stamp = t => new Date(t).toISOString().slice(0,10)
assert.equal(activeIds.length,52)
assert.equal(new Set(activeIds).size,52)
assert.deepEqual(new Set(ETF_GUIDES.map(g=>g.id)),new Set(activeIds))
for(const [date,expected] of [['2026-12-31','2026-12-31'],['2027-01-01','2027-01-07'],['2027-03-28','2027-04-01'],['2027-10-31','2027-11-04']]) {
  assert.equal(thursday(date),expected)
}
const sample = ETF_GUIDES.find(g=>g.id===activeIds[0])
const tested = structuredClone(report)
const current = tested.guides['premier-achat']
Object.assign(current,{checkedAt:day,expires:'2027-01-14',blocked:false,hash:createHash('sha256').update(sample.text).digest('hex')})
tested.run=day
tested.issues={}
for(const key of current.sources) tested.proofs[key].checkedAt=day
const verified = await attachCheck(sample,tested,day)
assert.equal(contentValidity(verified,undefined,'2027-01-14').ready,true)
assert.equal(contentValidity(verified,undefined,'2027-01-15').ready,false)
assert.equal(contentValidity(await attachCheck({...sample,text:sample.text+'!'},tested,day),undefined,day).ready,false)
tested.issues[current.sources[0]]={issue:'revue'}
assert.equal(copyPayload({tweet:await attachCheck(sample,tested,day)},true,day),null)

const expiry = {...verified,guideCheck:{checkedAt:day,expires:'2026-12-19'}}
assert.equal(copyPayload({tweet:expiry},true,'2026-12-20'),null)
assert.equal(selection([verified],{[sample.id]:'2026-11-03'},{},'2026-12-17').selected,undefined)
assert.equal(selection([verified],{[sample.id]:'2026-11-02'},{},'2026-12-17').selected,sample.id)
assert.equal(selection([verified],{},{[sample.id]:{text:''}},'2026-12-17').selected,undefined)
const results = {}
for (const mode of ['initial','daily','incident','outage','exhausted']) {
  const dates = {}, events = []
  for(let week=0;week<52;week++){
    const when = stamp(Date.parse('2026-12-17') + week*7*86400000)
    const control = mode==='initial' ? day : mode==='outage' && week>=3 && week<14 ? '2026-12-31' : when
    const blocked = mode==='exhausted' && week===6 ? activeIds :
      mode==='incident' && (week===5 || week===6) ? [activeIds[5]] : []
    const rows = ETF_GUIDES.map(g=>({...g,guideCheck:{checkedAt:control,blocked:blocked.includes(g.id)},
      ...(g.dataContract ? {dataContract:{...g.dataContract,fields:g.dataContract.fields.map(f=>({...f,checkedAt:control}))}}:{})}))
    const pick = selection([...rows,{id:'archive',category:'Guide ETF',text:'archive'}],dates,{},when)
    if(pick.selected) {
      assert.ok(activeIds.includes(pick.selected))
      assert.ok(!dates[pick.selected])
      const tweet=rows.find(t=>t.id===pick.selected)
      assert.equal(copyPayload({tweet},true,when),tweet.text)
      dates[pick.selected]=when
    }
    events.push({...pick,blocked:rows.filter(t=>!contentValidity(t,undefined,when).ready).map(t=>t.id)})
  }
  results[mode]=events
  const total = Object.keys(dates).length
  assert.equal(total, {initial:5,daily:52,incident:52,outage:45,exhausted:51}[mode])
  if(mode==='incident') assert.equal(events[7].selected,activeIds[5])
  console.log(mode,total,'jeudis,',events.filter(e=>e.substitute).length,'substitutions')
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results,null,2))

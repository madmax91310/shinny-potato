import {AUTOMATED_ETF} from '../src/data/automated-etf.js'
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
const paris = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric'})
for(const [instant,local] of [['2027-03-28T00:59Z','2027-03-28'],['2027-03-28T01:01Z','2027-03-28'],
  ['2027-10-31T00:59Z','2027-10-31'],['2027-10-31T01:01Z','2027-10-31'],['2026-12-31T23:00Z','2027-01-01']]){
  assert.equal(paris.format(new Date(instant)),local)
}
const results = {}
const sp = new Set(ETF_GUIDES.filter(t=>t.sources.some(s=>s.url.includes('ticker=RSP'))).map(t=>t.id))
assert.equal(sp.size,4)
const all = [...sp,'etf-guide:replication']
const expected = {initial:5,daily:52,incident:52,outage:45,exhausted:51,combined:47,silent:45}
const registry = AUTOMATED_ETF.IE0002XZSHO1.characteristicChecks.terPct
const original = registry.checkedAt
// Horloges fictives exclusivement en mémoire dans ce processus de test.
try {
 for(const mode of Object.keys(expected)){
  results[mode]={}
  for(const withHistory of [true,false]){
   const dates={},events=[]
   let earlierAlert=''
   for(let ms=Date.parse(day);ms<Date.parse('2027-12-14');ms+=86400000){
    const when=paris.format(new Date(ms+12*3600000))
    if(thursday(when)!==when)continue
    const week=events.length
    const outage=(mode==='outage'||mode==='silent') && week>=3 && week<14
    const control=mode==='initial'?day:outage?'2026-12-31':when
    const suspended=mode==='exhausted' && week===6 ? activeIds :
      mode==='incident' && (week===5||week===6)?[activeIds[5]]:[]
    const checked=id=>mode==='combined' && all.includes(id) ? day : control
    registry.checkedAt=checked('etf-guide:replication')
    const rows=ETF_GUIDES.map(g=>{
      const checkedAt=checked(g.id)
      const expires=mode==='combined' && g.id==='etf-guide:replication'?'2027-01-03':stamp(Date.parse(checkedAt)+30*86400000)
      return {...g,guideCheck:{checkedAt,expires,blocked:suspended.includes(g.id)},
        ...(g.dataContract?{dataContract:{...g.dataContract,fields:g.dataContract.fields.map(f=>({...f,checkedAt}))}}:{})}
    })
    const before=JSON.stringify(dates)
    const pick=selection([...rows,{id:'archive',category:'Guide ETF',text:'archive'}],dates,{},when)
    const blocked=rows.filter(t=>!contentValidity(t,undefined,when).ready).map(t=>t.id)
    const eligible=activeIds.filter(id=>!dates[id]&&!blocked.includes(id))
    const published=Object.keys(dates)
    assert.equal(Boolean(pick.selected),eligible.length>0)
    if(pick.selected){
      assert.ok(eligible.includes(pick.selected))
      const tweet=rows.find(t=>t.id===pick.selected)
      assert.equal(copyPayload({tweet},true,when),tweet.text)
      if(!withHistory && mode==='daily')assert.equal(pick.scheduled,pick.selected)
    }
    assert.equal(JSON.stringify(dates),before)
    if(withHistory && pick.selected)dates[pick.selected]=when
    const alert=mode==='silent' && outage?'Planificateur interrompu':suspended.length?'Revue':blocked.length?'Échéance dépassée':''
    events.push({...pick,blocked,published,stock:eligible.length,recorded:withHistory && !!pick.selected,
      alert,notification:alert===earlierAlert?'':alert||'Retour à la normale',uncovered:!pick.selected})
    earlierAlert=alert
   }
   assert.equal(events.length,52)
   const half=events.filter(e=>e.when<'2027-06-15')
   assert.equal(half.length,26)
   const count=events.filter(e=>e.selected).length
   if(withHistory){
    assert.equal(count,expected[mode],mode)
    assert.equal(new Set(events.map(e=>e.selected).filter(Boolean)).size,count)
    if(mode==='incident')assert.equal(events[7].selected,activeIds[5])
   }else assert.deepEqual(dates,{})
   results[mode][withHistory?'published':'unopened']=events
   console.log(mode,withHistory?'published':'unopened',half.filter(e=>e.selected).length+'/26',count+'/52',events.filter(e=>e.substitute).length,'substitutions')
  }
 }
} finally {registry.checkedAt=original}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(results,null,2))

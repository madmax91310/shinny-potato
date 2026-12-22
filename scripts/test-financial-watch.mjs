import assert from 'node:assert/strict'
import {publicationChecks,captureWorkflows,producer,windowOf,deadline,stalled,pending,nextSlot,inventory} from './financial-watch.mjs'
assert.deepEqual([-1,0,24,48,150,336,337,null].map(windowOf),
  ['expiré','expiré','24 h','48 h','7 j','14 j','au-delà','indéterminée'])
const row={type:'instrument',field:'performance',checkedAt:'2026-12-12',asOf:'2025',state:'current'}
assert.equal(deadline(row),Date.parse('2026-12-20'))
assert.equal(deadline({...row,asOf:'2024'}),Date.parse('2024-12-31')+551*86400000)
assert.equal(deadline({...row,state:'manual'}),null)
assert.equal(nextSlot("cron: '40 7 * * *'",Date.parse('2026-12-31T12:00Z')),Date.parse('2027-01-01T07:40Z'))
assert.equal(nextSlot("cron: '40 7 * * 1'",0),null)
const bad={status:'completed',conclusion:'failure'}
assert(stalled([bad,bad,bad]))
assert(!stalled([bad,bad,{...bad,conclusion:'success'}]))
assert.deepEqual(pending({a:{observation:row}},{a:row}),[])
assert.deepEqual(pending({a:{observation:row}},{a:{...row,checkedAt:'2026-12-11'}}),['a'])
const levels=inventory(Date.parse('2026-12-12'),[]).filter(r=>r.hard)
assert.equal(levels.length,187)
assert(levels.every(r=>r.deadline))
assert.equal(producer({...row,id:'IE00BZ048462'}),'collect-etf-pilot')
assert.equal(producer({...row,id:'IE00BMVB5P51'}),'update-lifestrategy')
assert.equal(producer({...row,id:'IE00BKLF1R75'}),'update-exposure-expansion')
assert.equal(nextSlot("cron: '40 7 * * *'\ncron: '30 5 * * 1'",0),null)

assert.equal(captureWorkflows.length,14)
for(const name of ['update-publication-observations','update-bitcoin-monthly','update-presentation-actors',
  'update-practical-sheets','update-economic-data','update-regulatory-data','update-instrument-metadata'])
  assert(captureWorkflows.includes(name),name)
assert.equal(producer({type:'instrument',field:'listings'}),undefined)

const required=publicationChecks([])
assert.equal(required.length,189)
assert(required.every(r=>r.status==='absent'))
const certificates=required.map(({id,field})=>({id,field,type:field==='niveau'?'anniversary-levels':'instrument',
  state:'current',deadline:'2026-12-20T00:00:00Z',schedule:'prévu avant',window:'7 j'}))
const blocked=rows=>publicationChecks(rows).filter(r=>r.status!=='valide').map(r=>r.id)
assert.deepEqual(blocked(certificates),[])
for(const days of [1,2,7]){
  const now=Date.parse('2026-12-13T07:30:00Z')+days*86400000
  const outage=certificates.map(r=>({...r,window:windowOf((Date.parse(r.deadline)-now)/3600000)}))
  assert.equal(blocked(outage).length,days===7?189:0)
}
const extra=certificates.slice(-2)
assert.deepEqual(blocked(certificates.slice(0,-2)),['nasdaq100','IE00BZ048462'])
assert.deepEqual(blocked([...certificates.slice(0,-2),extra[0]]),['IE00BZ048462'])
assert.deepEqual(blocked([...certificates.slice(0,-2),extra[1]]),['nasdaq100'])
assert.deepEqual(blocked(certificates.map(r=>r.id==='nasdaq100'?{...r,schedule:'trop tard'}:r)),['nasdaq100'])
for(const {id} of extra){
  for(const change of [{state:'unqualified'},{window:'expiré'},{deadline:null}]){
    assert.deepEqual(blocked(certificates.map(r=>r.id===id?{...r,...change}:r)),[id])
  }
}
const diagnostic=inventory(Date.parse('2026-12-13'),[{...row,sourceUrl:'https://example.org/?sig=test'}])
assert(!JSON.stringify(diagnostic).includes('sig=test'))
assert.equal(deadline({...row,checkedAt:null}),null)

import {cycles,unknownReason} from './financial-watch.mjs'
const daily="- cron: '40 7 * * *'"
const at=s=>Date.parse(s+'Z')
const run=(id,time,event='schedule')=>({event,id,head_branch:'master',created_at:time+'Z'})
const series=[run(1,'2026-12-29T07:40'),run(2,'2026-12-31T09:41'),
  run(3,'2027-01-01T07:42','workflow_dispatch'),run(4,'2026-12-31T10:00')]
assert.deepEqual(cycles(daily,series,at('2027-01-01T09:41')).map(s=>s.state),
  ['absent','retard','absent','ponctuel'])
assert.deepEqual(cycles(daily,series,at('2027-01-01T09:40'))[1].extra,[4])
assert.equal(cycles(daily,[],at('2027-01-01T09:41'))[0].state,'inconnu')
assert.equal(cycles(daily,[],at('2027-01-01T09:40'))[0].state,'en attente')
assert.equal(cycles(daily+'\n  timezone: Europe/Paris',[],0),null)
for(const when of ['2027-03-28','2027-10-31'])
  assert.equal(cycles(daily,[],at(when+'T10:00'))[0].slot,when+'T07:40:00.000Z')
assert.deepEqual(cycles("- cron: '40 6 2,4,8 * *'\n- cron: '40 6 14,18,22,26,30 * *'",[],at('2027-01-10T12:00'))
  .map(s=>s.slot.slice(0,10)),['2027-01-08','2027-01-04','2027-01-02','2026-12-30'])
assert.equal(unknownReason('source-conflict'),'preuve insuffisante')
assert.equal(cycles(daily,series,at('2027-01-01T10:00'),at('2026-12-31T12:00')).length,1)

import {rollingCycles,metrics,score} from './financial-watch.mjs'
const now=at('2026-12-15T11:00')
const history=rollingCycles('update-scpi',"- cron: '32 4 * * *'",[
  {...run(10,'2026-12-13T21:00'),conclusion:'success',run_attempt:2},
  {...run(11,'2026-12-14T05:00'),conclusion:'success',run_attempt:1,updated_at:'2026-12-14T05:10Z'},
  run(12,'2026-12-14T05:11'),run(13,'2026-12-15T05:00','workflow_dispatch')
],now,true)
assert.equal(history[2].slot,'2026-12-13T07:20:00.000Z')
assert.equal(history[1].slot,'2026-12-14T04:32:00.000Z')
const windows=metrics({scpi:history,missing:null},now)
assert.deepEqual(windows[30].unavailable,['missing'])
assert.equal(windows[30].observed.expected,30)
assert.deepEqual(windows[7].observed,{status:'observé',expected:7,started:2,missing:5,
  unknown:0,pending:0,late:1,cancelled:0,skipped:0,firstSuccess:1,rerunSuccess:1,finishedWithin2h:1})
assert.equal(score([]).status,'non observé')
assert.equal(score(null).status,'historique inaccessible')
assert.equal(score(rollingCycles('x',daily,[],now,false)).unknown,30)
assert.equal(score(rollingCycles('x',daily,[],now,true)).missing,30)

// The morning warning must disappear on a late creation, not on a dispatch.
const lateRun = {...run(85,'2026-12-21T17:08'),run_attempt:1,status:'completed',
  run_started_at:'2026-12-21T17:15:00Z',updated_at:'2026-12-21T17:25:00Z'}
const manualRun=run(84,'2026-12-21T08:00','workflow_dispatch')
const evening=at('2026-12-21T20:00')
assert.equal(cycles(daily,[manualRun],evening,0,{complete:true})[0].state,'absent')
const lateSlot=cycles(daily,[manualRun,lateRun],evening)[0]
assert.equal(lateSlot.state,'retard')
assert.equal(lateSlot.triggerDelayMs,568*60000)
assert.equal(lateSlot.untilRunStartMs,7*60000)
assert.equal(lateSlot.runElapsedMs,10*60000)
assert.equal(cycles(daily,[{...lateRun,run_attempt:2}],evening)[0].untilRunStartMs,null)

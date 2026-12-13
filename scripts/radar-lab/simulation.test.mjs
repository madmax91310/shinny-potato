import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fakeTransport} from '../lib/radar-access.mjs'
import {document} from '../radar-lot2/examples.mjs'
import {experiment,step,weekly} from './simulation.mjs'
import {selection,version,paris} from '../../src/pages/editorial-radar/selection.js'
const deny=fakeTransport()
globalThis.fetch=globalThis.Notification=deny.send
const now='2026-10-12T08:30:00Z', init=experiment(now)
const run=(claims,s=init,at=now)=>step(s,{now:at,health:{a:true},command:'continue',claims})
const view=(claims)=>selection(run(claims).journal,now)
for(const weak of [{published:null},{france:false},{promotion:true},{primary:false},{hash:'f'.repeat(64)},{stage:'project'}])
  assert.equal(view([document(weak)]).cards.length,0)
const first=document()
assert.equal(view([first]).cards[0].level,'Majeure')
const press=document({press:true,primary:false})
assert.equal(view([press,first,press]).cards.length,1)
assert.equal(view([first,document({stage:'denial',substantial:false})]).cards.length,0)
const active=document({stage:'active',checkedUntil:'2026-10-12T08:45:00Z'})
assert.equal(view([active]).cards.length,1)
assert.equal(view([active,document({stage:'resolved'})]).cards.length,0)
assert.equal(view([document({stage:'active'})]).cards.length,0)
assert.equal(view([document({stage:'project'}),document({stage:'enacted'})]).cards.length,1)
const fee=material=>document({stage:'change',material})
const two=run([fee('20'),fee('15')].map((r,i)=>({...r,published:'2026-10-12T08:0'+i+':00Z'})))
const restored=run([{...fee('20'),published:'2026-10-12T08:03:00Z',detected:now,occurrence:'révision-3',confirmedReturn:true}],two)
assert.equal(restored.journal.at(-1).decision,'Alerte théorique')
assert.equal(selection(restored.journal,now).cards.length,1)
const corrected=document({stage:'correction',material:'nouveau'})
const actions={[version(first)]:'Écarté'}
assert.equal(selection(run([first,first]).journal,now,actions).cards.length,0)
assert.equal(selection(run([first,corrected]).journal,now,actions).cards[0].history[0].action,'Écarté')
assert.equal(selection(run([first]).journal,now,{},'stale').cards.length,0)
assert.equal(paris('2026-10-12T22:00Z'),'2026-10-13')
assert.equal(selection(run([first]).journal,'2026-10-12T22:00Z').cards.length,0)
assert.equal(view(Array.from({length:7},(_,i)=>document({fact:'offre '+i}))).cards.length,7)
const once=run([first])
assert.deepEqual(run([first],JSON.parse(JSON.stringify(once))),once)
assert.equal(step(once,{now,command:'live'}).stopped,true)
assert.equal(step(once,{now,command:'continue'},AbortSignal.abort()).stopped,true)
assert.equal(run([],once,'2026-11-23T00:00Z').stopped,true)
assert.equal(run([],once,'2026-11-22T22:59Z').stopped,false)
const report=weekly(step(once,{now,command:'continue',health:{a:false}}),[{fact:'absent',published:now,deadline:now}])
assert.equal(report.length,6)
assert.deepEqual(report[0].coverage,[0,7])
assert.deepEqual(report[0].missed,['absent'])
assert.deepEqual(deny.attempts,[])
assert.deepEqual(JSON.parse(readFileSync('src/pages/editorial-radar/preview.json')),JSON.parse(execFileSync(process.execPath,['scripts/radar-lab/preview.mjs'],{env:{}})))
console.log('Simulation, reprise, dates, silence et sélection vérifiés')
// Service historique réel, horloge et délai simulés. La preuve vérifiée en
// décembre ne doit jamais alimenter le rejeu chronologique des 1 007 lignes.
const refs=JSON.parse(readFileSync('scripts/radar-lab/references.json'))
const service=refs[1]
const loan=document({fact:service.fact,url:service.url,published:service.published,
  deadline:service.deadline,detected:'2026-10-12T09:05:00Z',material:'extension',
  audience:'Clients Bourse Direct',impact:service.scope,change:'Extension du prêt de titres',
  costOfWaiting:'Expliquer les risques avant les premières activations.'})
const timely=run([loan],init,'2026-10-12T09:06:00Z')
assert.deepEqual(weekly(timely,refs)[0].missed,[])
assert.deepEqual(weekly(init,refs)[0].missed,[service.fact])
const past=run([],once,'2026-11-23T00:00Z')
assert.equal(run([],past).ended,true)
const failure=step(once,{now:'2026-10-12T09:30:00Z',command:'continue',health:{}})
const recovered=run([],failure,'2026-10-12T10:00:00Z')
assert.deepEqual(weekly(recovered)[0].coverage,[0,7])
assert.deepEqual(weekly(recovered)[0].bySource.a.availability,[2,3])
assert.deepEqual(weekly(init,refs)[0].neverObserved,[service.fact])

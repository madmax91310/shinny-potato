import assert from 'node:assert/strict'
import {captureWorkflows,producer,windowOf,deadline,stalled,pending,nextSlot,inventory} from './financial-watch.mjs'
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

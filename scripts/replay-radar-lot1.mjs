// Offline only. No GitHub client, publication entry point or writes to radar-data.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import audit from './fixtures/radar-lot1/audit.json' with {type:'json'}
import {unpackRadarState} from './lib/radar-state-codec.mjs'
import {historicalPlan,planNotifications} from './lib/radar-notifications.mjs'
import {groupSignals,publicationKey} from '../src/lib/radar-editorial.js'
import {parisClock} from './lib/radar-schedule.mjs'
import {decide} from './lib/radar-decisions.mjs'
import {simulateDelivery} from './lib/radar-access.mjs'

const bytes = readFileSync(process.argv[2])
assert.equal(createHash('sha256').update(bytes).digest('hex'),audit.sha256,'Unexpected audit snapshot')
const events = unpackRadarState(JSON.parse(bytes)).events.sort((a,b)=>a.detectedAt.localeCompare(b.detectedAt))
const topics = {}, journal = []
const batches = new Map()
for (const event of events) {
  const d = decide(topics,event,new Date(event.detectedAt))
  journal.push(d)
  if (!batches.has(event.detectedAt)) batches.set(event.detectedAt,[])
  batches.get(event.detectedAt).push({...event,radarDecision:d})
}
assert.deepEqual(simulateDelivery(journal),[])
const byId = new Map(journal.map(d=>[d.signalId,d]))
assert.equal(byId.size,1007)
assert.equal(audit.sentOther.length+audit.sentTechnical.length,316)
assert.equal(audit.sentTechnical.length,276)
assert.equal(events.filter(e=>e.family==='etf' && audit.sentTechnical.includes(e.id)).length,250)
for (const id of audit.sentTechnical) {
  const d = byId.get(id)
  assert.ok(d?.silent && ['technical','incident'].includes(d.category),id)
}
const candidates = journal.filter(d=>d.category==='candidate' && !d.silent)
const watch = Object.values(audit.watch).map(ids => ids.map(id=>{
  const d = byId.get(id)
  return [events.find(e=>e.id===id).title.slice(0,55),d.exclusion ?? d.reason]
}))
const counts = {}
for (const d of journal) {
  const k = d.exclusion ?? 'candidate'
  counts[k] = (counts[k] ?? 0)+1
}
function replay(planner) {
  const ledger = {acknowledged:[],acknowledgedPublications:[]}, groups = [], seen = []
  for (const [timestamp,batch] of batches) {
    const now = new Date(timestamp), local = parisClock(now)
    const mode = local.hour >= 19 && ledger.lastDigest !== local.date ? 'digest' : 'major'
    seen.push(...batch)
    const available = seen.filter(e=>+now-Date.parse(e.detectedAt)<=15*86400000)
    const plan = planner(available,ledger,now,mode)
    if (mode==='digest') ledger.lastDigest=local.date
    for (const g of groupSignals(plan.events,+now,{notification:true})) {
      groups.push({timestamp,mode,signals:g.events.map(e=>e.id)})
      for (const e of g.events) {
        ledger.acknowledged.push(e.id)
        ledger.acknowledgedPublications.push(publicationKey(e))
      }
    }
  }
  return groups
}
const summary = {
  rows:journal.length, batches:batches.size, originalKeys:new Set(events.map(publicationKey)).size,
  subjects:Object.keys(topics).length, candidates:candidates.length,
  candidateSubjects:new Set(candidates.map(d=>d.subjectId)).size,
  technical:journal.filter(d=>d.category==='technical').length,
  incidents:journal.filter(d=>d.category==='incident').length,
  duplicates:journal.filter(d=>['duplicate','older-version'].includes(d.duplicate)).length,
  matchedTechnical:audit.sentTechnical.length, counts,
  lostWatch:Object.values(audit.watch).filter(ids=>ids.every(id=>byId.get(id).silent)).length
}
if (!process.argv.includes('--classify-only')) {
  summary.previous = replay(historicalPlan)
  summary.filtered = replay(planNotifications)
  assert.deepEqual(summary.previous.map(g=>g.signals.slice().sort()),audit.priorGroups.map(ids=>ids.slice().sort()))
}
console.log(JSON.stringify({summary,watch,journal},null,2))

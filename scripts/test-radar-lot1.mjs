import assert from 'node:assert/strict'
import {advanceRadar,observationKey} from './lib/editorial-radar.mjs'
import {decide,documentKey} from './lib/radar-decisions.mjs'
import {simulateDelivery} from './lib/radar-access.mjs'
import {planNotifications,pendingNotifications,recentSignals,notifiableEvents} from './lib/radar-notifications.mjs'
import {publicationSelection} from '../src/lib/radar-editorial.js'
import {classifySignal,editorialOutput} from '../src/lib/radar-output.js'
import history from './fixtures/radar-lot1/history.json' with {type:'json'}
import './test-radar-safety.mjs'

// Real historical projections. No test clock borrowed from the machine.
const replay = () => {
  const topics = {}
  return [...history].sort((a,b)=>a.detectedAt.localeCompare(b.detectedAt))
    .map(event=>decide(topics,event,new Date(event.detectedAt)))
}
const journal = replay()
assert.deepEqual(journal,replay())
assert.deepEqual(simulateDelivery(journal),[])
for (const row of history) {
  const now = new Date(row.detectedAt)
  const d = journal.find(r=>r.signalId===row.id)
  if (row.id === '0862ef590bd97645ff84caae') {
    // Collected twice, without a dated fee notice. Keep the candidate under review.
    assert.equal(d.category,'candidate')
    assert.equal(d.transition,'verify-return')
    assert.equal(d.exclusion,'older-version')
    assert(d.silent)
  } else if (['ter','fees:etfTrade'].includes(row.field) && row.kind==='change') assert.equal(d.silent,false)
  if (row.field.startsWith('sectors:') || row.announcementEvidence?.type==='trading') {
    assert.equal(d.silent,true)
    assert.deepEqual(notifiableEvents([row]),[])
    assert.deepEqual(pendingNotifications([row],{acknowledged:[]}),[])
    assert.deepEqual(recentSignals([row],now),[])
    assert.equal(publicationSelection([row],{now:+now}).ready.length,0)
    assert.equal(planNotifications([row],{acknowledged:[]},now).events.length,0)
  }
}
assert(journal.some(d=>d.exclusion==='promotion'))
assert(journal.some(d=>d.exclusion==='coverage'))
assert(journal.some(d=>d.exclusion==='backfill'))

// Reconstructed scenario: two channels of the same captured publication.
const captured = history.find(e=>e.field==='ter' && e.kind==='change')
const mirror = {...captured,id:'mirror',sourceUrl:'https://example.org/quote',label:'Fee change'}
const reconstructed = {}
const original = decide(reconstructed,captured,new Date(captured.detectedAt))
const copy = decide(reconstructed,mirror,new Date(captured.detectedAt))
assert.equal(copy.version,original.version)
assert.equal(copy.exclusion,'duplicate')
assert.equal(reconstructed[copy.subjectId].proofs.length,2)

// Synthetic observations sent through the real detection path.
const now = new Date('2026-10-10T12:00:00Z')
const sample = {family:'etf',entity:'part-a',scope:'fund',field:'ter',label:'Part A',fieldLabel:'Frais',
  value:0.2,sourceId:'issuer',sourceUrl:'https://issuer.example/fund',period:'2026-10-08',
  checkedAt:now.toISOString(),discovery:true}
const advance = (previous,rows,opts={}) => advanceRadar(previous,rows,{now,...opts})
const base = advance(null,[sample])
const bulk = Array.from({length:3000},(_,i)=>({...sample,entity:'part-'+i}))
const first = advance(null,bulk)
assert.equal(Object.keys(first.state.current).length,3000)
assert.equal(first.candidates.length,0)
assert.equal(advance(first.state,bulk).decisions.length,0)
const extended = advance(base.state,bulk)
assert.equal(extended.candidates.length,0)
assert.equal(extended.feed.newSignalCount,0)
assert.deepEqual(simulateDelivery(extended.decisions),[])
const changed = {...sample,value:0.1,period:'2026-10-09'}
const comparison = advance(base.state,[changed])
assert.equal(comparison.candidates.length,1)
assert.equal(comparison.decisions[0].originalPublishedAt,null)
assert.equal(comparison.decisions[0].before,0.2)
assert.equal(comparison.decisions[0].after,0.1)
assert.equal(advance(comparison.state,[changed]).candidates.length,0)
assert.equal(advance(comparison.state,[sample]).state.current[observationKey(sample)].value,0.1)
assert.equal(advance(base.state,[{...changed,sourceId:'second'}]).candidates.length,0)
assert.equal(advance(base.state,[{...changed,actorId:'new'}]).candidates.length,0)
assert.equal(advance(base.state,[{...changed,parserVersion:2}]).candidates.length,0)
assert.equal(advance(base.state,[{...changed,schemaVersion:2}]).candidates.length,0)
assert.equal(advance(base.state,[changed],{resume:true}).candidates.length,0)
assert.equal(advance(base.state,[changed],{now:new Date('2026-10-14')}).candidates.length,0)
assert.equal(advance(base.state,[{...sample,field:'pea',value:true}]).candidates.length,0)
const resumed = advance(comparison.state,[changed],{resume:true})
assert(resumed.state.events.every(e=>e.radarDecision.silent))
assert(!comparison.state.events[0].radarDecision.silent)
const contract = {...sample,field:'contract',effectiveAt:'2026-11-02T10:00:00+01:00'}
const signed = advance(null,[contract])
assert.equal(advance(signed.state,[{...contract,effectiveAt:'2026-11-02T09:00:00Z'}]).candidates.length,0)
assert.equal(advance(signed.state,[{...contract,effectiveAt:'2026-11-03'}]).candidates.length,1)
const legacy = structuredClone(comparison.state)
delete legacy.radarJournal
legacy.preferences={favourite:'part-a'}
const migrated = advance(legacy,[{...changed,value:0.3}])
assert.deepEqual(migrated.state.preferences,legacy.preferences)
assert(migrated.state.events.some(e=>e.id===legacy.events[0].id))
assert.equal(migrated.candidates.length,0)
assert(migrated.state.events.every(e=>e.radarDecision.silent))
assert.deepEqual(simulateDelivery(migrated.decisions),[])

for (const problem of [{value:null},{value:''},{value:[]},{complete:false},{readable:false},
    {extraction:{status:'partial'}},...[403,404,429,500,503].map(httpStatus=>({httpStatus}))]) {
  const failed = advance(base.state,[{...changed,...problem}])
  assert.equal(failed.decisions[0].category,'incident')
  assert.deepEqual(failed.state.current,base.state.current)
  assert.deepEqual(failed.state.anchors,base.state.anchors)
  assert.equal(advance(failed.state,[changed]).candidates.length,0)
}
const full = {completeSources:['issuer']}
const catalogue = advance(null,[sample],full)
const absent = advance(catalogue.state,[{...sample,entity:'other'}],full)
assert.equal(absent.candidates.length,0)
assert.equal(advance(absent.state,[changed],full).candidates.length,0)
assert.equal(advance(catalogue.state,[],full).decisions[0].category,'incident')
const metric = {...sample,field:'aum',value:100}
const mixed = advance(advance(null,[sample,metric]).state,[changed,{...metric,value:300,period:changed.period}])
assert.deepEqual(mixed.candidates.map(e=>e.field),['ter'])
assert.equal(mixed.state.current[observationKey(metric)].value,300)
assert.equal(mixed.feed.newSignalCount,1)
for (const field of ['nav','performance','aum','countries:FR','sectors:IT','top10','count','metric:numHoldings',
  'weight:ABC','composition','factsheet','referenceDate','downloadedAt','html','layout'])
  assert.equal(editorialOutput({field,before:1,after:2}),false,field)
for (const [before,after] of [[1,1.00000000001],['<i>World</i>','<b>World</b>'],[['a','b'],['b','a']],
    [{value:2,asOf:'2024'},{value:2,asOf:'2025'}],['Frais  du fonds','frais du fonds']])
  assert.equal(classifySignal({field:'ter',before,after}).category,'technical')
for (const [field,before,after] of [['pea',false,true],['pea',true,false],['characteristics:index','World','Europe'],
  ['characteristics:replicationMethod','Physical','Swap'],['characteristics:distribution','Acc','Dist'],
  ['characteristics:investmentPolicy','A','B'],['indexMethodology','A','B'],['contract',10,20],
  ['tax',30,32],['tariff',1,3],['managementFee',0.1,0.2]]) {
  const from = advance(null,[{...sample,field,value:before}])
  assert.equal(advance(from.state,[{...changed,field,value:after}]).candidates.length,1,field)
}

// Independent validation. Explicit, language-neutral facts, no guessed equivalence.
const fact = {actor:'bank',product:'PEA',action:'launch',territory:'FR',stage:'announced',
  value:'open',editorialUrgency:'high',financialUrgency:'low'}
const event = {id:'a',sourceUrl:'https://bank.example/pea?utm_source=a',field:'announcement',
  publishedAt:'2026-10-09',effectiveAt:'2026-11-01T10:00:00+01:00',fact}
assert.equal(documentKey(event.sourceUrl),'https://bank.example/pea')
const topics = {}
const run = patch => decide(topics,{...event,...patch},now)
const a = run({})
assert.equal(a.editorialUrgency,'high')
assert.equal(a.financialUrgency,'low')
const translated = run({id:'b',publishedAt:'2026-10-10',effectiveAt:'2026-11-01T09:00:00Z',
  sourceUrl:'https://media.example/news',title:'New account'})
assert.equal(translated.exclusion,'duplicate')
assert.equal(translated.originalPublishedAt,'2026-10-09')
assert.equal(topics[a.subjectId].proofs.length,2)
assert.equal(run({effectiveAt:'2026-11-02'}).duplicate,'distinct')
assert.equal(run({}).duplicate,'older-version')
for (const action of ['licence','transfer','fees','merger','closure','liquidation','bankOffer','regulation']) {
  const d = run({fact:{...fact,action}})
  assert.equal(d.silent,false)
  assert.notEqual(d.subjectId,a.subjectId)
}
for (const stage of ['proposal','amendment','adopted','promulgated','effective','confirmed']) {
  const d = run({fact:{...fact,stage}})
  assert.equal(d.subjectId,a.subjectId)
  assert.notEqual(d.version,a.version)
  assert.equal(d.duplicate,'distinct')
}
const corrected = run({correctionOf:'a',fact:{...fact,value:'restricted'}})
assert.equal(corrected.silent,false)
assert.notEqual(corrected.deliveryKey,a.deliveryKey)
assert.equal(run({correctionOf:'a',fact:{...fact,denied:true}}).silent,false)
assert.equal(run({fact:{...fact,product:'CTO'},publishedAt:'2024-01-01'}).exclusion,'old-publication')
assert.equal(run({fact:{...fact,product:'PER'},publishedAt:null}).originalPublishedAt,null)
assert.equal(run({fact:{...fact,action:'listing'}}).exclusion,'listing-without-fr-impact')
assert.equal(run({fact:{...fact,action:'listing',frenchImpact:true}}).silent,false)
console.log('Radar lot 1: historical projections, reconstructed copy, synthetic collection and independent facts passed.')

// A verified occurrence is different from the content signature.
for (const [field,firstValue,secondValue] of [
  ['ter',.2,.15],['rate',2,3],['pea',true,false],['contract','available','suspended'],
  ['contract','free','paid'],['contract','promotion','expired']
]) {
  const local = {}
  const change = (before,after,date,extra={}) => decide(local,{
    id:date,sourceUrl:'https://issuer.example/notice',field,before,after,
    evidenceLevel:'official',publishedAt:date,...extra
  },new Date(date))
  const jan = change(null,firstValue,'2026-01-01')
  const mar = change(firstValue,secondValue,'2026-03-01')
  for (const patch of [{publishedAt:null},{publishedAt:'2026-01-01'},{parserMigration:true},{backfill:true},
    {publishedAt:null,checkedAt:'2026-06-01',period:'2026-06-01'}]) {
    const cache = change(secondValue,firstValue,'2026-06-01',patch)
    assert(cache.silent)
    assert.equal(local[jan.subjectId].current,mar.version)
  }
  const sep = change(secondValue,firstValue,'2026-09-01')
  assert.equal(sep.transition,'confirmed-return')
  assert(!sep.silent)
  assert.notEqual(sep.deliveryKey,jan.deliveryKey)
  assert.equal(change(secondValue,firstValue,'2026-09-01').exclusion,'duplicate')
  assert.equal(change(firstValue,secondValue,'2026-10-01').transition,'confirmed-return')
  assert(change(secondValue,firstValue,'2026-11-01',{recurringPromotion:true}).silent)
}
const pendingReturn = advance(comparison.state,[{...sample,period:'2026-10-10'}])
assert.equal(pendingReturn.decisions[0].transition,'verify-return')
const restored = advance(pendingReturn.state,[{...sample,period:'2026-10-10',confirmedAt:'2026-10-10T12:00:01Z'}],
  {now:new Date('2026-10-10T12:01Z')})
assert.equal(restored.candidates.length,1)
assert(editorialOutput(restored.candidates[0]))
assert.equal(restored.decisions[0].transition,'confirmed-return')

for (const initial of ['journalistic','rumour']) {
  const local = {}
  const report = (hour,patch={},baseline) => {
    const time = new Date(Date.UTC(2026,9,10,hour))
    return decide(local,{...event,id:String(hour),publishedAt:time.toISOString(),
      evidenceLevel:'official',...patch},time,baseline)
  }
  const press = report(8,{evidenceLevel:initial,sourceUrl:'https://media.example/pea'})
  assert.equal(report(9,{evidenceLevel:'journalistic'}).exclusion,'duplicate')
  const bank = report(10)
  assert.equal(bank.transition,'official-confirmation')
  assert.equal(bank.subjectId,press.subjectId)
  assert.equal(bank.originalPublishedAt,press.originalPublishedAt)
  assert(!bank.silent)
  assert.equal(report(11,{sourceUrl:'https://regulator.example/pea'}).exclusion,'duplicate')
  assert.equal(local[bank.subjectId].proofs.length,4)
  assert.equal(report(12).exclusion,'duplicate')
  const tariff = report(14,{fact:{...fact,value:{open:true,price:1}}})
  assert.equal(tariff.subjectId,press.subjectId)
  assert(!tariff.silent)
  assert.equal(report(15,{fact:{...fact,stage:'available',value:{open:true,price:1}}}).silent,false)
}
for (const extra of [{denied:true},{frenchImpact:true},{value:{pea:true}}]) {
  const local = {}
  const rumor = decide(local,{...event,evidenceLevel:'rumour'},now,'migration')
  const confirmation = decide(local,{...event,id:'bank',publishedAt:'2026-10-10',
    evidenceLevel:'official',fact:{...fact,...extra}},now)
  assert.equal(confirmation.subjectId,rumor.subjectId)
  assert(!confirmation.silent)
  assert.notEqual(confirmation.version,rumor.version)
}
const migratedTopics = {}
decide(migratedTopics,{...event,evidenceLevel:'journalistic'},now,'migration')
assert.equal(decide(migratedTopics,{...event,id:'proof',publishedAt:'2026-10-10',
  evidenceLevel:'official'},now).transition,'official-confirmation')

// Same observation key, no change of wording or value. Both feeds are initialized.
const article = {...sample,field:'announcement',fact,value:'open',evidenceLevel:'journalistic',
  publishedAt:'2026-10-10T08:00:00Z'}
const pressBase = advance(null,[{...article,value:'closed',fact:{...fact,value:'closed'}}])
const pressState = advance(pressBase.state,[article])
const officialRow = {...article,publishedAt:'2026-10-10T10:00:00Z',evidenceLevel:'official'}
const verified = advance(pressState.state,[officialRow])
assert.equal(verified.decisions[0].transition,'official-confirmation')
assert.equal(verified.candidates.length,1)
assert.equal(advance(verified.state,[officialRow]).decisions.length,0)
assert.equal(advance(pressState.state,[officialRow],{migration:true}).candidates.length,0)
assert.equal(advance(pressState.state,[officialRow],{resume:true}).candidates.length,0)
assert.equal(advance(pressState.state,[{...officialRow,sourceId:'first-read'}]).candidates.length,0)
assert.deepEqual(simulateDelivery(verified.decisions),[])

// An archived launch is never reissued by a reindex. New territorial evidence is distinct.
const launchArchive = {}
const archive = {...event,evidenceLevel:'official',publishedAt:'2026-01-03'}
assert(decide(launchArchive,archive,now,'migration').silent)
assert(decide(launchArchive,{...archive,id:'mirror'},now).silent)
const fr = decide(launchArchive,{...archive,id:'fr',publishedAt:'2026-10-10',
  fact:{...fact,frenchImpact:true}},now)
assert(!fr.silent)
assert.equal(fr.originalPublishedAt,'2026-01-03')
assert.equal(fr.publishedAt,'2026-10-10')
assert.equal(decide(launchArchive,archive,now).transition,'verify-return')
const equalPrice = advance(comparison.state,[{...changed,evidenceLevel:'official',publishedAt:'2026-10-10T12:00Z'}])
assert.equal(equalPrice.decisions[0].transition,'official-confirmation')
assert(editorialOutput(equalPrice.candidates[0]))

// A recurring promotion has a history per campaign and still cannot reach the output.
const campaigns = {}
const offer = operationId=>decide(campaigns,{...event,recurringPromotion:true,
  fact:{...fact,action:'offer',operationId}},now)
const spring=offer('spring'), autumn=offer('autumn')
assert.notEqual(spring.subjectId,autumn.subjectId)
assert.equal(autumn.exclusion,'promotion')
assert.equal(offer('autumn').duplicate,'duplicate')
console.log('Radar review: fresh returns, deferred evidence, campaigns, official confirmations and archives passed.')

import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {checkBook,recoveryDates,selectBook,snapshotMethod,validDate,sameDateDecision} from './lib/index-book.mjs'
import {promote,fingerprint} from './lib/index-promotion.mjs'
import {retainQualifiedComposition} from '../src/data/index-concentration-core.js'
import {indexQualificationReport} from './index-qualification-report.mjs'
import sources from './dca-complete-holdings-sources.json' with {type:'json'}

const isin='IE00BMG6Z448', d='2026-12-16', prior='2026-12-15', older='2026-12-14'
const proof={subjectIsin:isin,productId:'315592',currency:'USD',asOf:d,basis:'fund',
  sourceUrl:sources[isin].url,sha256:'a'.repeat(64)}
const book={...proof,complete:true,rows:[{isin:'US0378331005',weightPct:99.65}],
  navReconciliation:{schemaVersion:1,asOf:d,normalizationApplied:false,method:'NAV',
    sourceRowCount:2,selectedRowCount:1,excludedRowCount:1,publishedNetWeightPct:100,
    selectedWeightPct:99.65,sourceWeightPctByType:{Equity:99.65,Cash:.35},
    excludedWeightPctByType:{Cash:.35},unidentifiedPositions:[]}}
const fund=(c,s)=>({currency:'USD',productId:315592,countries:{asOf:c},sectors:{asOf:s}})
const previous={available:true,asOf:prior,checkedAt:prior,visualFacts:fund(prior,prior)}
for (const [c,s,dates] of [[prior,prior,[d,prior]],[d,prior,[d]],[prior,older,[d]],
  [undefined,prior,[d]],[d,d,[]]]) {
  const f=fund(c,s)
  assert.deepEqual(recoveryDates(book,f,undefined),dates)
  assert.equal(selectBook(book,f,prior,{}),book)
}
assert.deepEqual(recoveryDates({...book,asOf:prior},fund(d,d)),[prior])
assert.deepEqual(recoveryDates(book,fund(prior,prior),prior),[d])
assert.equal(validDate('2026-02-30'),false)
assert.equal(validDate('2099-12-31'),false)
assert.equal(validDate('2026-12-13'),true)
const old={...book,asOf:prior}
assert.equal(selectBook(book,fund(prior,prior),older,{[prior]:old}),old)
assert.throws(()=>selectBook(book,fund(prior,prior),older,{[prior]:book}))
assert.throws(()=>selectBook(book,fund(prior,prior),older,{[d]:{...book,rows:[]}}))
const failed={available:false,reason:'dates'}
const kept=retainQualifiedComposition(failed,previous)
assert.equal(kept.visualFacts,previous.visualFacts)
assert.equal(kept.checkedAt,prior)
assert.equal(retainQualifiedComposition(failed).available,false)
assert.equal(retainQualifiedComposition({...previous,asOf:older},previous).retained,true)
const report=indexQualificationReport({proxy:kept},[{id:'proxy',error:'dates'}],d)
assert.equal(report.successes.length,0)
assert.equal(report.outcomes[0].status,'failed')
const block=name=>({...proof,rows:[{name,weightPct:99.65}]})
const complete={...book,compositionFacts:{method:snapshotMethod,basis:'fund',asOf:d,
  countries:block('Mexico'),sectors:block('Non classé')}}
checkBook(complete,isin,fund(prior,prior))
for(const key of Object.keys(proof)) {
  for(const entry of [null,'countries','sectors']){
    const bad=structuredClone(complete)
    const target=entry?bad.compositionFacts[entry]:bad
    target[key]='wrong'
    assert.throws(()=>checkBook(bad,isin,fund(d,d)))
  }
}
for(const row of [{name:'Unknown'},{name:'-'},{name:'Other'},{name:null},{weightPct:NaN},{weightPct:100}]){
  const bad=structuredClone(complete)
  Object.assign(bad.compositionFacts.sectors.rows[0],row)
  assert.throws(()=>checkBook(bad,isin,fund(d,d)))
}
const dir=mkdtempSync(tmpdir()+'/index-books-')
try {
  const path=pathToFileURL(dir+'/registry')
  writeFileSync(path,'previous')
  const before=fingerprint([path])
  assert.throws(()=>promote(path,'partial',()=>{throw Error('interrupted')}))
  assert.equal(readFileSync(path,'utf8'),'previous')
  promote(path,'converged',()=>fingerprint([path])===before)
  assert.throws(()=>promote(path,'obsolete',()=>fingerprint([path])===before))
  assert.equal(readFileSync(path,'utf8'),'converged')
  assert.deepEqual(readdirSync(dir),['registry'])
} finally {rmSync(dir,{recursive:true})}

// The transition registry must match each still-unmigrated book byte for byte.
// The producer may replace it with a fully bound book at any subsequent refresh.
import legacy from './index-legacy-books.json' with {type:'json'}
import holdings from '../src/data/dca-complete-holdings.json' with {type:'json'}
import {AUTOMATED_ETF} from '../src/data/automated-etf.js'
for (const id of Object.keys(legacy)) {
  const current = holdings[id]
  if (current?.subjectIsin) continue
  const share = AUTOMATED_ETF[id]
  assert.doesNotThrow(() => checkBook(current,id,share), id)
  const altered = structuredClone(current)
  altered.rows[0].name = 'Invalid issuer'
  assert.throws(() => checkBook(altered,id,share))
  assert.throws(() => checkBook({...current,sha256:'0'.repeat(64)},id,share))
}

const checkedAt = '2026-12-19T13:42:26Z'
const confirmed = {...previous, checkedAt, allocationSourceUrl:proof.sourceUrl, allocationSha256:proof.sha256,
  refresh:{status:'validated',asOf:prior,checkedAt,lastSuccessAt:checkedAt}}
assert.equal(sameDateDecision(confirmed, previous), 'confirmed')
for (const change of [{status:'failed'}, {lastSuccessAt:prior}, {checkedAt:prior}, {asOf:d}])
  assert.equal(sameDateDecision({...confirmed,refresh:{...confirmed.refresh,...change}},previous),'retained')
assert.equal(sameDateDecision(confirmed,confirmed),'retained')
assert.equal(sameDateDecision({...confirmed,allocationSha256:null},previous),'retained')
assert.equal(sameDateDecision({...confirmed,visualFacts:{...confirmed.visualFacts,countries:[['Canada',10]]}},previous),'conflict')

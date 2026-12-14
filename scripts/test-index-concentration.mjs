import companySources from './index-company-sources.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { aggregateCompanies, calculateConcentration, roundedComposition, retainQualifiedComposition } from '../src/data/index-concentration-core.js'
import { getIndexConcentration, compositionImageSheet, retainedCompositionDate } from '../src/data/index-company-compositions.js'
import identities from '../src/data/index-company-identities.json' with { type: 'json' }
import records from '../src/data/index-company-compositions.json' with { type: 'json' }
import observations from '../src/data/index-company-observations.json' with { type: 'json' }
import full from '../src/data/dca-complete-holdings.json' with { type: 'json' }
import { SHEETS } from '../src/data/index-factsheets.js'
import { emImiCompanyConcentration } from './lib/em-imi-company-concentration.mjs'
const grouped = aggregateCompanies([
  {isin:'US02079K3059',name:'Alphabet A',weightPct:3.14159}, {isin:'US02079K1079',name:'Different class label',weightPct:2.71828},
  {isin:'KR7005930003',name:'Samsung Electronics',weightPct:4}, {isin:'KR7005931001',name:'Preferred',weightPct:1},
  {isin:'KR7009150004',name:'Samsung Electro-Mechanics',weightPct:3},
], identities)
assert.equal(grouped.length, 3)
assert.equal(grouped[0].weightPct, 3.14159 + 2.71828)
assert.equal(grouped.find(r=>r.name==='Samsung Electronics').weightPct, 5)
assert.equal(grouped.find(r=>r.id==='KR7009150004').weightPct, 3, 'Similar names remain distinct')
for (const id of ['cac40','dow-jones','dax','world','acwi','sp500-pea','nasdaq-pea','msci-korea']) assert.ok(records[id].available, id)
for (const id of ['sp-global-dividend-aristocrats', 'sp-euro-dividend-aristocrats']) {
  assert.notEqual(records[id].approximation, true, `${id} must use official index composition only`)
  assert.equal(SHEETS.find(sheet => sheet.id === id).indexFacts.holdings.length, 10)
}
assert.equal(records['msci-korea'].approximation,true)
assert.equal(records['msci-korea'].asOf,records['msci-korea'].classificationAsOf)
assert.equal(records['msci-korea'].top.find(r=>r.name==='Samsung Electronics').securities.length,2)
assert.match(records['dow-jones'].method, /prix/)
assert.equal(records['dow-jones'].approximation, false)
// A failed refresh may retain an older qualified snapshot, including its visual facts.
// Dow Jones, Amundi FR0007056841, 2026-11-30. Identity corroborated by
// Amundi IE0003XJA0J9 and IE0009HF1MK9 holdings dated 2026-12-04.
const homeDepot = name => aggregateCompanies([{name, weightPct:4.24,
  isin:companySources.reviewedSecurityLabels[name]}],identities)
assert.deepEqual(homeDepot('HOME DEPOT INC')[0].securities,['US4370761029'])
assert.throws(()=>homeDepot('HOME DEPOT INC UNREVIEWED'), /Identifiant/)
const dow = records['dow-jones']
assert.equal(dow.asOf, dow.visualFacts.asOf)
assert.equal(dow.topWeight, dow.top.reduce((sum, row) => sum + row.weightPct, 0))
assert.ok(Math.abs(dow.topWeight - dow.visualFacts.holdings.reduce((sum, [, weight]) => sum + weight, 0)) < 1e-10)
if (!dow.retained) assert.deepEqual(dow.visualFacts, observations['dow-jones'].facts)
assert.equal(records.dax.topWeight, records.dax.top.reduce((s,r)=>s+r.weightPct,0))
assert.equal(records.world.top.find(r=>r.name==='Alphabet').securities.length, 2)
if (!records.world.retained) {
 const source=records.world.sourceBasis==='qualified-native-index'?full[records.world.indexProofSubjectIsin]:full.IE00B4L5Y983
 assert.equal(records.world.topWeight,aggregateCompanies([...source.rows].sort((a,b)=>a.isin.localeCompare(b.isin)),identities).slice(0,10).reduce((s,r)=>s+r.weightPct,0))
}
for(const id of Object.keys(records)) {
  const c=getIndexConcentration(id)
  if(!c.available) continue
  assert.equal(c.top.length,10,id)
  assert.equal(c.topWeight+c.otherWeight,100,id)
  if(c.sourceBasis==='qualified-native-index'){
   assert.equal(c.approximation,false,id)
   assert.equal(c.capabilities.mainFactsheet,false,id)
   assert.equal(c.visualFacts,undefined,id)
  }else{
   assert.ok(c.visualFacts.countries.length && c.visualFacts.sectors.length,id)
   assert.equal(c.asOf,c.visualFacts.asOf,id)
  }
  const display=roundedComposition(c)
  assert.equal(Math.round(display.reduce((s,v)=>s+v,0)*100),10000,id)
  assert.equal(Math.round(display.slice(0,10).reduce((s,v)=>s+v,0)*100),Math.round(c.topWeight*100),id)
  assert.ok(c.top.every((r,i)=>!i || c.top[i-1].weightPct>=r.weightPct),id)
}
const rows=Array.from({length:12},(_,i)=>({isin:`US0000000${String(i).padStart(3,'0')}`,name:`Same name ${i}`,weightPct:1.234567}))
const record={asOf:'2026-09-30',checkedAt:'2026-10-21',sourceUrl:'https://example.com',sha256:'a'.repeat(64),rows,complete:false}
assert.equal(calculateConcentration(record).available,false,'A partial list is not certified merely by its length')
assert.ok(Math.abs(calculateConcentration({...record,topCompaniesCertified:true}).topWeight-12.34567)<1e-10,'No renormalisation')
assert.equal(calculateConcentration({...record,rows:rows.slice(0,9),topCompaniesCertified:true}).available,false)
assert.equal(calculateConcentration({...record,complete:true}).available,false,'Incomplete full composition rejected')
assert.equal(calculateConcentration({...record,rows:rows.map(r=>({...r,weightPct:10})),complete:true}).available,false)
assert.equal(calculateConcentration({...record,rows:[{...rows[0],weightPct:NaN}],complete:true}).available,false)
assert.equal(calculateConcentration(null).available,false)
assert.equal(getIndexConcentration('world',new Date('2030-01-01')).status,'stale')
assert.equal(getIndexConcentration('not-an-index').status,'unavailable')
const sheet=SHEETS.find(s=>s.id==='world'), visual=compositionImageSheet(sheet,records.world)
assert.strictEqual(visual.returns,sheet.returns)
assert.strictEqual(visual.performance,sheet.performance)
assert.strictEqual(compositionImageSheet(sheet,{available:false}),sheet)
if(records.world.sourceBasis==='qualified-native-index')assert.strictEqual(visual,sheet,'A composition-only native source cannot replace countries/sectors or performances')
console.log('Concentration: company identities, complete/partial/absent data, own weights, Dow price weighting, precision, rounding, freshness and unchanged performance verified.')

const retained=retainQualifiedComposition({available:false,reason:'Transport or validation failed'},records.world)
assert.equal(retained.asOf,records.world.asOf)
assert.equal(retained.checkedAt,records.world.checkedAt)
assert.equal(retained.topWeight,records.world.topWeight)
assert.equal(retained.refresh.status,'failed')
assert.equal(retainQualifiedComposition({available:false},null).available,false)
assert.equal(retainedCompositionDate(retained), retained.asOf)
const sameMonthlyComposition = { ...records.world, retained: false, refresh: { status: 'validated' } }
assert.equal(retainedCompositionDate(retainQualifiedComposition(sameMonthlyComposition, retained)), null)
const newerComposition = { ...sameMonthlyComposition, asOf: '2099-01-31' }
assert.equal(retainedCompositionDate(retainQualifiedComposition(newerComposition, retained)), null)
const lastSuccessAt = '2026-11-20T08:00:00Z'
const retainedByCollector = { available: true, asOf: '2026-11-19', checkedAt: lastSuccessAt,
  refresh: { status: 'failed', asOf: '2026-11-19', lastSuccessAt, checkedAt: '2026-11-21T08:00:00Z' } }
assert.equal(retainedCompositionDate(retainedByCollector), retainedByCollector.asOf)
assert.equal(retainedCompositionDate({ ...retainedByCollector, asOf: '2026-11-20' }), null)

// Eleven security lines with two Alphabet classes still identify ten companies.
const eleven=[{isin:'US02079K3059',name:'Alphabet A',weightPct:4},{isin:'US02079K1079',name:'Alphabet C',weightPct:3},...rows.slice(0,9).map((r,i)=>({...r,weightPct:2-i/10}))]
const elevenResult=calculateConcentration({...record,rows:eleven,topCompaniesCertified:true},identities)
assert.equal(elevenResult.top.length,10)
assert.ok(elevenResult.top.some(r=>r.id===rows[8].isin))

// Exact BlackRock exception from the 2026-12-03 EM IMI proxy portfolio.
const dummy = { isin: null, name: 'MITAC HOLDINGS CORP DUMMY', weightPct: 0.00017 }
const emRows = [
  { isin: 'KR7005930003', name: 'SAMSUNG ELECTRONICS LTD', weightPct: 5.5907 },
  { isin: 'KR7005931001', name: 'SAMSUNG ELECTRONICS NON VOTING PRE', weightPct: 0.81128 },
  { isin: 'TW0003706008', name: 'MITAC HOLDINGS CORP', weightPct: 0.01721 },
  ...Array.from({ length: 153 }, (_, i) => ({
    isin: `US${String(i).padStart(10, '0')}`, name: `Verified line ${i}`, weightPct: i < 10 ? 1 - i / 100 : 0.58,
  })),
]
function emBook(securities = emRows, placeholder = dummy) {
  const rows = [...securities, placeholder]
  const selectedWeightPct = rows.reduce((sum, row) => sum + row.weightPct, 0)
  const cash = 100 - selectedWeightPct
  const {name, weightPct} = placeholder
  return {
    ...record, asOf: '2026-12-03', checkedAt: '2026-12-04T16:33:24.142497+00:00',
    basis: 'fund', complete: true, rows,
    navReconciliation: {
      schemaVersion: 1, method: 'Original NAV weights', asOf: '2026-12-03', normalizationApplied: false,
      sourceRowCount: rows.length + 1, selectedRowCount: rows.length, excludedRowCount: 1,
      publishedNetWeightPct: 100, selectedWeightPct, sourceWeightPctByType: { Equity: selectedWeightPct, Cash: cash },
      excludedWeightPctByType: { Cash: cash },
      unidentifiedPositions: [{ name, weightPct, ticker: null, exchange: 'NO MARKET (E.G. UNLISTED)', currency: 'TWD' }],
    },
  }
}
const em = emBook()
// December BlackRock EM IMI and EM ex-China. Bound the total unresolved
// weight, even if each individual line would pass the rank-gap test.
function decemberEm(weight = 0.00081) {
  const accton = { isin: 'TW0002345006', name: 'ACCTON TECHNOLOGY', weightPct: 0.1 }
  const starlux = { isin: 'TW0002646007', name: 'STARLUX AIRLINES LTD', weightPct: 0.01 }
  const rows = [
    { ...dummy, name: 'ACCTON TECHNOLOGY CORP DUMMY', weightPct: weight },
    { ...dummy, name: 'STARLUX AIRLINES CO LTD DUMMY', weightPct: weight },
  ]
  const book = emBook([...emRows, accton, starlux, ...rows])
  const entries = book.navReconciliation.unidentifiedPositions
  for (const { name, weightPct } of rows) entries.push({ ...entries[0], name, weightPct })
  return book
}
const decEm = decemberEm()
const projectedEm = emImiCompanyConcentration(decEm, identities)
assert.equal(projectedEm.available, true)
assert.equal(projectedEm.unidentifiedHolding.positions.length, 3)
assert.equal(projectedEm.unidentifiedHolding.weightPct, 0.00081 * 2 + dummy.weightPct)
assert.equal(emImiCompanyConcentration(decEm, identities, true).available, false)
assert.equal(emImiCompanyConcentration(decemberEm(0.006), identities).available, false)
for (const change of [{currency:'USD'}, {exchange:'TSE'}, {ticker:'X'}, {name:'Unknown'}]) {
  const altered = decemberEm()
  Object.assign(altered.navReconciliation.unidentifiedPositions[1], change)
  assert.equal(emImiCompanyConcentration(altered, identities).available, false)
}
const exChina = emBook([...emRows, { isin: 'TW0002345006', name: 'ACCTON TECHNOLOGY', weightPct: 0.1 }],
  { ...dummy, name: 'ACCTON TECHNOLOGY CORP DUMMY', weightPct: 0.00115 })
assert.equal(emImiCompanyConcentration(exChina, identities, true).available, true)

const originalEm = structuredClone(em)
assert.equal(calculateConcentration(em, identities).available, false)
const emTop = emImiCompanyConcentration(em, identities)
assert.equal(emTop.available, true)
assert.equal(emTop.unidentifiedHolding.weightPct, dummy.weightPct)
assert.equal(emTop.identifiedWeight, calculateConcentration({ ...em, rows: emRows }, identities).identifiedWeight)
assert.deepEqual(emTop.top[0].securities, ['KR7005930003', 'KR7005931001'])
assert.equal(emTop.top[0].weightPct, 6.40198)
assert.deepEqual(em, originalEm)
assert.equal(emImiCompanyConcentration(emBook([...emRows, emRows[2]]), identities).available, false)
assert.equal(emImiCompanyConcentration({ ...em, rows: [...emRows, emRows[2]] }, identities).available, false)
assert.equal(emImiCompanyConcentration(emBook(emRows, { ...dummy, weightPct: .02 }), identities).available, false)
const adjustedMiTac = { ...emRows[2], weightPct: emRows[2].weightPct + 100 - em.navReconciliation.selectedWeightPct + .00002 }
assert.equal(emImiCompanyConcentration(emBook(emRows.map(row => row === emRows[2] ? adjustedMiTac : row)), identities).reason, 'Somme des poids incohérente')
const unaccounted = emBook()
unaccounted.navReconciliation.unidentifiedPositions = []
assert.equal(emImiCompanyConcentration(unaccounted, identities).available, false)

await import('./test-native-index-company-view.mjs')

await import('./test-dow-concentration-refresh.mjs')

// Completed one-for-one redomestication: same economic company, two dated
// securities. Never alter the source ISINs, dates, NAV weights or price series.
{
 const rows=[{isin:'IE00BLNN3691',name:'Weatherford International plc',weightPct:.0441},
  {isin:'US94708K1034',name:'Weatherford International Corp',weightPct:.090565}]
 const before=JSON.stringify(rows)
 const a=aggregateCompanies(rows,identities),b=aggregateCompanies([...rows].reverse(),identities)
 assert.equal(a.length,1);assert.equal(a[0].id,'US94708K1034')
 assert.ok(Math.abs(a[0].weightPct-.134665)<1e-12)
 assert.equal(b[0].weightPct,a[0].weightPct)
 assert.deepEqual(new Set(a[0].securities),new Set(rows.map(r=>r.isin)))
 assert.equal(JSON.stringify(rows),before)
}

const {dwsEqualWeight} = await import('./lib/dws-equal-weight.mjs')
const dws = full.IE00BLNMYC90
if (dws.navReconciliation?.selectedWeightPct > 100.00001) {
  const accepted = dwsEqualWeight(dws, identities)
  assert(accepted.available)
  assert(!calculateConcentration(dws, identities).available)
  assert.deepEqual(accepted.top, aggregateCompanies(dws.rows, identities).slice(0,10))
  assert.equal(accepted.topWeight + accepted.otherWeight, 100)
  // Same portfolio under both DWS taxonomies. Mutate the classification
  // in memory only, retaining the net total even for invalid variants.
  const reit = 'Real Estate Investment Trust'
  const classify = (key, weight) => {
    const book = structuredClone(dws)
    const source = book.navReconciliation.sourceWeightPctByType
    source.Equities += source[reit] ?? 0
    delete source[reit]
    if (key) {
      source.Equities -= weight
      source[key] = weight
    }
    return dwsEqualWeight(book, identities)
  }
  const splitWeight = dws.navReconciliation.sourceWeightPctByType[reit] ?? dws.rows[0].weightPct
  assert.deepEqual(classify(null, 0), accepted)
  assert.deepEqual(classify(reit, splitWeight), accepted)
  assert.equal(classify('Real Estate Fund', splitWeight).available, false)
  assert.equal(classify(reit, -splitWeight).available, false)
  assert.equal(classify(reit, 0).available, false)
  assert.equal(classify(reit, 101).available, false)
  for (const corrupt of [
    b => {b.navReconciliation.normalizationApplied = true},
    b => {b.navReconciliation.excludedWeightPctByType.Cash = 0},
    b => {b.navReconciliation.qualifiedExcludedPositions[0].isin = 'IE00BLNMYC90'},
    b => {b.navReconciliation.asOf = '1900-01-01'},
    b => {b.rows[0].isin = b.rows[1].isin},
    b => {b.sourceUrl += '/other'},
  ]) {
    const changed = structuredClone(dws)
    corrupt(changed)
    assert.equal(dwsEqualWeight(changed, identities).available,false)
  }
}

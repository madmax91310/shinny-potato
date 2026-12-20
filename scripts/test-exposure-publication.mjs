import "./test-dca-rounding.mjs"
import assert from 'node:assert/strict'
import funds from '../src/data/automated-etf.json' with {type:'json'}
import {references,analyzeProfile,prepareProfile} from '../src/pages/dca-profiles/engine.js'
import {ALL_PROFILES} from '../src/pages/dca-profiles/data.js'
import {dcaExposure,publishedExposure,exposureView,publicationIssue} from '../src/pages/dca-profiles/exposure.js'
import {donutData,imageIssue} from '../src/pages/dca-profiles/image.js'
import {thomas} from './fixture-thomas.mjs'

const now=new Date('2026-12-15')
const rows=[['USA',60],['France',40.1],['Cash and/or Derivatives',-.1]]
const sourceUrl='https://etf.dws.com/api/pdp/en-gb/etf/IE0000000001/holdings'
const observation={sourceUrl,asOf:'2026-12-11',basis:'fund',compatibility:'dws-registration-net:fund',
 method:'Full physical securities portfolio; registration country and industry; net cash/derivatives retained',
 signedProof:{asOf:'2026-12-11',sourceUrl,negativeCash:[-.1],sha256:'a'.repeat(64),rows},
 rows:rows.map(([name,weightPct])=>({name,weightPct}))}
const lines=[{asset:'fund',isin:'IE0000000001',weight:100}]
function check(patch={},overrides={},engine=publishedExposure){
 return engine(lines,{fund:{provider:'DWS',isin:lines[0].isin,synthetic:false,countries:{...observation,...patch},...overrides}},'countries',now)
}
assert.equal(check().coverage,100)
assert.equal(check({}, {},dcaExposure).coverage,0)
assert.equal(check().groups[0].observations[0].adjustment,-.1)
assert.equal(check({},{synthetic:true}).coverage,0)
assert.equal(check({},{isin:'IE0000000002'}).coverage,0)
for(const patch of [{sourceUrl:''},{signedProof:null},{asOf:'2026-12-10'},{asOf:'2025-01-01'},{rows:null},
 {rows:[null]},{rows:observation.rows.slice(1)},{rows:[{name:'France',weightPct:NaN}]}])assert(publicationIssue(check(patch)))
for(const pairs of [[['France',55],['Japan',46],['Cash and/or Derivatives',-1]],[['France',80],['Japan',20.1],['Germany',-.1]]]){
 const result=check({rows:pairs.map(([name,weightPct])=>({name,weightPct})),signedProof:{...observation.signedProof,rows:pairs}})
 assert.equal(result.coverage,0)
}
const aliases=['Britain','GB','Großbritannien','Royaume-Uni']
assert.equal(check({rows:aliases.map(name=>({name,weightPct:25}))}).coverage,0)
const translated=publishedExposure(aliases.map(asset=>({asset,isin:lines[0].isin,weight:25})),
 Object.fromEntries(aliases.map(name=>[name,{isin:lines[0].isin,countries:{...observation,rows:[{name,weightPct:100}]}}])),'countries',now)
assert.deepEqual(translated.groups[0].rows.map(x=>[x.name,x.weight]),[['Royaume-Uni',100]])
const ssga=check({rows:[{name:'Malysia',weightPct:.139557},{name:'Kanada',weightPct:99.860443}]})
assert.equal(ssga.groups[0].rows[1].name,'Malaisie')
assert.equal(ssga.groups[0].rows[1].weight,.139557)
assert(publicationIssue(check({rows:[{name:'Pour',weightPct:100}]})))
assert(publicationIssue(check({rows:[{name:'France',weightPct:99.999}]})))
assert.equal(imageIssue({countries:check(),sectors:check({rows:[]})},'countries'),undefined)
assert(imageIssue({countries:check(),sectors:check({rows:[]})},'all'))
assert.equal(thomas.lines.reduce((s,x)=>s+x.weight,0),100)
assert.equal(analyzeProfile(thomas).monthly,450)
for(const p of [thomas,...ALL_PROFILES.map(x=>prepareProfile(x))]){
 const result=analyzeProfile(p)
 assert.deepEqual(result.errors,[])
 const altered=analyzeProfile({...p,lines:p.lines.map(x=>({...x,amount:x.amount+1}))})
 for(const field of ['countries','sectors']){
  assert.deepEqual(result[field],altered[field])
  const v=exposureView(result[field])
  assert(Math.abs(v.coverage+v.portfolioMissing+result[field].neutralWeight-100)<1e-7)
  if(!v.eligible)continue
  // A published Vanguard sector table can itself exceed the 0.1 point cap.
  // Compute this independently of the export policy and require an explicit refusal.
  const excess=field==='sectors'&&p.lines.some(line=>{
   const t=references[line.asset]?.sectors
   return line.weight>0&&t?.sourceUrl?.startsWith('https://fund-docs.vanguard.com/')&&
    Math.abs(t.rows.reduce((s,r)=>s+r.weightPct,0)-100)>.100000001
  })
  if(excess){
   assert.match(publicationIssue(result[field]),/Écart non justifié/)
   for(const id of ['complete','both','sectors'])assert(imageIssue(result,id))
   for(const id of ['allocation','countries'])assert(!imageIssue(result,id))
   continue
  }
  assert(!publicationIssue(result[field]),p.id+' '+field+' '+publicationIssue(result[field]))
  const chart=donutData(result,field)
  assert(Math.abs(chart.rows.reduce((s,r)=>s+(r.components?.missing??0),0)-v.missing)<1e-8)
  if(p===thomas)assert.equal(v.group.observations.find(x=>x.asset==='equalweight').weight,34)
 }
}
// The input register is authoritative even before the build regenerates the DCA shards.
for(const isin of ['IE0007Y8Y157','IE000YYE6WK5']){
 const table=funds[isin].countries
 assert(!table.rows.some(x=>/^pour$/i.test(x.name)))
 if(table.asOf==='2026-11-30')assert.equal(table.rows.find(x=>x.name==='Singapore')?.weightPct,isin==='IE0007Y8Y157' ? 0.17 : 3.19)
}
console.log('Publication DCA · rapprochement signé, refus indépendants, conservation et invariance des versements')
const parent={asOf:'2026-09-30',method:'Same-date complete parent fund-NAV positions',weightPct:20.3,sourceUrl}
const assetAllocation={asOf:'2026-10-31',sourceUrl,basis:'fund',rows:[{name:'Actions',weightPct:19.62},{name:'Obligations',weightPct:80.37},{name:'Liquidités',weightPct:.01}]}
const expired=check({},{equitySleeve:parent,assetAllocation})
assert.equal(expired.coverage,0)
assert(Math.abs(exposureView(expired).portfolioMissing-19.62)<1e-9)
assert.equal(check({},{equitySleeve:parent}).neutralWeight,0)

// Removing a source must close only its own axis, even when other funds remain.
for(const [id,asset,weight] of [['karim','equalweight',68],['laurent','equalweight',69],['debate-rachid','materials',21]]){
 const profile=prepareProfile(ALL_PROFILES.find(x=>x.id===id))
 assert.equal(profile.lines.find(x=>x.asset===asset).weight,weight)
 for(const field of ['countries','sectors']){
  const damaged={...references,[asset]:{...references[asset],[field]:undefined}}
  const unavailable=publishedExposure(profile.lines,damaged,field)
  assert(publicationIssue(unavailable))
  assert(exposureView(unavailable).portfolioMissing>=weight-1e-8)
  const other=field==='countries'?'sectors':'countries'
  assert.deepEqual(publishedExposure(profile.lines,damaged,other),publishedExposure(profile.lines,references,other))
 }
}
const leon=prepareProfile(ALL_PROFILES.find(x=>x.id==='debate-leon'))
const geography=exposureView(analyzeProfile(leon).countries)
assert.equal(geography.rows.filter(x=>['Royaume-Uni','Britain'].includes(x.name)).length,1)
assert.deepEqual(geography.group.observations.map(x=>x.asset).sort(),leon.lines.map(x=>x.asset).sort())
assert.equal(thomas.lines.filter(l=>l.isin?.length===12).reduce((n,l)=>n+l.weight,0),89)
assert(thomas.lines.some(l=>l.label==='Or physique'&&l.weight===8&&l.amount===0))

// Every combined export must honour both independent axis decisions.
for(const [asset,ref] of Object.entries(references)){
 const position=[{asset,isin:ref.isin||'',label:ref.name,weight:100}]
 const a=Object.fromEntries(['countries','sectors'].map(field=>[field,publishedExposure(position,references,field)]))
 const issue=publicationIssue(a.countries)||publicationIssue(a.sectors)
 for(const id of ['complete','all','both'])assert.equal(Boolean(imageIssue(a,id)),Boolean(issue),asset+' '+id)
 assert.equal(imageIssue(a,'allocation'),undefined)
 for(const axis of ['countries','sectors']){
  assert.equal(Boolean(imageIssue(a,axis)),Boolean(publicationIssue(a[axis])))
  if(!imageIssue(a,axis)){
   const chart=donutData(a,axis)
   assert(Math.abs(chart.rows.reduce((s,r)=>s+r.weight,0)-100)<1e-8,asset)
   assert(Math.abs(chart.rows.reduce((s,r)=>s+(r.components?.missing??0),0)-chart.missing)<1e-8,asset)
  }
  const table=ref[axis]
  if(table?.signedProof){
   assert(table.rows.some(r=>r.weightPct<0))
   assert.equal(table.signedProof.asOf,table.asOf)
   assert.deepEqual(table.signedProof.rows,table.rows.map(r=>[r.name,r.weightPct]))
  }
 }
}

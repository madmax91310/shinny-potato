import assert from 'node:assert/strict'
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
const translated=check({rows:['Britain','GB','Großbritannien','Royaume-Uni'].map(name=>({name,weightPct:25}))})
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
  assert(!publicationIssue(result[field]),p.id+' '+field+' '+publicationIssue(result[field]))
  assert(!donutData(result,field).rows.some(x=>x.name==='Non ventilé ici'))
  if(p===thomas)assert.equal(v.group.observations.find(x=>x.asset==='equalweight').weight,34)
 }
}
for(const r of Object.values(references))assert(!r.countries?.rows.some(x=>/^pour$/i.test(x.name)))
console.log('Publication DCA · rapprochement signé, refus indépendants, conservation et invariance des versements')
const parent={asOf:'2026-09-30',method:'Same-date complete parent fund-NAV positions',weightPct:20.3,sourceUrl}
const assetAllocation={asOf:'2026-10-31',sourceUrl,basis:'fund',rows:[{name:'Actions',weightPct:19.62},{name:'Obligations',weightPct:80.37},{name:'Liquidités',weightPct:.01}]}
const expired=check({},{equitySleeve:parent,assetAllocation})
assert.equal(expired.coverage,0)
assert(Math.abs(exposureView(expired).portfolioMissing-19.62)<1e-9)
assert.equal(check({},{equitySleeve:parent}).neutralWeight,0)

import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {thomas} from './fixture-thomas.mjs'
import {references} from '../src/pages/dca-profiles/records.js'
import {integerPercentages,exposurePercentage,donutData,imageIssue} from '../src/pages/dca-profiles/image.js'
import {publishedExposure} from '../src/pages/dca-profiles/exposure.js'

const {reference,revision}=JSON.parse(readFileSync(new URL('./fixtures/dca-rounding-20261214.json',import.meta.url)))
const rounded=(...values)=>integerPercentages(values.map(weight=>({weight})))
assert.deepEqual(rounded(49.49,50.51),[49,51])
assert.deepEqual(rounded(49.50,50.50),[50,50])
assert.deepEqual(rounded(49.51,50.49),[50,50])
assert.deepEqual(rounded(30.5,20.5,49),[31,20,49])
assert.deepEqual(rounded(33.4,33.3,33.3),[34,33,33])
assert.deepEqual(rounded(33.6,33.6,32.8),[34,33,33])
assert.deepEqual(rounded(30,40),[30,40])
assert.deepEqual(rounded(40,59),[40,59])
assert.deepEqual(rounded(60,41),[60,41])
assert.deepEqual(rounded(),[])
assert.deepEqual(rounded(0,49.5,50.5,0),[0,50,50,0])
assert.deepEqual(rounded(0,0),[0,0])
assert.deepEqual(rounded(49.49,49.51,0),[49,50,0])
assert.deepEqual(rounded(0.25,0.25,0.25,99.25),[1,0,0,99])
assert.throws(()=>rounded(-.1,100.1))
assert.throws(()=>rounded(NaN))
assert.equal(exposurePercentage(.01,0),'< 1 %')
assert.equal(exposurePercentage(99.99,100),'> 99 %')
const near=(x,y)=>assert(Math.abs(x-y)<1e-10,x+' vs '+y)
const now=new Date('2026-12-15T12:00Z')
for(const [edition,us,industry] of [[{},49.48322673866202,21.52613453560934],[revision,50.38248878769081,21.618946250102873]]){
 const refs={...reference,'crypto-btc':references['crypto-btc'],equalweight:{...reference.equalweight,...edition}}
 for(const field of ['countries','sectors']){
  const geo=field==='countries'
  for(const lines of [thomas.lines,[...thomas.lines].reverse(),thomas.lines.map(l=>({...l,amount:0}))]){
   const result=publishedExposure(lines,refs,field,now)
   const analysis={[field]:result}
   assert(!imageIssue(analysis,field))
   const data=donutData(analysis,field,4)
   near(data.eligible,88.8206909)
   near(data.coverage,geo?88.8206909:88.8086909)
   near(data.rows[0].weight,geo?us:industry*data.coverage/data.eligible)
   assert.deepEqual(integerPercentages(data.rows),geo?[50,7,7,6,30]:[22,16,11,10,41])
   for(const count of [3,4,6]){
    const {rows}=donutData(analysis,field,count)
    near(rows.reduce((s,x)=>s+x.weight,0),100)
    assert.equal(rows.at(-1).name,geo?'Autres expositions':'Autres et non classés')
    near(rows.at(-1).components.missing,geo?0:100*.012/data.eligible)
    near(rows[0].weight,data.rows[0].weight)
   }
  }
  const bad={...refs,equalweight:{...refs.equalweight,[field]:{...refs.equalweight[field],signedProof:null}}}
  const partial=publishedExposure(thomas.lines,bad,field,now)
  assert(imageIssue({[field]:partial},field))
  assert(!imageIssue({[field]:partial},'allocation'))
 }
}
console.log('Deux éditions DWS, arrondis collectifs, regroupements et refus vérifiés')

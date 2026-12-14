import assert from 'node:assert/strict'
import {generatePortfolio,renderTweetText,PROFILES,RISK_ORDER,isCompatible,getReplacementCandidates,replacePortfolioAsset} from '../src/pages/portfolio-generator/engine.js'
import {constructionIssues,overlapNotes} from '../src/pages/portfolio-generator/controls.js'
import {focusedValid,eligible,americanShare} from '../src/pages/portfolio-generator/focusedProfiles.js'
import {displayWeights} from '../src/pages/portfolio-generator/weights.js'
import {getAsset} from '../src/data/portfolio-assets.js'
import {validAllocation} from '../src/pages/portfolio-generator/performance.js'
let seed=3147656
Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
const thirds=['msci_world','sp500','nasdaq100'].map((id,i)=>({id,pct:i===2?33.334:33.333}))
assert.deepEqual(thirds.map(r=>displayWeights(thirds.toReversed()).get(r)),[33.33,33.33,33.34])
assert.ok(overlapNotes(thirds).length)
assert.throws(()=>displayWeights([{id:'a',pct:99.99}]))
assert.equal(eligible(getAsset('msci_world_amundi_pea'),Date.now()+32*86400000),false)
assert.equal(americanShare(thirds),null)
for(const {id} of PROFILES)for(const risk of RISK_ORDER){
 if(!isCompatible(id,risk)){assert.throws(()=>generatePortfolio([],risk,id));continue}
 const history=[]
 for(let i=0;i<300;i++){
  const p=generatePortfolio(history,risk,id)
  assert.equal(p.profileId,id)
  assert.equal(p.riskId,risk)
  assert.ok(validAllocation(p.selection)&&focusedValid(id,p.selection))
  assert.deepEqual(constructionIssues(p.selection,risk),[])
  assert.ok(Object.values(p.perf).length===6 && Object.values(p.perf).every(Number.isFinite))
  if(p.bound.min!=null)assert.ok(Math.min(...Object.values(p.perf))>=p.bound.min)
  assert.doesNotMatch(renderTweetText(p),/NaN|undefined|Infinity|Que penses-tu/)
  if(i===0){
   const [first]=p.selection
   const locked=generatePortfolio([],risk,id,{locked:[first]})
   assert.equal(locked.selection.find(r=>r.id===first.id)?.pct,first.pct)
   for(const r of p.selection){
    const [option]=getReplacementCandidates(p,r.id)
    if(option)assert.ok(focusedValid(id,replacePortfolioAsset(p,r.id,option.id).selection))
   }
  }
  history.push(p)
  if(history.length>40)history.shift()
 }
 console.log(id,risk,300)
}
const {compareWorld}=await import('../src/pages/portfolio-generator/comparison.js')
const reference={...getAsset('msci_world_ishares'),pct:100}
assert.equal(compareWorld([reference]).gap,0)
const short=Object.fromEntries(Object.entries(reference.calendarReturns).slice(-3))
assert.equal(compareWorld([{...reference,calendarReturns:short}]).gap,0)
assert.ok(!compareWorld([{...reference,calendarReturns:{...short,2024:null}}]).ok)
assert.ok(!compareWorld([{...getAsset('fonds_euros'),pct:100}]).ok)
assert.throws(()=>generatePortfolio([],'dynamique','pea',{locked:[{id:'bitcoin',pct:75}]}))
const small=[{id:'a',pct:0.001},{id:'b',pct:99.999}]
assert.equal(displayWeights(small).get(small[0]),0.001)
console.log('Comparaison, absence de données, verrou impossible et petite ligne vérifiés.')

import {reconcileDca} from './lib/dca-refresh.mjs'
import assert from 'node:assert/strict'
import {publishedExposure} from '../src/pages/dca-profiles/exposure.js'
import {donutData} from '../src/pages/dca-profiles/image.js'
import {searchAssets} from '../src/pages/dca-profiles/management.js'

const now=new Date('2026-07-01')
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,JSON.stringify({a,b}))
function chart(tables,amounts=[100],dates=[],reverse=false){
 const assets=['IE0002XZSHO1','europe','FR0013412020']
 const refs={},lines=tables.map((table,i)=>{
  const asset=assets[i],isin=asset==='europe'?'FR0011550193':asset
  refs[asset]={isin,countries:{asOf:dates[i]||'2026-06-30',sourceUrl:'https://example.org',basis:'index',compatibility:'fixture',rows:Object.entries(table).map(([name,weightPct])=>({name,weightPct}))}}
  return {asset,isin,weight:100*amounts[i]/amounts.reduce((a,b)=>a+b)}
 })
 return donutData({countries:publishedExposure(reverse?lines.reverse():lines,refs,'countries',now)},'countries',3)
}
for(const isin of ['FR0013412020','FR0011440478'])assert.deepEqual(searchAssets(isin),[isin])
const d=chart([{France:49.995,Other:50}])
close(d.rows[0].weight,49.995)
close(d.rows[1].components.missing,.005)
close(d.rows[1].components.source,50)
assert.equal(d.rows[1].name,'Autres et non classés')
for(const delta of [0,1e-12,.000001,.7,1,2,50]){
 const v=chart([{France:100-delta}])
 close(v.rows.reduce((s,r)=>s+r.weight,0),100)
 assert.equal(v.rows.length,delta<=1e-9?1:2)
}
const tables=['Japan','Canada','Italy'].map((country,i)=>({[country]:31,['local'+i]:29,['region'+i]:22,[['France','FR','france'][i]]:18}))
for(const amounts of [[34,33,33],[340,330,330]]){
 const v=chart(tables,amounts)
 assert.deepEqual(v,chart(tables,amounts,[],true))
 assert.equal(v.rows[0].name,'France')
 close(v.rows[0].weight,18)
 close(v.rows.at(-1).components.identified,82-31*.67)
}
for(const bad of [{FR:60,France:40},{France:'99,9'},{France:80,Japan:21},{France:-1,Japan:100}])close(chart([bad]).missing,100)
const mixed=chart([{France:50,Japan:50.01},{Canada:99.99}],[50,50])
close(mixed.group.observations.find(o=>o.asset==='IE0002XZSHO1').excess,.005)
close(mixed.missing,.005)
close(chart(tables,[40,30,30],['2026-04-15']).missing,40)
close(chart([{Cash:20,France:80}]).missing,0)
close(chart([{France:100}], [100],['2025-01-01']).missing,100)
console.log('DCA · agrégation, précision et périmètre vérifiés')

const initial={fund:{isin:'FR0011550193',countries:{sourceUrl:'https://example.org',basis:'index',compatibility:'fixture',asOf:'2026-06-01',rows:[{name:'France',weightPct:60},{name:'Japan',weightPct:40}]}}}
const log=[],run=(candidate,previous)=>reconcileDca(structuredClone(candidate),previous,now,s=>log.push(s))
const first=run(initial,{}),second=run(initial,first)
assert.deepEqual(first,second)
const down={fund:{isin:initial.fund.isin}}
const retained=run(down,second)
assert.equal(retained.fund.countries.asOf,initial.fund.countries.asOf)
assert.match(retained.fund.countries.status,/absente/)
assert.deepEqual(run(down,retained),retained)
assert.deepEqual(run(initial,retained),initial)
assert.equal(log.length,2)
assert.deepEqual(run(down,{}),down)
const cut=structuredClone(initial)
cut.fund.countries.rows.pop()
assert.match(run(cut,initial).fund.countries.status,/perte/)
assert.deepEqual(run({fund:{isin:'FR0011440478'}},initial),{fund:{isin:'FR0011440478'}})
console.log('Deux passes, panne répétée et reprise',log)

const signed=structuredClone(initial)
signed.fund.synthetic=true
signed.fund.countries.basis='fund'
assert.match(publishedExposure([{asset:'fund',isin:signed.fund.isin,weight:100}],signed,'countries',now).excluded[0].reason,/substitution/)
assert.deepEqual(reconcileDca(structuredClone(down),retained,new Date('2027-01-01')),down)
const unassigned=chart([{France:98,Unassigned:2}])
assert.equal(unassigned.rows.at(-1).components.unclassified,2)
assert.equal(unassigned.rows.at(-1).name,'Non ventilé ici')

// A thousand neutral positions sum to slightly less than 100 in binary64.
// Reloading this portfolio must never feed an empty chart to the PNG renderer.
const neutral=Array.from({length:1000},()=>({asset:'gold',weight:.1}))
const empty=donutData({countries:publishedExposure(neutral,{},'countries',now)})
assert.equal(empty.eligible,0)
assert.deepEqual(empty.rows.map(r=>[r.name,r.weight]),[['Sans objet',100]])

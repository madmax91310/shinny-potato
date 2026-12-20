import assert from 'node:assert/strict'
import {samples} from './patrimoine-fixtures.mjs'
import {balance,holding,sci,prepare} from '../src/pages/patrimoine-personnalites/lib.js'

const [a,b,c]=samples
const [start,end]=a.periods
const security=b.periods[0].rows[0]
const sciBase={assets:500000,debt:200000,proportional:true,rights:[0.2]}
assert.equal(sci(sciBase),60000)
assert.equal(sci({...sciBase,rights:[0.5,0.4]}),60000)
for(const patch of [{rights:[]},{rights:[2]},{debt:null},{proportional:false},{assets:null}]){
  assert.equal(sci({...sciBase,...patch}),null)
}
assert.equal(balance(start).net,260000)
assert.equal(balance(end).net,370000)
assert.equal(balance({...end,debtsComplete:false}),null)
assert.equal(balance({...end,rows:end.rows.slice(0,2)}),null)
assert.equal(balance({...end,rows:[...end.rows,...end.rows]}),null)
for(const patch of [{nominal:1000},{underlying:true},{scope:'Commun'},{settled:true},{amount:null}]){
  assert.equal(balance({...end,rows:[...end.rows.slice(0,2),{...end.rows[2],...patch}]}),null)
}
assert.equal(holding(security,security.priceDate),Number(25000000n*4938n/100n))
for(const patch of [{quantity:0},{price:null},{priceDate:'2024-06-29'},{fraction:0.2},{quoteCurrency:'USD'}]){
  assert.equal(holding({...security,...patch},security.priceDate),null)
}
assert.equal(prepare(c,'Estimation').scope,'Familial')
assert.equal(prepare(c,'Portrait'),null)
assert.equal(prepare({...b,withdrawn:true},'Participation'),null)
assert.equal(prepare({...a,demo:false},'Évolution'),null)
assert.notEqual(prepare(a,'Portrait').key,prepare({...a,id:'autre'},'Portrait').key)
assert.notEqual(prepare(a,'Portrait',1).key,prepare(a,'Portrait').key)
assert.match(prepare({...a,conflicts:['A1','A2']},'Portrait').warning,/A1.*A2/)
for(const change of [{scope:'Familial'},{method:'Cours'},{date:start.date}]){
  assert(!prepare({...a,periods:[start,{...end,...change}]},'Évolution').tweet)
}
console.log('Bilans, SCI, titres, périmètres, homonymes, conflits et retraits vérifiés.')

import {profile} from "../src/pages/patrimoine-personnalites/profiles.js"
import {catalog,rotation,securities,presidential} from '../src/pages/patrimoine-personnalites/data.js'
const control = {AMZN:20524020640923n,NVDA:10511275116150n,CRM:288784127324n,
  NFLX:249590362260n,TSLA:16366687019952n}
assert.equal(new Set(securities.map(x=>x.form.cik)).size,5)
assert.equal(securities.length,5)
for (const d of securities){
  assert(!d.demo)
  const result=prepare(d,'Participation')
  assert.equal(BigInt(result.cents),control[d.id])
  assert.equal(BigInt(d.quantity)*BigInt(d.priceCents),control[d.id])
  for(const s of [result.value,result.price,result.count, d.date.split('-').reverse().join('/')]){
    for (const text of [result.tweet,result.alt,result.cards.flat().join(' ')]) assert(text.includes(s))
  }
  assert(result.tweet.includes(d.form.url) && result.tweet.endsWith(d.quote.url))
  assert(result.tweet.replace(/https:\S+/g,'x'.repeat(23)).length<=280)
  for(const patch of [{date:'2027-01-01'},{quantity:0},{priceCents:null},{currency:'EUR'},
    {quote:null},{form:{...d.form,cik:null}},{form:{...d.form,direction:'V'}}]){
    assert.equal(prepare({...d,...patch},'Participation'),null)
  }
  assert.equal(prepare({...d,quantity:d.form.volume},'Participation'),null)
  if(d.form.holding){
    assert.equal(prepare({...d,quantity:d.form.balance},'Participation'),null)
    assert.equal(prepare({...d,form:{...d.form,holding:undefined}},'Participation'),null)
  }
  if(['NFLX','NVDA','TSLA'].includes(d.id))assert.match(result.tweet,/^Le trust/)
  if(d.id==='CRM')assert.match(result.tweet,/ou via son trust/)
}
const parts={key:'SCI',type:'Parts de sociétés',amount:60000,fraction:0.2,
  sci:{basis:'parts déclarées',valueOfRights:60000,provenFraction:0.2}}
const paid={type:'Dettes',key:'Prêt',settled:true,amount:0,fraction:1}
assert.equal(balance({...end,rows:[parts,paid]}).net,60000)
assert.equal(balance({...end,rows:[{...parts,fraction:null},paid]}),null)
assert.equal(balance({...end,rows:[{...parts,amount:500000},paid]}),null)
assert.equal(balance({...end,rows:[parts,paid,{...parts,key:'Bien',exposure:'SCI'}]}),null)
console.log('5 positions contrôlées au cent, SCI et dette soldée vérifiées.')

// Totaux indépendants rapprochés des fichiers BR du TSE (centavos).
const totals={'LULA':742372578,'JAIR BOLSONARO':231755473,'CIRO GOMES':303976197,
  'SIMONE TEBET':232373538,'MARINA SILVA':11883513,'GERALDO ALCKMIN':137913170,
  'FERNANDO HADDAD':42845109,'HENRIQUE MEIRELLES':37749670070,'DILMA':175069564,'AÉCIO NEVES':250352181}
assert.equal(presidential.length,10)
assert.equal(new Set(catalog.map(d=>d.name)).size,catalog.length)
assert.equal(new Set(catalog.map(d=>d.id)).size,catalog.length)
assert(!catalog.some(d=>d.demo))
for(const d of presidential){
  const m=prepare(d,'Biens déclarés')
  assert.equal(m.cents,totals[d.ballot])
  assert.equal(prepare({...d,values:d.values.slice(1)},'Biens déclarés'),null)
  assert.equal(prepare({...d,values:d.values.map(()=>null)},'Biens déclarés'),null)
  for(const s of [m.tweet,m.alt,m.cards.flat().join(' ')]){
    assert(s.includes(m.value) && s.includes(d.date.slice(0,4)))
  }
  assert(m.tweet.includes(d.url) && m.tweet.includes('dettes ne sont pas déduites'))
  assert(m.tweet.replace(/https:\S+/g,'x'.repeat(23)).length<=280)
}
console.log('10 déclarations de biens vérifiées.')

import {families,archives,groups,politicians,managers} from '../src/pages/patrimoine-personnalites/data.js'
assert.deepEqual(archives,[...families,...securities,...presidential])
assert.deepEqual(families.map(x=>x.bps),[4170,772,4781,2746,4410])
assert.equal(new Set(families.map(x=>x.company)).size,5)
for(const d of families){
  const m=prepare(d,'Actionnariat')
  assert.equal((BigInt(d.quantity)*20000n+BigInt(d.totalShares))/(2n*BigInt(d.totalShares)),BigInt(d.bps))
  for(const text of [m.alt,m.tweet,[m.name,m.title,...m.cards.flat()].join(' ')]){
    for(const field of [d.name,d.company,m.value,m.count,m.total,d.date.split('-').reverse().join('/')])assert(text.includes(field))
    assert(!/[€$]/.test(text))
  }
  assert(m.tweet.includes(d.url) && m.tweet.replace(/https:\S+/g,'x'.repeat(23)).length<=280)
  for(const patch of [{date:'2020-01-01'},{quantity:0},{totalShares:null},{bps:d.bps+1},{holder:null}]){
    assert.equal(prepare({...d,...patch},'Actionnariat'),null)
  }
}
console.log('5 participations françaises vérifiées, 20 archives uniques.')

import {angles} from '../src/pages/patrimoine-personnalites/lib.js'
assert.deepEqual(groups.map(g=>catalog.filter(d=>d.category===g).length),[15,10,10])
assert.deepEqual(catalog,[...politicians,...managers])
assert.equal(new Set([...archives,...catalog].map(d=>d.id)).size,55)
assert.equal(new Set(managers.map(d=>d.owner)).size,20)
assert.equal(catalog[0].name,'Emmanuel Macron')
assert.deepEqual(politicians.flatMap(d=>d.reports.map(r=>r.values.reduce((a,b)=>a+b))),
  [24683744,12251534,3000,7807364,151437700,1912200,11458700,14891700,10924600,1159000,1427700,
    12000000,157015600,3084400,173480600,21002300,17272800])
assert.deepEqual(managers.map(d=>d.quantity),[6290260,561051,565677,1221328,33689786,1512347,587909,
  464275.261,2683,5085,878551932,70100666,3940,710172677,182140,166992934,1158232353,16158273,359101692,227560])
assert.equal(rotation.length,35)
assert.deepEqual(catalog.filter(d=>!rotation.includes(d)).map(d=>d.name),[])
assert.equal(new Set(catalog.map(d=>profile(d).tweet.split('\n')[0])).size,35)
for(const d of catalog){
  const angle=angles(d)[0]
  const m=profile(d)
  assert.equal(prepare({...d,suspension:'En attente'},angle),null)
  if(d.suspension)assert.equal(prepare(d,angle),null)
  else assert.deepEqual(prepare(d,angle),m)
  assert.equal(m.blocks.join('\n\n'),m.tweet)
  for(const post of m.blocks)assert(post.replace(/https:\S+/g,'x'.repeat(23)).replace(/[\u1100-\u1fff\u200e-\u200f\u2020-\u2031\u2038-\u{10ffff}]/gu,'xx').length<=275)
  for(const s of [m.alt,m.tweet,[m.name,m.title,...m.cards.flat()].join(' ')]){
    assert(!/NaN|undefined|Infinity/.test(s))
    assert(s.includes(d.name)&&s.includes(m.value)&&s.includes(d.date.split('-').reverse().join('/')),d.name)
    if(d.company)assert(s.includes(d.company)&&s.includes(d.asset),d.name)
  }
  for(const r of d.reports||[d])assert(m.tweet.includes(r.url))
  if(m.rates.length)assert(m.tweet.includes('eurofxref-hist.zip'))
  if(d.id==='SEC1789597')assert(m.rates.length===1&&m.tweet.includes('63 029 €'))
  if(m.rates.length)assert.equal(profile({...d,moves:d.moves.map(x=>({...x,usdPerEuro:0}))}),null)
  if(d.id==='DSP29059')assert(m.tweet.includes('314 377 €'))
  if(d.id==='JO-MACRON')assert(m.tweet.includes('124 322,10 €')&&m.tweet.includes('21 518,95 €'))
  for(const patch of [{date:'2027-01-01'},{withdrawn:true},...(d.reports?
    [{currency:'USD'},{reports:d.reports.map(r=>({...r,values:[null]}))}]:
    [{quantity:0},{quantity:null},{published:'1900-01-01'},{sha256:''}])]){
    assert.equal(prepare({...d,...patch},angle),null)
  }
}
assert.equal(prepare({...catalog[0],reports:catalog[0].reports.slice(1)},angles(catalog[0])[0]),null)
console.log('35 personnes, 37 pièces, 15 + 10 + 10, décimales, dates et périmètres vérifiés.')

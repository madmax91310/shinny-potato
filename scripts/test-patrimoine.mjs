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

import {catalog} from '../src/pages/patrimoine-personnalites/data.js'
const control = {AMZN:20524020640923n,NVDA:1314546220125n,CRM:288784127324n,
  NFLX:45648840n,TSLA:16366687019952n}
assert.equal(new Set(catalog.map(x=>x.form.cik)).size,5)
assert.equal(catalog.length,5)
for (const d of catalog){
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
  if(d.id==='TSLA')assert.match(result.tweet,/via un trust/)
}
const parts={key:'SCI',type:'Parts de sociétés',amount:60000,fraction:0.2,
  sci:{basis:'parts déclarées',valueOfRights:60000,provenFraction:0.2}}
const paid={type:'Dettes',key:'Prêt',settled:true,amount:0,fraction:1}
assert.equal(balance({...end,rows:[parts,paid]}).net,60000)
assert.equal(balance({...end,rows:[{...parts,fraction:null},paid]}),null)
assert.equal(balance({...end,rows:[{...parts,amount:500000},paid]}),null)
assert.equal(balance({...end,rows:[parts,paid,{...parts,key:'Bien',exposure:'SCI'}]}),null)
console.log('5 positions contrôlées au cent, SCI et dette soldée vérifiées.')

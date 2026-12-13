import assert from 'node:assert/strict'
import twitter from 'twitter-text'
import { prototype } from '../src/pages/etf-sheets/prototypes.js'

// Jeux synthétiques figés. Une prochaine collecte ne doit pas faire échouer la CI.
const examples = [
  ['FR001400U5Q4','index',['US0378331005','US5949181045','US67066G1040'],[5.979033,3.756546,3.537],'13,27 %'],
  ['FR0013412012','index',['TW0002330008','KR7005930003','KR7000660001'],[19.202288,7.853377,6.405181],'33,46 %'],
  ['FR0010527275','fund',['US26614N2018','FR0000124141','US0304201033'],[4.014743,4.008931,3.963],'11,99 %'],
  ['LU3180074463','fund',['DE0007164600','NL0010273215','DE000BAY0017'],[8.370283,6.395453,4.07],'18,84 %'],
]
for (const [isin,basis,ids,weights,total] of examples) {
  const rows = ids.map((id,i)=>({isin:id,weightPct:weights[i]}))
  const h = {basis,sourceUrl:'https://example.org',asOf:'2026-12-09',rows}
  const sample = prototype({isin},h,'B')
  assert.equal(sample.total,total)
  assert(twitter.parseTweet(sample.text).valid)
  assert(sample.text.includes(isin))
  assert.doesNotMatch(sample.text,/ci-dessous|undefined|NaN/)
  assert.equal(Boolean(prototype({isin},h,'A')),isin==='FR001400U5Q4')
  assert.equal(prototype({isin},h,'ref'),undefined)
  assert.equal(prototype({isin,performanceCurrency:'USD'},h,'B'),undefined)
  for(const diff of [{basis:basis==='fund'?'index':'fund'},{sourceUrl:''},{asOf:'2026-12-10'},
    {rows:rows.slice(1)},{rows:rows.toReversed()},{rows:[rows[0],rows[0],rows[2]]},
    ...[NaN,Infinity,-1,110].map(weightPct=>({rows:[{...rows[0],weightPct},...rows.slice(1)]}))]){
    assert.equal(prototype({isin},{...h,...diff},'B'),undefined)
  }
}
console.log('4 jeux synthétiques : portée, dates, identités, sommes avant arrondi, devises et longueur X validées.')

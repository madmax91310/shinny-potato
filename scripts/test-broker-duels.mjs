import assert from 'node:assert/strict'
import { BROKER_TARIFFS as rates } from '../src/data/broker-tariffs.js'
import { BROKERS, DUELS, buildTweet } from '../src/pages/broker-comparator/data.js'
import { brokerDuel } from '../src/pages/broker-comparator/duelText.js'

const pairs = DUELS.map(({a,b}) => [a,b].sort().join('/'))
assert.equal(new Set(pairs).size,28)
assert.equal(pairs.length,28)
assert.deepEqual(DUELS.filter(d=>d.done).map(d=>d.a+'/'+d.b),['tr/bourso','tr/xtb','tr/fortuneo','tr/ibkr','bourso/ibkr'])
const names = {tr:'Trade Republic', ibkr:'Interactive Brokers', bourso:'BoursoBank', caidf:'Crédit Agricole Île-de-France', saxo:'Saxo', fortuneo:'Fortuneo', xtb:'XTB', bd:'Bourse Direct'}
for (const {id:a} of BROKERS) for (const {id:b} of BROKERS) {
  const post=buildTweet([a,b])
  if(a===b){assert.equal(post,'');continue}
  const title=id=>id==='saxo'?'SAXO BANQUE':names[id].toUpperCase()
  assert.equal(post.split('\n')[0], '🥊 '+title(a)+' VS '+title(b))
  assert(!/undefined|\bNaN\b|\[|\]|VERDICT|POINTS FAIBLES|gratuit|\btu\b|\bton\b|visuel|https?:|\*|<[^>]+>/i.test(post))
  assert.equal(post,brokerDuel([a,b]).text)
  assert(!post.includes('VIP'))
  verifyFormat(post,a,b)
  assert.equal(post.includes('Je suis affilié à XTB'),[a,b].includes('xtb'))
}
const day='2026-12-13'
const sample=(ids,change)=>{const copy=simulated(day,true);change(copy);return brokerDuel(ids,copy,day)}
const pair=['fortuneo','saxo']
const once=sample(pair,r=>{
  r.fortuneo.profile.dca.available=null
})
assert.equal(once.blocks.length,0)
assert.match(once.text,/0,20 % avec un minimum de 20 €\n• 30 €/)
assert.match(once.text,/Nasdaq et NYSE : 0,08 % avec un minimum de 1 USD/)
assert(!once.text.includes('📅'))
const partial=sample(['tr','ibkr'],r=>{r.tr.profile.pme.available=null;delete r.tr.fields.directPrice})
assert(partial.blocks.length && !partial.text.split('🔵')[0].includes('PEA-PME'))
const inactive=sample(['bd','saxo'],r=>{r.bd.checkedAt='2026-11-29'})
assert(inactive.blocks.some(message=>message.includes('Bourse Direct')))
const check=sample(pair,r=>{
  r.fortuneo.checkedAt=r.saxo.checkedAt=day
  r.fortuneo.values.threshold=650
  r.fortuneo.values.rate=0.37
  delete r.fortuneo.fields.change
})
assert.match(check.text,/650 €.*0,37 %/s)
assert(check.text.includes('💱') && check.text.includes('🇺🇸'))
assert.deepEqual(check.omitted.filter(x=>['fx','us'].includes(x.field)).map(x=>x.missing),[['fortuneo'],['fortuneo']])
assert(sample(pair,r=>delete r.saxo.values.minimum).blocks.length)
assert(sample(pair,r=>delete r.fortuneo.sourceUrl).blocks.length)
assert(sample(pair,r=>r.saxo.checkedAt='2026-12-05').blocks.length)
assert(sample(pair,r=>delete r.saxo).blocks.length)
assert.match(sample(pair,r=>delete r.saxo.profile.ifu).text,/📝[^]*🟢 Fortuneo : ✅[^🔵]*💬/u)
assert(brokerDuel(pair,simulated(day,true),'2026-12-21').blocks.length)
for(const ids of [[],['tr'],['tr','tr'],['tr','bd','saxo'],['tr','other']])assert(brokerDuel(ids).blocks.length)
console.log('28 duels, 56 ordres, historique, conditions, omissions et blocages vérifiés.')

// Dates synthétiques uniquement, sans écriture dans le registre.
function simulated(date, includeBd) {
  const snapshot = structuredClone(rates)
  for(const [id,o] of Object.entries(snapshot)){
    for(const entry of [o,...Object.values(o.fields),...Object.values(o.profile),...Object.values(o.duel),...Object.values(o.facts ?? {})]) {
      entry.checkedAt=date
      delete entry.suspended
      if(entry.asOf>date) entry.asOf=null
    }
    if(id==='bd' && !includeBd) o.checkedAt='2026-11-29'
  }
  return snapshot
}
const count=(snapshot,date)=>DUELS.filter(({a,b})=>!brokerDuel([a,b],snapshot,date).blocks.length).length
const frozen=simulated(day,false)
for(const days of [7,8,30,90]){
  const date=new Date(Date.parse(day)+days*86400000).toISOString().slice(0,10)
  for(const {a,b} of DUELS) {
    const result=brokerDuel([a,b],simulated(date,true),date)
    verifyFormat(result.text,a,b)
    assert(result.text.includes('📁') && result.text.includes('🇫🇷'))
  }
  const totals=[count(frozen,date),count(simulated(date,false),date),count(simulated(date,true),date)]
  assert.deepEqual(totals,[days===7?21:0,21,28])
  console.log(date,'sans collecte / renouvelé sauf BD / renouvelé intégralement',totals)
}
const conflict=simulated(day,true)
conflict.xtb.duel.inactivity.suspended='contradiction'
assert.equal(count(conflict,day),21)
const isolated=simulated(day,true)
isolated.xtb.duel.inactivity.checkedAt='2026-12-05'
assert.equal(count(isolated,day),21)
isolated.bourso.duel.minimum.values.pea=50
assert.equal(count(isolated,day),15)
delete isolated.saxo.duel.us
const optional=brokerDuel(pair,isolated,day)
assert.equal(optional.blocks.length,0)
assert.match(optional.text,/🇺🇸[^]*🟢 Fortuneo/)
assert(optional.omitted.some(r=>r.field==='us' && r.missing.join()==='saxo'))

const retained = simulated(day,true)
const failures = {'tr:profile:dca':'indisponible', 'xtb:profile:cash':'indisponible'}
const selected = brokerDuel(['tr','xtb'],retained,day,failures)
assert.equal(selected.checks.length,1)
assert(selected.text.includes(selected.checks[0].line))
assert.equal(selected.checks[0].date,day)
assert.equal(selected.checks[0].url,retained.tr.profile.dca.sourceUrl)
assert.equal(brokerDuel(['tr','xtb'],retained,day,{}).checks.length,0)
delete retained.xtb.profile.dca
assert.equal(brokerDuel(['tr','xtb'],retained,day,failures).checks.length,1)
assert(brokerDuel(['tr','xtb'],conflict,day,{}).checks.some(c=>c.blocked && c.reason.includes('inactivité')))

function verifyFormat(post,a,b) {
  assert.doesNotMatch(post,/\. +\p{Extended_Pictographic}/u)
  assert.doesNotMatch(post,/Tarifs consultés|Comparatif des formules|Tarifs en ligne|hors fiscalité|promotions non mentionnées|\n{3}|[ \t]+$|^ /mi)
  const order = ['📁','🇫🇷','🇪🇺','🇺🇸','🌍','💶','🔄','💱','🏦','📤','📝','💬']
  const chunks = post.split('\n\n')
  let previous = -1
  for (const [index,chunk] of chunks.entries()) {
    assert(chunk && chunk.split('\n').slice(1).every(line => line.startsWith('• ')))
    const section = order.findIndex(icon => chunk.startsWith(icon))
    if (section !== -1) {
      assert(section > previous)
      previous = section
      if (!chunk.startsWith('💬')) assert.match(chunks[index+1],/^(🟢|🔵) /)
    }
    for (const [marker,id] of [['🟢',a],['🔵',b]]) {
      if (!chunk.startsWith(marker)) continue
      assert(chunk.startsWith(marker+' '+names[id]))
      if (!chunk.includes(' : ✅')) assert(chunks[index+1].startsWith('• '))
    }
  }
  assert.equal(chunks.at(-2),`💬 Vous êtes plutôt ${names[a]} ou ${names[b]} ?`)
  assert.equal(chunks.at(-1),'Et surtout, qu’est-ce qui vous a fait choisir l’un plutôt que l’autre ?')
  if (post.includes('📝')) assert.match(chunks.at(-3),/^(Les deux établissements fournissent un IFU|🔵 .* : ✅)/)
}

const reference = ['bourso','fortuneo']
const fixture = simulated(day,true)
function syntheticFact(values) {
  return {...fixture.fortuneo.duel.cap,statement:'Extrait de test',values}
}
fixture.fortuneo.facts = {
  venues:syntheticFact({}),
  selection:{...syntheticFact({}),isins:['FR0013346681']},
  europe:syntheticFact({rate:0.21,minimum:22,additional:32}),
  usPlans:syntheticFact({fee:9.5,threshold:10500,rate:0.13}),
}
fixture.bourso.facts = {europe:syntheticFact({fee:11.95,threshold:4100,rate:0.3})}
const campaign = fixture.fortuneo.fields.offerAmundi
Object.assign(campaign,{start:day,until:'2026-12-14'})
campaign.values.minimumOrder = 550
fixture.bourso.fields.minimumOrder.values.etfEuronext = 110
fixture.fortuneo.profile.jeune.available = false
for (const ids of [reference,[...reference].reverse()]) {
  const {text,blocks}=brokerDuel(ids,fixture,day)
  assert.deepEqual(blocks,[])
  verifyFormat(text,...ids)
  assert.match(text,/Fortuneo\n\n(?:• .*\n){3}• PEA Jeune ❌/)
  assert.match(text,/ETF sur PEA et CTO à Paris et Amsterdam : 110 €/)
  assert.match(text,/14 décembre 2026 inclus.*\n• .*550 €/)
  assert.match(text,/Vous achetez un ETF chaque mois/)
  assert.match(text,/BoursoBank \(Découverte\)\n\n• 11,95 € jusqu’à 4 100 €/)
  assert.match(text,/Fortuneo \(Starter\)\n\n• Allemagne.*\n• 0,21 %/)
  assert.match(text,/Avec Progress ou Trader Pro chez Fortuneo\n\n• 9,50 € jusqu’à 10 500 €/ )
  assert.match(text,/0,0025 point de cours/)
  assert.match(text,/J\+1 majoré de 0,12 %/)
  assert.doesNotMatch(text,/achats d’ETF sur PEA reste à vérifier|documents consultés/)
  assert.deepEqual(text.match(/^(?:📁|🇫🇷|🇪🇺|🇺🇸|🌍|💶|🔄|💱|🏦|📤|📝|💬)/gm),['📁','🇫🇷',...(fixture.bourso.facts?.europe && fixture.fortuneo.facts?.europe ? ['🇪🇺'] : []),'🇺🇸','🌍','💶','🔄','💱','🏦','📤','📝','💬'])
}
assert.match(brokerDuel(reference,fixture,campaign.until).text,/550 €/)
assert.doesNotMatch(brokerDuel(reference,fixture,'2026-12-15').text,/550 €|14 décembre/)
campaign.start='2026-12-14'
assert.doesNotMatch(brokerDuel(reference,fixture,day).text,/550 €/)
campaign.start=day
campaign.checkedAt='2026-12-01'
fixture.fortuneo.profile.jeune.available=null
delete fixture.bourso.fields.minimumOrder.values.etfEuronext
const limited=brokerDuel(reference,fixture,day).text
assert.doesNotMatch(limited,/550 €|PEA Jeune ❌|ETF sur PEA et CTO à Paris/)
assert.match(limited,/Actions hors BoursoMarkets sur PEA/)

// La dernière preuve reste fraîche à minuit le 1er janvier. L’offre, elle, expire.
const yearEnd = simulated('2026-12-30',true)
const amundi = yearEnd.fortuneo.fields.offerAmundi
yearEnd.fortuneo.facts = {selection:{...fixture.fortuneo.facts.selection,checkedAt:'2026-12-30'}}
Object.assign(amundi,{start:'2026-09-01',until:'2026-12-31'})
for(const date of ['2026-12-30','2026-12-31','2027-01-01']) {
  const {text}=brokerDuel(reference,yearEnd,date)
  assert.equal(text.includes('31 décembre 2026'),date < '2027')
  assert.match(text,/BoursoMarkets/)
}
Object.assign(amundi,{start:'2027-01-01',until:'2027-02-28',checkedAt:'2027-01-01'})
assert.match(brokerDuel(reference,yearEnd,'2027-01-01').text,/28 février 2027/)
yearEnd.fortuneo.facts.selection.suspended='liste modifiée'
assert.doesNotMatch(brokerDuel(reference,yearEnd,'2027-01-01').text,/28 février 2027/)

// Projection of the real 16 December branch artefact, independent of today's tariffs.
import {readFileSync} from 'node:fs'
const historical = ext => readFileSync(new URL('./fixtures/broker-tariffs/duel-20261216.'+ext,import.meta.url),'utf8')
const locked = brokerDuel(reference,JSON.parse(historical('json')),'2026-12-16',{})
assert.deepEqual(locked.blocks,[])
assert.equal(locked.text,historical('txt'))
assert.equal(locked.coverage.filter(c=>!c.missing.length).length,9)
for(const {a,b} of DUELS) {
  const versions = [[a,b],[b,a]].map(ids=>brokerDuel(ids))
  for (const [index,result] of versions.entries()) {
    assert.equal(result.coverage.length,11)
    assert.equal(result.text.split('Voici le comparatif 👇').length,2)
    assert(!result.text.includes('\n\n\n'))
    assert(!/Tarifs consultés le|Comparatif des formules/.test(result.text))
    for(const [n,c] of result.coverage.entries()){
      assert.equal(result.text.split('\n').includes(c.label),c.missing.length<2)
      assert.deepEqual(c.missing.slice().sort(),versions[1-index].coverage[n].missing.slice().sort())
      assert(c.missing.every(id=>c.reasons[id]))
    }
  }
  // Match each block to the same broker after reversal, including alternative plans.
  const blocksOf = result => result.text.split(/\n\n(?=🟢|🔵)/u).slice(1).map(block=>
    block.slice(2).split(/\n\n(?=📁|🇫🇷|🇪🇺|🇺🇸|🌍|💶|🔄|💱|🏦|📤|📝|💬|Sur PEA, les frais|Les deux établissements)/u)[0]).sort()
  assert.deepEqual(...versions.map(blocksOf))
}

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
  assert(!/undefined|NaN|\[|\]|VERDICT|POINTS FAIBLES|gratuit|\btu\b|\bton\b|visuel|https?:|\*|<[^>]+>/i.test(post))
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
assert(!check.text.includes('💱') && !check.text.includes('🇺🇸'))
assert(sample(pair,r=>delete r.saxo.values.minimum).blocks.length)
assert(sample(pair,r=>delete r.fortuneo.sourceUrl).blocks.length)
assert(sample(pair,r=>r.saxo.checkedAt='2026-12-05').blocks.length)
assert(sample(pair,r=>delete r.saxo).blocks.length)
assert(!sample(pair,r=>delete r.saxo.profile.ifu).text.includes('📝'))
assert(brokerDuel(pair,simulated(day,true),'2026-12-21').blocks.length)
for(const ids of [[],['tr'],['tr','tr'],['tr','bd','saxo'],['tr','other']])assert(brokerDuel(ids).blocks.length)
console.log('28 duels, 56 ordres, historique, conditions, omissions et blocages vérifiés.')

// Dates synthétiques uniquement, sans écriture dans le registre.
function simulated(date, includeBd) {
  const snapshot = structuredClone(rates)
  for(const [id,o] of Object.entries(snapshot)){
    for(const entry of [o,...Object.values(o.fields),...Object.values(o.profile),...Object.values(o.duel)]) {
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
assert(!optional.text.includes('🇺🇸'))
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
assert.equal(brokerDuel(['tr','xtb'],retained,day,failures).checks.length,0)
assert(brokerDuel(['tr','xtb'],conflict,day,{}).checks.some(c=>c.blocked && c.reason.includes('inactivité')))

function verifyFormat(post,a,b) {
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
  assert.match(text,/0,0025 point de cours/)
  assert.match(text,/J\+1 majoré de 0,12 %/)
  assert.match(text,/ne précisent pas si vous pouvez programmer/)
  assert.deepEqual(text.match(/^(?:📁|🇫🇷|🇺🇸|🌍|💶|🔄|💱|🏦|📤|📝|💬)/gm),['📁','🇫🇷','🇺🇸','🌍','💶','🔄','💱','🏦','📤','📝','💬'])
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

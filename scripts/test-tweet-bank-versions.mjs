import assert from 'node:assert/strict'
import { TWEETS } from '../src/pages/tweet-bank/data.js'
import { curateTweet } from '../src/lib/tweet-discovery.js'
import { reviews } from '../src/pages/tweet-bank/validity.js'
import { copyPayload, matchesReference, resumeVersion } from '../src/pages/tweet-bank/versions.js'
import editorial from '../src/pages/tweet-bank/editorial.json' with { type:'json' }

const today = '2026-12-14'
const proof = text => ({ text, verifiedText:text, checkedAt:today, asOf:today, verifiedAsOf:today })
const byId = new Map(TWEETS.map(t => [t.id, curateTweet(t)]))
assert.equal(TWEETS.length, byId.size)
assert.equal(reviews.size, 87)
assert.equal(editorial.length, reviews.size)
const counts = {}
for (const [id, row] of reviews) {
  const tweet = byId.get(id)
  assert(tweet && row.reason && ['A','B','C'].includes(row.decision))
  counts[tweet.category] = (counts[tweet.category] ?? 0) + 1
  const matches = await matchesReference(tweet.text, row.hash)
  // Generated compositions may advance independently. A stale proposal must be withdrawn.
  if (!matches) {
    assert(!row.proposal && String(id).startsWith('pedagogy:'), String(id))
    console.warn('Nouvelle composition à relire', id)
  }
  assert(!await matchesReference(tweet.text+' ', row.hash))
  if (row.holdOriginal) assert.equal(copyPayload({tweet, version:proof(tweet.text)}, true, today), null)
  if (row.proposal) {
    assert.notEqual(row.decision, 'A')
    assert.notEqual(row.proposal, tweet.text)
    const old = {...proof('Brouillon fictif'), favorite:true, extra:7}
    const version = resumeVersion(old, row.proposal)
    assert.equal(version.extra, 7)
    assert(version.favorite)
    assert.deepEqual(version.savedVersions, [proof(old.text)])
    assert.equal(copyPayload({tweet, version}, true, today), null)
    assert.equal(copyPayload({tweet, version}, false, today), row.proposal)
  }
}
assert.deepEqual(counts, {Storytelling:18, 'Simulation & chiffres':18, 'Bilan patrimoine':12,
  'Engagement & débat':14, 'Actu & humour':2, 'Pédagogie':23})
const tweet = byId.get(1)
const text = '  Été ✨\n\n  '
const valid = proof(text)
for (const version of [{text}, {...valid,asOf:null}, {...valid,checkedAt:'2026-12-13'},
  {...valid,verifiedText:'Autre'}, {...valid,verifiedAsOf:'2025-01-01'}]) {
  assert.equal(copyPayload({tweet, version}, true, today), null)
  assert.equal(copyPayload({tweet, version}, false, today), text)
}
for (const extra of [{blocked:true},{familyDate:today},{tweet:{...tweet,recovered:true}}]) {
  const input = {tweet,version:valid,...extra}
  assert.equal(copyPayload(input, true, today), null)
  assert.equal(copyPayload(input, false, today), text)
}
for (const publish of [true,false]) assert.equal(copyPayload({tweet,version:proof('  ')},publish,today),null)
assert.equal(copyPayload({tweet,version:valid},true,today),text+'\n\n📅 Bilan personnel arrêté au '+today+'.')
console.log('87 décisions, empreintes, blocages, reprise et preuve exacte OK')

// Recalculate the dated examples independently of the editorial strings.
function futureValue(payment, years, annualRate, initial = 0) {
  const monthly = Math.expm1(Math.log1p(annualRate) / 12)
  let balance = initial
  for (let month = 0; month < 12 * years; month++) balance += balance * monthly + payment
  return balance
}
function includesAmount(id, amount) {
  const expected = Math.round(amount).toString()
  assert(reviews.get(id).proposal.replace(/\s/g, '').includes(expected+'€'), String(id))
}
for (const years of [30,40]) includesAmount('simulation:commencer-25-ou-35-ans', futureValue(200,years,.08))
for (const id of [8,45]) {
  const balance = futureValue(300,33,.08)
  includesAmount(id, balance)
  includesAmount(id, balance - 300*396)
}
includesAmount(14, futureValue(300,35,.08,8050))
const net = (fees, tax) => 10000 + 10000 * ((1.08 - fees) ** 30 - 1) * (1 - tax)
includesAmount('simulation:world-pea-cto-30-ans', net(.002,.186) - net(.0005,.314))

const series = (await import('../src/data/ranking-histories.json', {with:{type:'json'}})).default['long-sp500']
assert.equal(series.symbol, '^SP500TR')
assert.equal(series.currency, 'USD')
const prices = new Map(series.points)
const wins = []
for (let year=2015; year<=2025; year++) {
  const previous = prices.get((year-1)+'-12')
  let lump = 12000, dca = 0, last = previous
  for (let month=1; month<=12; month++) {
    const next = prices.get(year+'-'+String(month).padStart(2,'0'))
    assert(last>0 && next>0)
    dca = (dca + 1000) * next / last
    lump *= next / last
    last = next
  }
  if (dca > lump) wins.push(year)
}
const comparison = reviews.get('simulation:lump-sum-dca-sp500-2015-2025').proposal
assert(comparison.includes((11-wins.length)+' fois sur 11'))
for (const year of wins) assert(comparison.includes(year+' →'))
console.log('Projections, PEA/CTO et onze années S&P 500 TR USD vérifiés.')

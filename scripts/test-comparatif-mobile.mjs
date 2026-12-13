import assert from 'node:assert/strict'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import { catalogue, themes, alias } from '../src/pages/tweet-midi/formats/comparatif/catalogue.js'
import { comparison, policy, publication } from '../src/pages/tweet-midi/formats/comparatif/model.js'
import { pct, calendar } from '../src/pages/tweet-midi/formats/comparatif/returns.js'
const ids = [...catalogue.keys()]
for (const isin of ['FR0007056841','FR0010524777','FR0010527275']) assert.equal(catalogue.get(isin).income,null)
let pairs = 0, qualified = 0, prepared = 0, blocked = 0
for (const [i,a] of ids.entries()) {
  assert(comparison({ids:[a,a]}).error)
  for (const b of ids.slice(i+1)) {
    const x = comparison({ids:[a,b]}), y = comparison({ids:[b,a]})
    assert.equal(x.error,undefined,a+' '+b)
    assert.equal(x.error,y.error)
    assert.equal(x.reason,y.reason)
    assert.equal(x.currency,y.currency)
    assert.deepEqual(x.periods,y.periods)
    assert.deepEqual(x.funds,[...y.funds].reverse())
    if (x.gap != null) assert(Math.abs(x.gap+y.gap)<1e-8)
    if (x.result) {
      qualified++
      assert.deepEqual(x.result.values,[...y.result.values].reverse())
    }
    pairs++
  }
}
assert.equal(pairs,ids.length*(ids.length-1)/2)
for (const theme of themes) {
  const subject = theme.id
  for (const currency of ['native','EUR','USD']) {
    const m = comparison({subject,currency})
    if (theme.ids.length<2) { assert(m.error); blocked++; continue }
    assert(!m.error)
    for (const period of ['off',...m.periods]) for (const version of ['short','long']) {
      const pub = publication({subject,currency,period,version})
      assert(!pub.error)
      assert(pub.text && !/undefined|\bNaN\b|\b(tu|toi|tes|ton)\b/i.test(pub.text),subject)
      assert(parseTweet(pub.text).weightedLength <= (version==='short'?280:25000),subject)
      assert.equal(pub.funds.length,theme.ids.length)
      for (const f of pub.funds) assert(pub.text.includes(version==='short'?f.ticker:f.isin),subject)
      if (pub.result) {
        assert(pub.rows.some(row=>row.name.endsWith(' en '+pub.currency)))
        assert(pub.text.includes(pub.currency),subject)
        assert(!pub.text.includes(' en '+(pub.currency==='EUR'?'USD':'EUR')+' — '))
      }
      prepared++
    }
  }
}
assert.equal(alias('nasdaq-equal-selection'),'nasdaq-equal-weight')
assert(comparison({subject:'absent'}).error)
assert(comparison({ids:['bad',ids[0]]}).error)
assert(comparison({subject:'sp500-meme-indice-pea',period:'2025'}).error)
const recent = publication({subject:'sp500-meme-indice-pea'})
assert(!recent.result && !recent.text.includes('0,12 %') && recent.text.includes('29/05/2025'))
const world = publication({subject:'meme-indice-msci-world'})
assert(world.text.includes('18 €'))
assert(policy(world.funds,{peaOnly:true}))
assert(policy(world.funds,{peaRequired:['IE00B4L5Y983']}))
assert.equal(world.gap,.18)
assert.equal(pct(null),'—')
assert.equal(pct(0),'0,00 %')
assert.equal(pct(.004),'< 0,01 %')
assert.equal(pct(-.005),'−0,01 %')
const f = catalogue.get('IE00B4L5Y983')
assert(!calendar([f,{...f,perf:null}],'EUR').periods.length)
assert(!calendar([f,{...f,perf:{...f.perf,basis:'index'}}],'EUR').periods.length)
assert(!calendar([f,{...f,perf:{...f.perf,years:{2025:null}}}],'EUR').periods.length)
const covered = comparison({subject:'world-eur-hedged',currency:'EUR',period:'2025'})
// Contrôle indépendant sur le calendrier BlackRock et les deux cours de clôture BCE.
const expected = 121.160365 * 1.0389 / 1.175 - 100
assert(Math.abs(covered.result.values[1].total-expected)<.005)
assert(Math.abs(covered.result.values[0].total-16.336386)<.005)
const us = publication({ids:['IE00BK5BQV03','IE00BFMXXD54'],period:'2023–2025',currency:'USD'})
assert(us.text.includes('85 %') && us.text.includes('31/10/2026'))
assert.equal(us.result.values[0].total.toFixed(2),'78.62')
assert.equal(us.result.values[1].annual.toFixed(2),'22.67')
console.log({catalogue:ids.length,pairs,orders:pairs*2,qualified,prepared,blocked})
assert.match(publication({subject:'selection-etats-unis-1',version:'short'}).text,/quotidien|journée/)
assert.match(publication({subject:'etc-metaux'}).text,/0,45 %/)
assert.equal(publication({subject:'meme-indice-bitcoin'}).funds.every(f=>f.kind==='ETP'),true)

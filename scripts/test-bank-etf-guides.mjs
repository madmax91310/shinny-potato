import assert from 'node:assert/strict'
import { ETF_GUIDES } from '../src/pages/tweet-bank/etf-guides.js'
import { TWEETS } from '../src/pages/tweet-bank/data.js'
import { contentValidity, renderBankCopy } from '../src/pages/tweet-bank/validity.js'
import { copyPayload } from '../src/pages/tweet-bank/versions.js'
import { curateTweet, groupTweetVariants, matchesTweet } from '../src/lib/tweet-discovery.js'
import { selectBank } from '../src/pages/tweet-bank/lib.js'
import { publicationDates } from '../src/pages/tweet-bank/x-history.js'
import { worldShare } from '../src/pages/tweet-bank/worldShare.js'
import { AUTOMATED_ETF } from '../src/data/automated-etf.js'
import { PEA_REVIEWS_BY_ISIN } from '../src/data/instrument-pea.js'

const day = '2026-12-15'
const rows = TWEETS.map(curateTweet)
const dates = publicationDates(rows, {})
const filters = {category:'Guide ETF', view:'bank', origin:'initial'}
const select = (today, state) => selectBank(groupTweetVariants(rows.map(t => ({
  ...t, last_published: dates[t.id] || '', copyReady: contentValidity(t, undefined, today).ready,
}))), {}, {...filters,state}, today)
const mixed = select(day)
assert.ok(mixed.some(t => t.id === 27))
assert.ok(mixed.some(t => t.variants.length > 1))
assert.ok(!mixed.some(t => [37,39,41].includes(t.id)))
const list = select(day,'ready')
assert.ok(ETF_GUIDES.length >= 52)
for (const key of ['text','title','id']) assert.equal(new Set(ETF_GUIDES.map(g => g[key])).size, ETF_GUIDES.length)
for (const {id,title,text,sources} of ETF_GUIDES) {
  assert.equal(TWEETS.filter(t => t.id === id).length, 1)
  const entry = mixed.find(t => t.id === id)
  assert.ok(entry && matchesTweet(entry, title), id)
  assert.ok(sources.length && sources.every(s => new URL(s.url).protocol === 'https:' && s.checkedAt))
  assert.doesNotMatch(text,/undefined|NaN|\{WPEA\}|\*\*|\n{3}/)
  // Les collectes postérieures ne peuvent pas certifier une date passée.
  if (entry.dataContract.fields.some(f => f.checkedAt > day)) continue
  assert.ok(list.some(t => t.id === id), id)
  assert.equal(renderBankCopy(entry, undefined, day), text)
  assert.equal(copyPayload({tweet:entry, familyDate:'2026-11-01'}, true, day), null)
  assert.equal(copyPayload({tweet:entry, familyDate:'2026-10-31'}, true, day), text)
  assert.equal(contentValidity(entry, {text: text + '!'}, day).ready, false)
  assert.equal(contentValidity(entry, undefined, '2027-01-15').ready, false)
}
const isin = 'IE0002XZSHO1'
const fixture = {id:'etf-guide:replication', text:'{WPEA}', sources:[]}
const record = AUTOMATED_ETF[isin]
const fee = record.characteristicChecks.terPct
const changed = worldShare(fixture, {[isin]:{...record, characteristics:{...record.characteristics,terPct:0.31}}})
assert.match(changed.text, /^• iShares MSCI World Swap PEA UCITS ETF EUR \(Acc\)\n\n🆔 IE0002XZSHO1\n💸 Frais annuels : 0,31 %\n📈 Capitalisant\n✅ PEA \| ✅ CTO$/)
const missing = worldShare(fixture, AUTOMATED_ETF, {})
assert.doesNotMatch(missing.text, /❌|✅/)
assert.equal(copyPayload({tweet:missing}, true, day), null)
const expired = worldShare(fixture, AUTOMATED_ETF, {[isin]:{...PEA_REVIEWS_BY_ISIN[isin], checkedAt:'2026-10-01'}})
assert.equal(contentValidity(expired, undefined, fee.checkedAt).ready, false)
console.log(ETF_GUIDES.length, 'guides ETF vérifiés')

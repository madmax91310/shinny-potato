import assert from 'node:assert/strict'
import { ETF_GUIDES } from '../src/pages/tweet-bank/etf-guides.js'
import { TWEETS } from '../src/pages/tweet-bank/data.js'
import { contentValidity, renderBankCopy } from '../src/pages/tweet-bank/validity.js'
import { groupTweetVariants, matchesTweet } from '../src/lib/tweet-discovery.js'
import { selectBank } from '../src/pages/tweet-bank/lib.js'

const day = '2026-12-14'
const groups = groupTweetVariants(TWEETS.map(t => ({...t, copyReady: contentValidity(t, undefined, day).ready})))
const list = selectBank(groups, {}, {category:'Guide ETF', view:'bank', state:'ready', unpublished:true}, day)
assert.equal(ETF_GUIDES.length, 13)
assert.equal(new Set(ETF_GUIDES.map(g => g.text)).size, 13)
for (const guide of ETF_GUIDES) {
  const {id, title, text, sources} = guide
  assert.equal(TWEETS.filter(t => t.id === id).length, 1)
  const entry = list.find(t => t.id === id)
  assert.ok(entry && matchesTweet(entry, title), id)
  assert.ok(sources.length && sources.every(s => new URL(s.url).protocol === 'https:'))
  assert.equal(renderBankCopy(entry, undefined, day), text)
  assert.equal(contentValidity(entry, {text: text + '!'}, day).ready, false)
  assert.equal(contentValidity(entry, undefined, '2027-01-14').ready, false)
}
console.log('13 guides ETF vérifiés')

import assert from 'node:assert/strict'
import { TWEETS } from '../src/pages/tweet-bank/data.js'
import { publicationDates, additions } from '../src/pages/tweet-bank/x-history.js'
import { groupTweetVariants } from '../src/lib/tweet-discovery.js'
import { filterAndSortTweets } from '../src/pages/tweet-bank/lib.js'
import { reviewPolicy } from '../src/pages/tweet-bank/validity.js'

const dates = publicationDates(TWEETS, {})
assert.equal(new Set(TWEETS.map(t => String(t.id))).size, TWEETS.length)
assert.equal(dates[7], '2026-08-27')
assert.equal(publicationDates(TWEETS, { 7: '' })[7], '')
assert.equal(publicationDates(TWEETS, { 7: '2026-12-01' })[7], '2026-12-01')
for (const tweet of TWEETS.filter(t => t.xHistory)) {
  for (const {status, date} of tweet.xHistory) {
    assert.match(status, /^\d{19}$/)
    const instant = new Date(Number(BigInt(status) >> 22n) + 1288834974657)
    assert.equal(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(instant), date)
  }
}
const groups = groupTweetVariants(TWEETS)
const latest = Object.fromEntries(groups.map(g => [g.id,g.latestPublication]))
const select = filters => filterAndSortTweets(groups, latest, filters)
const angles = select({archiveView:'angles'})
assert.equal(angles.length,3)
assert.ok(angles.every(g => g.writtenAt && !dates[g.id] && g.latestPublication))
assert.equal(select({archiveView:'angles',unpublished:true}).length,0)
assert.ok(select({archiveView:'versions'}).some(g => g.id === 7))
const sunday = TWEETS.filter(t => t.category === 'Question dimanche')
assert.equal(sunday.length, 36)
assert.equal(sunday.filter(t => t.xHistory).length, 4)
assert.equal(dates['sunday:patrimoine-financier'], '2026-11-15')
assert.equal(dates['sunday:epargne-securite'], '2026-11-08')
assert.equal(dates['sunday:investissement-mensuel'], '2026-08-30')
assert.equal(dates['sunday:salaire-confortable'], '2026-05-09')
assert.ok(sunday.filter(t => t.relatedPost && !t.xHistory).every(t => !dates[t.id]))
assert.equal(sunday.filter(t => t.relatedPost).length,3)
assert.equal(sunday.flatMap(t => t.xHistory || []).length,7)
assert.equal(additions.filter(a => a.id.startsWith('x:')).length,7)
assert.ok(TWEETS.filter(t => String(t.id).startsWith('x:')).every(t => reviewPolicy(t).kind === 'personal'))
console.log(groups.length,'groups,',select({archiveView:'versions'}).length,'with variants or repeats,',select({archiveView:'dated'}).length,'with dates')

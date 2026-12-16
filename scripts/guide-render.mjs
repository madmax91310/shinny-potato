// Exerce les mêmes contrats de frais, le même catalogue et la même copie que la Banque.
import { createHash } from 'node:crypto'
import { TWEETS } from '../src/pages/tweet-bank/data.js'
import { ETF_GUIDES } from '../src/pages/tweet-bank/etf-guides.js'
import { copyPayload } from '../src/pages/tweet-bank/versions.js'
const rendered = {}
for (const guide of ETF_GUIDES) {
  const [tweet, duplicate] = TWEETS.filter(t => t.id === guide.id)
  if (!tweet || duplicate || tweet.image || tweet.text !== guide.text || !tweet.text.trim()) continue
  const hash = createHash('sha256').update(tweet.text).digest('hex')
  const today = process.argv[2]
  const candidate = {...tweet, guideCheck:{checkedAt:today, hash}}
  if (copyPayload({tweet:candidate}, true, today) !== tweet.text) continue
  rendered[tweet.id.slice(10)] = {hash, controls:tweet.dataContract?.fields.map(f=>f.checkedAt), text:tweet.text, urls:tweet.sources.map(s=>s.url)}
}
console.log(JSON.stringify(rendered))

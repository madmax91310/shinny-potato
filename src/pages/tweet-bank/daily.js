import { readBankRecord, LAST_PUBLICATION_KEY } from './storage.js'
import { TWEETS } from './data.js'
import { enrichBank } from './history.js'
import { publicationDates } from './x-history.js'
import { contentValidity, reviews, bankToday } from './validity.js'
import { copyPayload, matchesReference } from './versions.js'
import { selectBank } from './lib.js'
import { groupTweetVariants, curateTweet } from '../../lib/tweet-discovery.js'

export async function draft({ params, pick }) {
  const today = bankToday()
  const tweets = enrichBank(TWEETS.map(curateTweet), [], 'initial')
  const dates = publicationDates(tweets, readBankRecord(LAST_PUBLICATION_KEY).value)
  const groups = groupTweetVariants(
    tweets.map((t) => ({
      ...t,
      copyReady: contentValidity(t, undefined, today).ready,
      last_published: dates[t.id] || '',
    })),
  )
  const list = selectBank(
    groups,
    {},
    { category: params.get('category'), state: 'ready', view: 'bank', search: '', sortByAge: true },
    today,
  )
  const choices = []
  for (const group of list) {
    for (const tweet of group.variants) {
      const review = reviews.get(tweet.id)
      if (review && !(await matchesReference(tweet.text, review.hash))) continue
      const text = copyPayload({ tweet, familyDate: group.latestPublication }, true, today)
      if (text) choices.push({ text, image: tweet.image })
    }
  }
  if (!choices.length) throw Error('Aucun guide ETF vérifié hors délai de republication.')
  const { text, image } = pick(choices)
  if (!image) return { text, textOnly: true }
  const response = await fetch(import.meta.env.BASE_URL + image.src)
  if (!response.ok) throw Error('Image du guide introuvable.')
  const blob = await response.blob()
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
  return { text, images: [url] }
}

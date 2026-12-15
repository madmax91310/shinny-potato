import parseTweet from 'twitter-text/dist/parseTweet.js'

// Ne jamais faire passer un tweet court au format long, ni raccourcir son contenu.
export function withOpening(text, opening, previous = '') {
  if (!text || !opening || (previous && !text.startsWith(previous + '\n'))) return text
  const next = previous ? opening + text.slice(previous.length) : opening + '\n\n' + text
  if (next.length > 25000 || (text.length <= 280 && next.length > 280)) return text
  if (text.length <= 560 && parseTweet(text).valid && !parseTweet(next).valid) return text
  return next
}

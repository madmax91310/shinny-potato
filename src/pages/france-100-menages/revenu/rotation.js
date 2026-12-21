import { topics, prepare, referencesDue } from './model.js'
import parseTweet from 'twitter-text/dist/parseTweet.js'
export const storage = 'el-p64-suggestions-v1'
export function read() {
  try {
    const list = JSON.parse(localStorage.getItem(storage) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
export function candidatesFor(history, drafts = {}) {
  const month = new Date().toISOString().slice(0, 7)
  const candidates = []
  for (const [key, [, defaults, angle]] of Object.entries(topics)) {
    try {
      const item = prepare(key, drafts[key] ?? defaults)
      if (!parseTweet(item.tweet).valid || (key === 'home' && referencesDue(item.refs))) continue
      const stamp = JSON.stringify([key, month, angle, item.p])
      candidates.push({ key, stamp, last: history.indexOf(stamp) })
    } catch {
      continue
    }
  }
  return candidates.sort((a, b) => a.last - b.last)
}

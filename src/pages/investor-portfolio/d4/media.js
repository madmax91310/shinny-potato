import { loadPortfolioFont } from '../type.js'
import { portfolioPortrait } from '../media.js'
// Keep decoded images local to this render. Only the font persists across profiles.
export async function preload(d, signal) {
  await loadPortfolioFont()
  signal?.throwIfAborted()
  const cache = Object.create(null)
  const marks = new Map([...d.rows.map((r) => r.art), d.logo].filter(Boolean).map((a) => [a.id, a]))
  const queue = [...marks.values()]
  async function worker() {
    while (queue.length) {
      signal?.throwIfAborted()
      const art = queue.shift()
      let url
      try {
        const response = await fetch(
          import.meta.env.BASE_URL + 'asset-art/investor-d4/' + art.sha256.slice(0, 16) + '.png',
          { signal },
        )
        if (!response.ok) continue
        const blob = await response.blob()
        const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
        if (
          Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('') !== art.sha256
        )
          continue
        url = URL.createObjectURL(blob)
        const image = new Image()
        image.src = url
        await image.decode()
        cache[art.id] = image
      } catch {
        signal?.throwIfAborted()
      } finally {
        if (url) URL.revokeObjectURL(url)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, queue.length) }, worker))
  if (d.photo?.file) {
    const { image } = await portfolioPortrait(d.identity, d.photo, d.photo.sourceDigest)
    if (image) cache['photo-' + d.k] = image
  }
  signal?.throwIfAborted()
  return cache
}

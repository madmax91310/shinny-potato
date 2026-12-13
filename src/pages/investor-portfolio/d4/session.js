import { cachedImageRenderer } from '../image-export.js'
export function session(portfolio, byTitle, legacy) {
  const job = { controller: new AbortController() }
  job.result = cachedImageRenderer(async () => {
    const signal = job.controller.signal
    signal.throwIfAborted()
    if (legacy) return { png: await (await import('../image.js')).renderPortfolioImage(portfolio) }
    const [{ adapt, pagination }, { render }] = await Promise.all([
      import('./adapter.js'),
      import('./render.js'),
    ])
    signal.throwIfAborted()
    const d = adapt(portfolio, byTitle)
    const { png, meta } = await render(d, signal)
    signal.throwIfAborted()
    return { png, meta, d, snapshot: portfolio.snapshot, pages: pagination(d, meta.n) }
  })
  job.image = async () => (await job.result()).png
  return job
}

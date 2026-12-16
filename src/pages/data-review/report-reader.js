// Only pending reads are shared. Pages revalidates the actual representation
// (including generated projections absent from the publication manifest).
const pending = new Map()

async function load(url, signal) {
  const response = await fetch(url, { cache: 'no-cache', signal })
  if (!response.ok) throw Error('HTTP ' + response.status)
  return response.json()
}

export function readReport(url, signal) {
  if (signal.aborted) return Promise.reject(signal.reason)
  let entry = pending.get(url)
  if (!entry) {
    const controller = new AbortController()
    entry = { controller, readers: 0 }
    entry.result = load(url, controller.signal).finally(() => {
      if (pending.get(url) === entry) pending.delete(url)
    })
    pending.set(url, entry)
  }

  entry.readers++
  return new Promise((resolve, reject) => {
    function abort() {
      if (--entry.readers === 0 && pending.get(url) === entry) {
        pending.delete(url)
        entry.controller.abort()
      }
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    entry.result.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

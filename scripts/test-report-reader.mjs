import assert from 'node:assert/strict'
import { readReport } from '../src/pages/data-review/report-reader.js'

const original = globalThis.fetch
try {
  const calls = []
  globalThis.fetch = (url, {cache, signal}) => new Promise((resolve,reject) => {
    assert.equal(cache, 'no-cache')
    calls.push({url, resolve, signal})
    signal.addEventListener('abort', () => reject(signal.reason))
  })
  const a = new AbortController(), b = new AbortController()
  const first = readReport('fixture', a.signal)
  const other = readReport('fixture', b.signal)
  assert.equal(calls.length, 1)
  a.abort()
  await assert.rejects(first, {name:'AbortError'})
  assert(!calls[0].signal.aborted)
  calls[0].resolve(Response.json({version:1}))
  assert.deepEqual(await other, {version:1})
  const alone = readReport('fixture', b.signal)
  b.abort()
  assert(calls[1].signal.aborted)
  const c = new AbortController()
  const retry = readReport('fixture', c.signal)
  await assert.rejects(alone, {name:'AbortError'})
  calls[2].resolve(new Response('',{status:503}))
  await assert.rejects(retry, /503/)
  const fresh = readReport('fixture', c.signal)
  calls[3].resolve(Response.json({version:2}))
  assert.deepEqual(await fresh, {version:2})
  console.log('Shared read, independent abort, last-reader cancellation, failure and retry verified.')
} finally {
  globalThis.fetch = original
}

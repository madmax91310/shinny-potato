import assert from 'node:assert/strict'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import {
  compare,
  readings,
  yearsFor,
  observations,
  topics,
  idsFor,
  selectable,
} from '../src/pages/france-hier/model.js'
import ipc from '../src/data/annual-ipc.json' with { type: 'json' }
const near = (x, y) => assert(Math.abs(x - y) < 1e-8)
const test = readings(100, 150, 100, 125)
near(test.nominal, 50)
near(test.real, 20)
near(test.equivalent, 125)
assert.equal(readings(0, 20, 1, 1).real, null)
near(readings(100, 80).nominal, -20)
assert.throws(() => readings(null, 1))
for (const [year, v] of Object.entries(ipc['011814639'])) near(v, observations.ipc.values[year])
const clock = { mode: 'clock', a: 2005, b: 2025 }
assert.deepEqual(compare(clock).minutes, [23, 20])
assert.throws(() => compare({ ...clock, a: 2020 }), /2020.*cinq mois/)
assert.match(compare(clock).alt, /3 € à 4,05 €/)
assert.match(compare({ ...clock, mode: 'bread' }).text, /4,13 €.*−1,88 %/)
assert.match(compare({ ...clock, mode: 'birth' }).text, /−20,23 %/)
assert.doesNotMatch(compare({ ...clock, mode: 'auto' }).text, /assurance/i)
assert.deepEqual(
  yearsFor(['birth']).filter((y) => [5, 10, 15, 20, 25, 30].includes(2025 - y)),
  [1995, 2000, 2005, 2010, 2015, 2020],
)
for (const item of [
  { a: 2020 },
  { a: 2025 },
  { a: 2026 },
  { b: new Date().getUTCFullYear() },
  { mode: 'summary', selection: ['TOTAL', 'CP01', 'mir'] },
])
  assert.throws(() => compare({ ...clock, ...item }))
const bad = structuredClone(observations)
bad.bread.source.warning = true
assert.throws(() => compare(clock, bad))
assert(compare({ ...clock, mode: 'auto' }, bad))
near(compare({ ...clock, mode: 'mir' }).rows[0].delta, -0.81)
let count = 0,
  max = 0
for (const mode of Object.keys(topics)) {
  const years = yearsFor(idsFor(mode))
  for (const a of years)
    for (const b of years)
      if (b > a) {
        const d = compare({ mode, a, b })
        assert.match(d.text.split('\n')[0], /\d/)
        assert.doesNotMatch(d.text, /NaN|undefined|Infinity/)
        assert(d.text.includes(String(a)) && d.text.includes(String(b)))
        if (d.evidence.includes('ipc') && d.details) {
          const { x, y } = d.rows[0],
            p = observations.ipc.values
          near(readings(x, y, p[a], p[b]).real, (100 * (y * p[a] - x * p[b])) / (x * p[b]))
        }
        const result = parseTweet(d.text)
        assert(result.valid, d.text)
        max = Math.max(max, result.weightedLength)
        count++
      }
}
for (let i = 0; i < 2 ** selectable.length; i++) {
  const selection = selectable.filter((_, k) => i & (1 << k))
  if (selection.length !== 5) continue
  const d = compare({ ...clock, mode: 'summary', selection })
  assert(parseTweet(d.text).valid, d.text)
}
console.log(count, 'comparaisons, poids maximal', max)

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import configs from 'twitter-text/dist/configs.js'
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
const plain = (s) => s.replace(/[\u00a0\u202f]/g, ' ')
const auto = compare({ ...clock, mode: 'auto' })
const basket = compare({ ...clock, mode: 'basket' })
for (const example of [auto, basket]) {
  const file = new URL(`../docs/france-hier/${example.mode}.txt`, import.meta.url)
  assert.equal(example.text, readFileSync(file, 'utf8'))
}
assert.equal(auto.card.answer, '195,35 €')
assert.equal(basket.card.answer, '155,81 €')
assert.match(
  plain(auto.text),
  /En 20 ans, .*quasiment doublé.*95,35 %.*53,99 %.*43,91 %.*500 €.*977 €.*petit bruit suspect/s,
)
assert.match(plain(basket.text), /155,81 €.*chaque semaine.*2 902 €.*55,81 %.*43,91 %.*combien de personnes/s)
assert.equal(basket.card.conclusion, '11,91 € de plus qu’avec l’inflation générale.')
assert.match(plain(basket.alt), /52 paniers.*2 902 €/)
const synthetic = structuredClone(observations)
for (const id of ['CP01', 'CP0722', 'CP0723', 'TOTAL']) {
  synthetic[id].values = { 2005: 100, 2006: 80 }
}
const sample = (mode) =>
  compare({ mode, a: 2005, b: 2006, selection: ['CP01', 'CP0722', 'TOTAL'] }, synthetic)
assert.match(sample('summary').text, /Même évolution/)
assert.equal(sample('summary').card.answer, '0 sur 3')
assert.match(plain(sample('basket').text), /1 040 € de dépenses en moins/)
assert.doesNotMatch(sample('auto').text, /doublé/)
assert.match(sample('auto').card.section, /Baisse.*1 an$/)
synthetic.TOTAL.values[2006] = 100
assert.equal(sample('basket').card.conclusion, '20 € de moins qu’avec l’inflation générale.')
synthetic.saving.values = { 2005: 0, 2006: 1 }
assert.equal(sample('saving').rows[0].change, '+1 point')
synthetic.mir.values = { 2005: 1, 2006: 0 }
assert.equal(sample('mir').rows[0].change, '−1 point')
synthetic.birth.values = { 2005: 0, 2006: 3 }
assert.match(sample('birth').text, /non calculable/)
assert.match(plain(compare(clock).alt), /3 € à 4,05 €/)
assert.match(plain(compare({ ...clock, mode: 'bread' }).text), /4,13 €.*−1,88 %/)
assert.match(plain(compare({ ...clock, mode: 'birth' }).text), /−20,23 %/)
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
const numberForTest = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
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
        // Only the two approved long formats exceed the short-post limit.
        const long = mode === 'auto' || mode === 'basket'
        const result = parseTweet(
          d.text,
          long ? { ...configs.defaults, maxWeightedTweetLength: 600 } : undefined,
        )
        assert(result.valid, d.text)
        assert(d.alt.includes(d.source) && d.alt.includes(String(a)) && d.alt.includes(String(b)))
        assert(!d.alt.includes('😅'))
        assert.match(d.text, /📊 Source .+$/)
        if (long) {
          assert.equal(d.card.answer, numberForTest((100 * d.rows[0].y) / d.rows[0].x) + ' €')
          for (const row of d.rows) assert(plain(d.text).includes(plain(row.change)))
        }
        max = Math.max(max, result.weightedLength)
        count++
      }
}
for (let i = 0; i < 2 ** selectable.length; i++) {
  const selection = selectable.filter((_, k) => i & (1 << k))
  if (selection.length < 3 || selection.length > 5) continue
  const d = compare({ ...clock, mode: 'summary', selection })
  assert(parseTweet(d.text).valid, d.text)
}
console.log(count, 'comparaisons, poids maximal', max)

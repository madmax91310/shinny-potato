import assert from 'node:assert/strict'
import {
  generate,
  rank,
  surface,
  suggestions,
  topics,
} from '../src/pages/france-cartes/lib.js'
import dvf from '../src/pages/france-cartes/dvf.json' with { type: 'json' }
const now = Date.parse(dvf.fetched)
assert.equal(surface(200000, 2500), 80)
assert.equal(surface(200000, null), null)
const tie = rank(
  [10.01, 10.02, null, 10.02, 9].map((raw, i) => ({ code: String(i), raw })),
  -1,
)
assert.deepEqual(
  tie.map((r) => [r.place, r.tie]),
  [
    [1, true],
    [1, true],
    [3, false],
    [4, false],
  ],
)
const expected = [
  ...Array.from({ length: 95 }, (_, i) =>
    String(i + 1).padStart(2, '0'),
  ).filter((c) => c !== '20'),
  '2A',
  '2B',
  '971',
  '972',
  '973',
  '974',
  '976',
].sort()
for (const id of Object.keys(topics)) {
  const ref = generate(id, 200000, now)
  const m = generate(id, 200000, Date.parse(ref.fetched))
  assert.deepEqual(m.rows.map((r) => r.code).sort(), expected)
  assert(
    m.rows.every(
      (r) =>
        r.path &&
        ((r.raw === null && r.value === 'ND') ||
          (Number.isFinite(r.raw) && r.value === Math.round(r.raw))),
    ),
  )
  assert(m.description.length <= 1000)
  assert(
    m.tweet.includes(m.producer) && !/[\[\]]|undefined|NaN/.test(m.tweet),
    id,
  )
  assert.equal(generate(id, 200000, m.expires).tweet, '')
  if (!m.method)
    for (const c of ['57', '67', '68', '976'])
      assert.equal(m.rows.find((r) => r.code === c).raw, null)
}
for (const budget of [10000, 200000, 250000, 800000]) {
  const m = generate('appartement', budget, now)
  assert.equal(new Set(m.cuts).size, 5)
  const sorted = rank(m.rows, -1)
  assert.equal(
    sorted[0].raw,
    budget / dvf.data[sorted[0].code].Appartement.median,
  )
  assert(
    m.tweet.includes(
      sorted[0].value - sorted.at(-1).value + ' m² de différence',
    ),
  )
}
assert(!generate('appartement', 0, now).tweet)
assert.equal(
  suggestions(Object.fromEntries(Object.keys(topics).map((k) => [k, now])), now)
    .length,
  0,
)
assert.equal(suggestions({}, now).length, 2)
const partial = structuredClone(dvf.data)
try {
  for (const code of Object.keys(dvf.data).slice(0, 20)) delete dvf.data[code]
  assert(!generate('appartement', 200000, now).tweet)
} finally {
  dvf.data = partial
}
console.log(
  'France en cartes • calculs, géographie, rotation, fraîcheur et couverture vérifiés',
)

import {
  attribution,
  composeTweet,
} from '../src/pages/france-cartes/credits.js'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  generate,
  rank,
  surface,
  suggestions,
  sources,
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
          (Number.isFinite(r.raw) && r.value === (m.decimal ? r.raw : Math.round(r.raw)))),
    ),
  )
  assert(m.description.length <= 1000)
  assert(
    m.credits.includes(m.producer) &&
      !m.body.includes(m.producer) &&
      !/[[\]]|undefined|NaN/.test(m.tweet),
    id,
  )
  assert.equal(m.tweet, m.body + '\n\n' + m.credits)
  assert.equal(m.tweet.split('📊 ').length, 2)
  assert.equal(m.credits.split('\n').length, 1)
  assert(m.credits.includes(m.published.split('-').reverse().join('/')))
  assert.equal(m.credits.match(/https:\/\/[^ ]+/g).length, 3)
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
    budget /
      sources.evolution.series[sources.evolution.year].data[sorted[0].code]
        .median,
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
const partial = structuredClone(sources.evolution.data)
try {
  for (const code of Object.keys(sources.evolution.data).slice(0, 20))
    delete sources.evolution.data[code]
  assert(!generate('appartement', 200000, now).tweet)
} finally {
  sources.evolution.data = partial
}
console.log(
  'France en cartes • calculs, géographie, rotation, fraîcheur et couverture vérifiés',
)

// La précision en euros reste indépendante de l’arrondi de la carte en k€.
const input = structuredClone(sources)
const level = () => generate('niveau', 200000, now, 'classement', '75', input)
// Seule cette livraison doit reproduire le texte validé mot pour mot.
if (
  input.filosofi.sha256 ===
  '6d7fff2db2be0fe499ae18426c807e82ab458bf21941d627dd64e427816254b0'
) {
  assert.equal(
    level().body,
    readFileSync(
      new URL('./fixtures/france-cartes/niveau-2023.txt', import.meta.url),
      'utf8',
    ),
  )
  assert.match(
    generate('niveau', 200000, now, 'duel').tweet,
    /14 680 € de différence/,
  )
}
if (input.filosofi.year === 2023) {
  assert.equal(level().reference.annual, 25840)
  assert.match(level().tweet, /25 840 € par an, soit 2 153 € par mois/)
}
const records = input.filosofi.data
for (const [i, row] of Object.values(records).entries()) row.MED_SL = 21000 + i
records['75'].MED_SL = 34999
records['92'].MED_SL = 35001
records['74'].MED_SL = 35001
records['974'].MED_SL = 19001
input.filosofi.year += 1
assert.equal(level().reference, undefined)
assert(!level().tweet.includes('25 840 €'))
records['33'].MED_SL = null
const revised = level()
assert.equal(revised.reference, undefined)
assert.equal(revised.rows.find((r) => r.code === '33').value, 'ND')
assert(!revised.tweet.includes('Gironde'))
assert(!revised.tweet.includes('À titre de comparaison'))
assert.match(revised.tweet, /16 000 € de différence par an/)
assert(!revised.tweet.includes('Près de'))
assert.match(
  revised.tweet,
  /🥇 Haute-Savoie — 35 001 € \(ex æquo\)\n🥇 Hauts-de-Seine — 35 001 € \(ex æquo\)\n🥉 Paris — 34 999 €/u,
)
assert.equal(revised.rows.find((r) => r.code === '75').value, 35)
assert.equal(revised.rows.find((r) => r.code === '92').value, 35)
assert(revised.tweet.includes(String(input.filosofi.year)))
records['75'].MED_SL = 35126
assert.match(level().tweet, /16 125 € de différence par an/)

assert(!level().credits.includes('médiane nationale'))
assert(level().credits.includes('Filosofi ' + input.filosofi.year))
const original = generate('niveau', 200000, now)
if (original.reference) {
  assert.equal(original.credits.split('Filosofi').length, 2)
  assert(
    original.credits.includes(
      original.reference.published.split('-').reverse().join('/'),
    ),
  )
  assert.equal(
    attribution('filosofi', sources.filosofi, {
      ...original.reference,
      published: sources.filosofi.published,
    }),
    attribution('filosofi', sources.filosofi),
  )
  assert.equal(
    attribution('filosofi', sources.filosofi, {
      ...original.reference,
      published: null,
    }),
    '',
  )
}
for (const change of [
  { published: null },
  { published: '2026-02-31' },
  { url: dvf.url },
  { year: undefined },
  { sha256: '' },
]) {
  const datasets = { ...sources, filosofi: { ...sources.filosofi, ...change } }
  const card = (id) => generate(id, 200000, now, 'classement', '75', datasets)
  assert.match(card('niveau').error, /Attribution incomplète/)
  assert.equal(card('niveau').tweet, '')
  assert(card('appartement').tweet)
}
assert.equal(composeTweet('Brouillon', ''), '')

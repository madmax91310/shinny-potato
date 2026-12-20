import assert from 'node:assert/strict'
import {
  generate,
  topics,
  suggestions,
  sources,
  angles,
  weekOf,
} from '../src/pages/france-cartes/lib.js'
import { late, validate } from '../src/pages/france-cartes/cache.js'
import { labelColor, palettes } from '../src/pages/france-cartes/image.js'
const start = Math.max(...Object.values(sources).map(s=>Date.parse(s.fetched)))
const day = 86400000
function simulate(datasets) {
  const history = {},
    details = {},
    sequence = []
  for (let i = 0; i < 26; i++) {
    const now = start + i * 7 * day
    const ideas = suggestions(history, now, 0, datasets, details)
    assert.equal(ideas.length, 2)
    assert.deepEqual(ideas, suggestions(history, now, 0, datasets, details))
    assert.notEqual(ideas[0].angle, ideas[1].angle)
    for (const idea of ideas) {
      const { id, angle, department } = idea
      assert(generate(id, 200000, now, angle, department, datasets).tweet)
      history[id] = now + ideas.indexOf(idea)
      details[id] = { ...idea, previous: { choice: details[id] } }
      sequence.push(idea)
    }
  }
  const count = (k) =>
    Object.fromEntries(
      [...new Set(sequence.map((r) => r[k]))].map((id) => [
        id,
        sequence.filter((r) => r[k] === id).length,
      ]),
    )
  const unique = (k) => new Set(sequence.map(k)).size
  console.log(
    JSON.stringify({
      weeks: 26,
      bySubject: count('id'),
      byAngle: count('angle'),
      distinctPairs: unique((r) => r.id + r.angle),
      distinctFocus: new Set(
        sequence.filter((r) => r.angle === 'local').map((r) => r.department),
      ).size,
      consecutiveSubjects: sequence.filter(
        (r, i) => i > 0 && sequence[i - 1].id === r.id,
      ).length,
      consecutiveAngles: sequence.filter(
        (r, i) => i > 0 && sequence[i - 1].angle === r.angle,
      ).length,
    }),
  )
}
simulate(sources)
simulate({ ...sources, dvf: { ...sources.dvf, checked: '2000-01-01' } })
assert.equal(weekOf(Date.UTC(2027, 0, 1)), weekOf(Date.UTC(2026, 11, 31)))
assert.equal(suggestions({ appartement: start }, start).length, 1)
for (const key in sources) {
  const s = sources[key],
    record = { checked: s.fetched, sha256: s.sha256 }
  assert.equal(validate(key, s, record, Date.parse(s.fetched)).year, s.year)
  assert.throws(() => validate(key, s, { ...record, sha256: 'bad' }, start))
  assert.throws(() => validate(key, { ...s, data: {} }, record, start))
  assert(late(key, '2020-01-01', start))
}
for (const id in topics) {
  const output = Object.keys(angles).map(
    (angle) => generate(id, 200000, start, angle).tweet,
  )
  assert.equal(new Set(output).size, 3)
  for (const text of output) assert(text && !/undefined|NaN|\[|\]/.test(text))
}
for (const id of ['appartement', 'maison']) {
  const order = (amount) =>
    generate(id, amount, start)
      .rows.filter((r) => r.raw !== null)
      .sort((a, b) => a.raw - b.raw)
      .map((r) => r.code)
  for (const amount of [150000, 250000, 300000])
    assert.deepEqual(order(amount), order(200000))
  for (const invalid of [-1, 0, 1, 10000.25, Infinity, NaN, 800001])
    assert(!generate(id, invalid, start).tweet)
}
function light(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
}
const ratios = [...Object.values(palettes).flat(), '#c5c8cd']
  .map((bg) => light(bg) / light(labelColor(bg)))
  .map((x) => Math.max(x, 1 / x))
assert(Math.min(...ratios) >= 4.5)
console.log('Contraste minimal', Math.min(...ratios))
// Passage du cache publié au moteur puis repli sur la dernière vérification.
const { refresh } = await import('../src/pages/france-cartes/cache.js')
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
}
const sample = structuredClone(sources.evolution)
sample.sha256 = 'f'.repeat(64)
sample.data['75'].after *= 1.02
sample.series[sample.year].data['75'].median = sample.data['75'].after
const status = { evolution: { checked: sample.fetched, sha256: sample.sha256 } }
globalThis.fetch = async (url) => ({
  ok: true,
  json: async () => (url.endsWith('status.json') ? status : sample),
})
const live = await refresh(start)
assert.equal(
  generate('appartement', 200000, start, 'local', '75', live).rows.find(
    (r) => r.code === '75',
  ).raw,
  200000 / sample.data['75'].after,
)
globalThis.fetch = async () => {
  throw Error('panne simulée')
}
const fallback = await refresh(start + day)
assert.equal(fallback.evolution.sha256, sample.sha256)
assert(fallback.evolution.warning)
assert(
  !generate(
    'appartement',
    200000,
    start + 250 * day,
    'classement',
    '75',
    fallback,
  ).tweet,
)
const openings = new Set()
for (const id of Object.keys(topics)) {
  for (const angle of Object.keys(angles)) {
    const m = generate(id, 200000, start, angle)
    const first = m.tweet.split('\n')[0]
    assert(first.startsWith('🇫🇷 ') ? first.endsWith('?') : /\d/.test(first))
    assert(/\d/.test(m.tweet))
    assert(!/\/101|Classement avant arrondi|DGFiP|Insee|ODbL/.test(m.body))
    assert(
      m.tweet.includes('💡') &&
        m.body.endsWith('? 👇') &&
        m.tweet.endsWith('\n\n' + m.credits),
    )
    assert(
      m.coverage.includes(m.count + ' départements sur 101') &&
        m.subtitle.includes(String(m.year)) &&
        ((id === 'niveau' && angle === 'classement' && m.reference) ||
          m.body.includes(String(m.year))) &&
        m.credits.includes(String(m.year)),
    )
    openings.add(first)
  }
}
assert.equal(openings.size, Object.keys(topics).length * 3)

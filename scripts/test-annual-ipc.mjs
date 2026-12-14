import assert from 'node:assert/strict'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import {
  annualItem,
  annualPool,
  calculate,
  pct,
  series,
  topics,
  validatedYears,
  years,
} from '../src/pages/purchasing-power/annual.js'
import data from '../src/data/annual-ipc.json' with { type: 'json' }

const mock = Object.fromEntries(Object.keys(series).map((id) => [id, { 2010: 100, 2011: 125 }]))
const example = (mode, amount) => calculate({ mode, amount, startYear: 2010, endYear: 2011 }, mock)
assert.equal(example('salaire', 2000).prices, 25)
assert.equal(example('salaire', 2000).rows[1].value, 2500)
assert.equal(example('epargne', 10000).rows[1].value, 8000)
assert.ok(Math.abs(example('epargne', 10000).real + 20) < 1e-10)
assert.equal(example('passe', 3000).rows[0].value, 2400)
mock['011814669'][2011] = 100.001
mock['011814260'][2011] = 100.002
assert.ok(Math.abs(example('courses', 400).annual - 0.048) < 1e-9)
assert.equal(example('prix').rows.at(-2).label, 'Énergie')
assert.equal(pct(-0.00001), '0 %')
mock['011814639'][2011] = 80
assert.equal(example('epargne', 10000).real, 25)
mock['011814639'][2011] = 100
assert.equal(example('epargne', 10000).delta, 0)
assert.ok(years.length >= 5)
assert.equal(validatedYears({ ...data, '011814639': {} }).length, 0)
assert.equal(validatedYears(null).length, 0)
assert.ok(annualItem({ mode: 'epargne', amount: 0 }).error)
assert.ok(annualItem({ startYear: years.at(-1) }).error)
for (const mode in topics) {
  const historical = annualItem({ mode, endYear: years[4] })
  assert.equal(historical.result.b, years[4])
  assert.ok(annualPool.some((i) => i.mode === mode))
  const next = structuredClone(data)
  // Replay the last release from its predecessor with no clock dependency.
  for (const s of Object.values(next)) delete s[years.at(-1)]
  const before = validatedYears(next).at(-1)
  assert.equal(before, years.at(-2))
  assert.equal(annualItem({ mode }, next).result.b, before)
  assert.equal(annualItem({ mode }, {}).result, undefined)
  assert.equal(annualItem({ mode }).result.b, years.at(-1))
  assert.ok(annualItem({ mode }).result.text.includes(years.at(-1)))
}
for (const { result } of annualPool) {
  assert.equal(result.b, years.at(-1))
  assert.doesNotMatch(result.text, /undefined|NaN|aujourd’hui/)
  assert.ok(parseTweet(result.text).valid, result.text)
}
console.log(annualPool.length, 'suggestions annuelles, cinq calculs et longueur X vérifiés')

// Exhaust all preset periods and selections, including the free input limits.
let count = 0,
  maximum = 0
for (const [mode, topic] of Object.entries(topics)) {
  const amounts = topic.free
    ? [...topic.amounts, 0.01, 49999.99, 999999999.99]
    : mode === 'prix'
      ? [undefined]
      : topic.amounts
  for (const startYear of mode === 'passe' ? years.slice(0, 1) : years) {
    for (const endYear of years) {
      if (endYear - startYear < (mode === 'passe' ? 4 : 1)) continue
      for (const amount of amounts) {
        const { result } = annualItem({ mode, startYear, endYear, amount })
        const parsed = parseTweet(result.text)
        assert.ok(parsed.valid, result.text)
        assert.ok(result.text.includes(startYear) && result.text.includes(endYear))
        assert.ok(result.text.endsWith('INSEE · IPC'))
        assert.doesNotMatch(result.text, /undefined|NaN|−0(?: |,00 )%/)
        if (mode !== 'prix') assert.match(result.text, /\b(vos|votre|vous)\b/i)
        maximum = Math.max(maximum, parsed.weightedLength)
        count++
      }
    }
  }
}
console.log(count, 'combinaisons vérifiées, maximum pondéré', maximum)

function scenario(mode, level, amount) {
  const source = Object.fromEntries(Object.keys(series).map((id) => [id, { 2010: 100, 2011: level }]))
  const { result } = annualItem({ mode, amount }, source)
  assert.ok(parseTweet(result.text).valid, result.text)
  return result
}
for (const mode of ['prix', 'salaire', 'courses', 'epargne']) {
  for (const level of [80, 100, 100.000001, 125, 150]) {
    const { text } = scenario(mode, level)
    assert.doesNotMatch(text, /−0 %|\b0 € de (moins|plus)\./)
    if (level === 100) assert.doesNotMatch(text, /de plus|de moins|perdu|gagné|augmenté|baissé/)
  }
}
assert.match(scenario('salaire', 80).text, /de moins/)
assert.match(scenario('courses', 80).text, /de moins/)
assert.match(scenario('epargne', 80).text, /gagné/)
assert.match(scenario('epargne', 125, 0.01).text, /inférieur à un centime/)
assert.match(scenario('epargne', 125).text, /perdu/)
const ties = scenario('prix', 125)
assert.equal(ties.rows.length, 7)
assert.equal(ties.text.match(/\+25 %/g).length, 7)
assert.doesNotMatch(ties.text, /en tête|plus forte/)
assert.ok(annualItem({ mode: 'epargne', amount: 1e9 }).error)

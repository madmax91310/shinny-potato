import assert from 'node:assert/strict'
import {
  select,
  indicators,
  classify,
  calculate,
  parseAmount,
  examples,
} from '../../src/pages/france-100-menages/position/model.js'
import parseTweet from 'twitter-text/dist/parseTweet.js'
let thresholds = 0
for (const [id, item] of Object.entries(indicators)) {
  for (const period of Object.keys(item.periods)) {
    for (const group of select(id, period).options) {
      const series = select(id, period, group)
      const { values, ranks } = series
      assert.equal(values.length, ranks.length)
      values.forEach((v, i) => {
        const below = classify(series, v - 0.01),
          at = classify(series, v),
          above = classify(series, v + 0.01)
        assert.equal(below.high, ranks[i])
        assert.equal(below.low, ranks[i - 1] ?? 0)
        assert(at.equal && at.near && below.near && above.near)
        assert.equal(above.low, ranks[i])
        assert.equal(above.high, ranks[i + 1] ?? 100)
        thresholds++
      })
    }
  }
}
assert.equal(parseAmount('1 234 567,89'), 1234567.89)
for (const v of ['', '1,2,3', '3 50', '0x11', '12.456']) assert(Number.isNaN(parseAmount(v)))
assert.equal(classify(select('net'), -100).low, 0)
assert.equal(classify(select('salary'), 1e11).high, 100)
assert.equal(classify(select('salary', '2024', 'Femmes'), 2500).low, 60)
assert.equal(classify(select('salary', '2025', 'Hommes'), 2500).low, 50)
assert.equal(classify(select('net', undefined, 'Femmes'), 1), null)
const series = { ranks: [10, 50, 90], values: [1, 1, 3], step: 1 }
assert.match(classify(series, 1).text, /D1 \/ D5/)
assert.equal(classify({ ...series, values: [1, 3, 2] }, 3), null)
assert.equal(classify({ ...series, values: [1, null, 2] }, 1), null)
assert.equal(
  calculate(select('living'), { amount: '56154', adults: '2', children: '2' }).amountText,
  '26 740 €',
)
for (const [example, x] of Object.entries(examples)) {
  const r = calculate(select(x.id, undefined, x.group), { ...x, example })
  console.log(example, r.interval.text, parseTweet(r.tweet).weightedLength)
  assert(parseTweet(r.tweet).weightedLength > 280)
  if (example === 'couple') assert.deepEqual([r.interval.low, r.interval.high], [40, 50])
  if (example === 'salaire') assert.deepEqual([r.interval.low, r.interval.high], [60, 70])
}
console.log(thresholds, 'seuils vérifiés')

assert.equal(thresholds, 151)
function free(id, amount, period, group) {
  return calculate(select(id, period, group), { amount: String(amount), adults: '1', children: '0' })
}
const salary = free('salary', 2500)
assert.equal(
  salary.tweet,
  calculate(select('salary'), { ...examples.salaire, example: 'salaire' }).tweet,
)
assert.match(salary.tweet, /Vous gagnez déjà plus que 60 % des salariés du privé en France\./)
assert.match(
  salary.tweet,
  /• 50 % gagnent moins de 2 238 €\n• 60 % gagnent moins de 2 497 €\n• 70 % gagnent moins de 2 850 €/,
)
const couple = calculate(select('net'), { ...examples.couple, example: 'couple' })
assert.match(couple.tweet, /Crédit restant : −150 000 €\n\nSoit un patrimoine net de 120 000 €\./)
assert.doesNotMatch(free('net', 120000).tweet, /maison|propriétaire|épargne|crédit restant/i)
assert.match(free('salary', 2500, '2024', 'Femmes').tweet, /salariées du privé.*2 079 €/)
assert.match(free('salary', 2500, '2024').tweet, /8657156$/)
assert.equal(free('salary', '1,,2'), null)
assert.equal(free('salary', -1), null)
assert.equal(free('living', 30000, '2024', 'Retraités').graphic.count, 50)
const family = calculate(select('living'), { amount: '56154', adults: '2', children: '2' })
assert.match(family.tweet, /56 154 €.*4 personnes.*2 enfants/)
assert.match(family.tweet, /niveau de vie de 26 740 €/)
assert.doesNotMatch(family.alt, /56\s154/)
assert.match(family.graphic.first, /Médiane/)
for (const [id, item] of Object.entries(indicators)) {
  for (const period of Object.keys(item.periods)) {
    for (const group of select(id, period).options) {
      const s = select(id, period, group)
      for (const v of s.values) {
        for (const amount of [v - s.step, v - 0.01, v, v + 0.01, v + s.step]) {
          const r = free(id, amount, period, group)
          assert(r.tweet.endsWith(s.source.url))
          assert.equal(r.tweet.match(/https:/g).length, 1)
          assert.doesNotMatch(r.tweet + ' ' + r.alt, /\b(?:D\d|P95|P99|undefined|NaN|tu|toi)\b/)
          assert(r.tweet.includes(period.toLowerCase()) || r.tweet.includes(period))
          assert(r.alt.includes(r.filter) && r.alt.includes(r.graphic.gold))
          if (r.interval.near) {
            assert.equal(r.graphic.count, 50)
            assert.match(r.graphic.first, id === 'salary' ? /^Salaire médian du privé/ : /^Médiane/)
            assert(r.graphic.first.endsWith(r.median))
            assert.doesNotMatch(r.tweet, /gagnent (plus|moins)|possèdent (plus|moins)/)
          } else {
            const higher = amount > s.values[s.ranks.indexOf(50)]
            assert.match(r.graphic.rest, higher ? /moins|inférieur/ : /plus|supérieur/)
            assert.equal(r.graphic.count, higher ? r.interval.low : 100 - r.interval.high)
          }
        }
      }
    }
  }
}

// Verify the actual drawing order including the partial final column above P99.
const { poster } = await import('../../src/pages/france-100-menages/position/poster.js')
let cells, lines
const gradient = { addColorStop() {} }
const ctx = {
  save() {},
  restore() {},
  scale() {},
  fillRect() {},
  createRadialGradient: () => gradient,
  createLinearGradient: () => gradient,
  measureText: () => ({ width: 0 }),
  fillText(text) {
    lines.push(text)
  },
  translate(x, y) {
    this.x = x
    this.y = y
  },
  fill(path) {
    cells.push([this.x, this.y, this.fillStyle === gradient, !!path.head])
  },
}
globalThis.Path2D = class {
  moveTo() {}
  arc() {
    this.head = true
  }
}
globalThis.document = { createElement: () => ({ getContext: () => ctx, toDataURL: () => '' }) }
for (const [id, amount, expected] of [
  ['salary', '2500', 60],
  ['salary', '2497', 50],
  ['salary', '2497,01', 50],
  ['salary', '7000', 95],
  ['salary', '1000', 90],
  ['net', '120000', 50],
  ['net', '-1', 90],
  ['net', '148100', 50],
  ['living', '25000', 50],
  ['gross', '999999999999,99', 99],
]) {
  cells = []
  lines = []
  const result = free(id, amount)
  poster(result)
  assert.equal(lines[0], result.amountText.replaceAll('\u202f', ' '))
  assert.doesNotMatch(lines.join(' '), /Où te situes|D[1-9]|P99|http/)
  assert.equal(cells.length, 100)
  cells.forEach((cell, i) => {
    const col = Math.floor(i / 5)
    assert.deepEqual(cell, [
      79 + col * 46.6 + (col >= 10 ? 10 : 0),
      490 + (i % 5) * 82,
      i < expected,
      id === 'salary' || id === 'living',
    ])
  })
}

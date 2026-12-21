import assert from 'node:assert/strict'
import history from '../src/pages/graphiques/data.json' with { type: 'json' }
import cards from '../src/pages/graphiques/argent.json' with { type: 'json' }
import { metricLayout } from '../src/pages/graphiques/metric.js'
import { X, Y } from '../src/pages/graphiques/lib.js'

assert.equal(history.length, 100)
assert.equal(cards.length, 30)
for (const field of ['id', 'question', 'heading'])
  assert.equal(
    new Set([...history, ...cards].map((c) => c[field])).size,
    130,
    field,
  )
for (const [i, c] of cards.entries()) {
  assert.equal(c.id, 'AQ' + String(i + 1).padStart(2, '0'))
  assert.equal(c.heading, c.question)
  assert.equal(new Set(c.rows.map((r) => r[4] || r[0])).size, c.rows.length)
  assert.equal(c.question.split('?').length, 2)
  assert.equal(new Set(c.corners).size, 4)
  assert.equal(c.ends.length, 4)
  assert(c.method && c.period && c.credit && c.kind && c.units.length === 2)
  if (c.kind === 'Données observées') assert(c.sources.length)
  else assert([c.credit, c.subtitle].some((t) => t.includes(c.kind)))
  for (const [name, url] of c.sources)
    assert(name && new URL(url).protocol === 'https:')
  const [tx, ty] = c.threshold
  const counts = [0, 0, 0, 0]
  const coords = new Set()
  const xs = [],
    ys = []
  for (const [name, x, y] of c.rows) {
    assert(name && Number.isFinite(x) && Number.isFinite(y))
    counts[2 * Number(x >= tx) + Number(y >= ty)]++
    coords.add([x, y].join(','))
    xs.push(x)
    ys.push(y)
  }
  assert.deepEqual(counts, c.counts, c.id)
  assert(
    counts.every((n) => n >= 2),
    c.id,
  )
  assert.equal(coords.size, c.rows.length)
  const centered = (values) => {
    const mean = values.reduce((a, b) => a + b) / values.length
    return values.map((v) => v - mean)
  }
  const dx = centered(xs),
    dy = centered(ys)
  const dot = (a, b) => a.reduce((s, v, j) => s + v * b[j], 0)
  assert(
    Math.abs(dot(dx, dy)) / Math.sqrt(dot(dx, dx) * dot(dy, dy)) < 0.9,
    c.id,
  )
  if (c.art) assert.equal(c.art.length, c.rows.length)
}
// Equality belongs to the right and top. Changing captions cannot move points.
const fixture = {
  threshold: [50, 50],
  units: ['%', '%'],
  rows: [
    ['A', 50, 50],
    ['B', 75, 25],
    ['C', 100, 0],
    ['D', 25, 75],
  ],
}
for (const width of [50, 120]) {
  const [a, b, c, d] = metricLayout(fixture, () => width)
  assert(a.cx > X && a.cy < Y)
  assert.equal(a.x, X)
  assert.equal(a.y, Y)
  assert.equal(b.x - X, (c.x - X) / 2)
  assert.equal(b.y - Y, (c.y - Y) / 2)
  assert.equal(d.x - X, X - b.x)
  assert.equal(d.y - Y, Y - b.y)
}
for (const [, , cost, , label] of cards[9].rows) {
  const [deposit, years] = label.match(/\d+/g).map(Number)
  const capital = 300000 - deposit * 1000,
    n = years * 12,
    r = 0.035 / 12
  const payment = (capital * r) / (1 - (1 + r) ** -n) + (capital * 0.003) / 12
  assert(Math.abs(cost - (payment * n - capital + 1000)) < 0.005)
}
for (const [, income, share] of cards[11].rows) {
  assert(income * 40 >= share * 16 && (100 - income) * 40 >= (100 - share) * 16)
}
for (const index of [16, 21]) assert.deepEqual(cards[index].threshold, [0, 0])
console.log(
  cards.length,
  'fiches,',
  cards.reduce((sum, c) => sum + c.rows.length, 0),
  'points, quatre quadrants par fiche',
)

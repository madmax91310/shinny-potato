import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import cards from '../src/pages/graphiques/data.json' with { type: 'json' }
import monthly from '../src/data/automated-etf-monthly.json' with { type: 'json' }
import { rank, layout, labelSize } from '../src/pages/graphiques/lib.js'

assert.equal(cards.length, 100)
assert.deepEqual(
  Object.fromEntries(
    Object.entries(Object.groupBy(cards, (c) => c.category)).map(([k, v]) => [
      k,
      v.length,
    ]),
  ),
  {
    Pays: 40,
    Placements: 15,
    France: 10,
    Argent: 10,
    Consommation: 10,
    Métiers: 5,
    Banques: 5,
    Humour: 5,
  },
)
for (const card of cards.slice(75, 85)) {
  assert(card.rows.some((r) => r[3] === 'fr'))
  assert(
    card.sources.length === 2 &&
      card.sources.every(([, url]) => url.includes('eurostat')),
  )
}
for (const card of cards.slice(90, 95)) {
  assert(card.kind.includes('Simulation'))
  assert(card.rows.every(([, x, y]) => x >= 0 && y >= 0))
  assert(card.sources.length >= 3)
}
assert.equal(new Set(cards.map((c) => c.question)).size, 100)
assert.equal(new Set(cards.map((c) => c.heading)).size, 100)
assert.equal(rank([[1], [2], [2], [4]], 0, 2), 0.5)
assert.equal(cards[40].rows.length, 50)
const parts = new Set()
for (const [label, vol, gain] of cards[40].rows) {
  const isin = label.split(' • ')[1]
  parts.add(isin)
  const record = Object.values(monthly).find(
    (r) =>
      r.isin === isin &&
      r.currency === 'EUR' &&
      label.includes(' • ' + (r.symbol ?? 'VL') + ' EUR'),
  )
  const prices = new Map(record.points)
  const levels = Array.from({ length: 61 }, (_, i) =>
    prices.get(new Date(Date.UTC(2020, 11 + i)).toISOString().slice(0, 7)),
  )
  assert(
    levels.every((p) => p > 0),
    isin,
  )
  const returns = levels.slice(1).map((p, i) => p / levels[i] - 1)
  const mean = returns.reduce((a, b) => a + b) / 60
  const variance = returns.reduce((a, b) => a + (b - mean) ** 2, 0) / 59
  assert(Math.abs(vol - 100 * Math.sqrt(12 * variance)) < 0.00001, isin)
  assert(
    Math.abs(gain - 100 * ((levels[60] / levels[0]) ** 0.2 - 1)) < 0.00001,
    isin,
  )
}
assert.equal(parts.size, 50)

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
})
try {
  const page = await browser.newPage()
  const font = await readFile(
    'public/asset-art/investment-b/manrope-latin-800-normal.woff2',
    'base64',
  )
  const widths = await page.evaluate(
    async ({ cards, font, sizes }) => {
      document.fonts.add(
        await new FontFace(
          'Quadrants',
          'url(data:font/woff2;base64,' + font + ')',
        ).load(),
      )
      const ctx = document.createElement('canvas').getContext('2d')
      return cards.map(({ rows }, index) => {
        const size = sizes[index]
        ctx.font = '44px Quadrants'
        const card = cards[index]
        if (
          !card.heading ||
          [card.x, card.y].some(
            ([name]) => ctx.measureText(name + ' +').width > 1200,
          )
        )
          throw new Error(card.id)
        ctx.font = size + 'px Quadrants'
        const widths = {}
        for (const row of rows) {
          const words = (row[4] || row[0]).split(/ +/)
          for (let i = 0; i < words.length; i++)
            for (let j = i + 1; j <= words.length; j++) {
              const phrase = words.slice(i, j).join(' ')
              widths[phrase] = ctx.measureText(phrase).width
            }
        }
        return { size, widths }
      })
    },
    { cards, font, sizes: cards.map((c) => labelSize(c.rows.length)) },
  )
  let count = 0
  for (const [
    index,
    { id, category, question, rows, sources },
  ] of cards.entries()) {
    assert.equal(id, String(index + 1).padStart(3, '0'))
    assert.match(question, /^[^?]+ \?$/)
    assert.equal(new Set(rows.map((r) => r[4] || r[0])).size, rows.length)
    assert(rows.every((r) => Number.isFinite(r[1]) && Number.isFinite(r[2])))
    if (category === 'Métiers') assert.equal(rows.length, 87)
    if (category === 'Pays') {
      assert(rows.some((r) => r[3] === 'fr'))
      for (const r of rows)
        assert(
          (
            await readFile(
              'src/pages/graphiques/flags/' + r[3] + '.svg',
              'utf8',
            )
          ).includes('<svg'),
        )
    }
    for (const [, url] of sources) assert.equal(new URL(url).protocol, 'https:')
    const { size, widths: metrics } = widths[index]
    const boxes = layout(rows, (s) => metrics[s], size)
    for (const [i, b] of boxes.entries()) {
      assert(
        b.cx - b.w / 2 >= 62 &&
          b.cx + b.w / 2 <= 1338 &&
          b.cy - b.h / 2 >= 76 &&
          b.cy + b.h / 2 <= 1274,
        id,
      )
      assert(
        (b.cx - 700) * (b.x - 700) >= 0 && (b.cy - 675) * (b.y - 675) >= 0,
        id + ' ' + b.row[0],
      )
      for (const other of boxes.slice(0, i)) {
        assert(
          2 * Math.abs(other.cx - b.cx) >= other.w + b.w ||
            2 * Math.abs(other.cy - b.cy) >= other.h + b.h,
          id,
        )
        if (other.row[1] === b.row[1]) assert.equal(other.x, b.x)
        if (other.row[2] === b.row[2]) assert.equal(other.y, b.y)
      }
      count++
    }
  }
  console.log(
    cards.length,
    'fiches,',
    count,
    'étiquettes, 50 séries de 61 niveaux',
  )
} finally {
  await browser.close()
}

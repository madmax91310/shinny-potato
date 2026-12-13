import { chromium, firefox, webkit } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { choose } from './card-selection.mjs'
import { catalog, edition, loan, needsReview, format } from '../src/pages/france-100-menages/edition.js'
import { HOUSEHOLD_STATISTICS } from '../src/data/household-statistics.js'

const get = (code) => catalog.find((x) => x.code === code)
const ids = new Set(catalog.map((x) => x.code))
assert.equal(ids.size, catalog.length)
assert.equal(new Set(catalog.map((x) => x.id)).size, catalog.length)
assert(!ids.has('E27'))
assert.equal(
  new Set(
    catalog.map((x) =>
      edition(x)
        .text.split('\n')[0]
        .replace(/[\d\s]+/g, ' ')
        .toLowerCase(),
    ),
  ).size,
  catalog.length,
)
for (const card of catalog) {
  assert(!needsReview(card))
  assert(card.source === 'M' || edition(card).reference.url.startsWith('https://'))
  assert(!/\{\w+\}|\[.*\]|undefined|\bNaN\b|à compléter/i.test(edition(card).text), card.code)
  assert(card.values.flat().every((v) => typeof v === 'string' || Number.isFinite(v)))
  if (card.years) {
    for (const y of card.years.slice(0, -1)) {
      const sample = edition(card, y)
      assert(sample.text.includes(String(y)) && sample.text.includes(String(card.years.at(-1))))
      assert(sample.years[0] === y)
    }
    assert.throws(() => edition(card, 1900))
    assert.throws(() => edition({ ...card, values: [[null]] }))
  }
}
assert.throws(() => edition({ ...get('P04'), values: [get('P04').years.map(() => 0)] }))
assert.throws(
  () => edition({ ...get('N08'), values: get('N08').values.map((row) => [...row].reverse()) }),
  /Tendance/,
)
assert.throws(() => edition({ ...get('N01'), values: [] }), /manquant/)
assert.match(edition(get('P04'), 2020).text, /−1,8|-1,8/)
assert.match(edition(get('P04'), 2023).text, /\+2,1/)
for (const change of [
  { population: 'comptes' },
  { value: 0 },
  { value: 5000 },
  { table: 'Autre' },
  { referencePeriod: '2026' },
  { provisional: true },
]) {
  const revised = HOUSEHOLD_STATISTICS.map((o) =>
    o.id === 'salary-median' ? { ...o, automatedEvidence: { ...o.automatedEvidence, ...change } } : o,
  )
  assert(needsReview(get('N01'), revised))
  assert(!needsReview(get('N12'), revised))
}
assert(needsReview(get('N01'), []))
assert(needsReview(get('P04'), HOUSEHOLD_STATISTICS, { S: 'révision' }))
assert.deepEqual(get('N01').values, [1519, 1702, 1861, 2034, 2238, 2497, 2850, 3386, 4441])
assert.equal(loan(12000, 0, 1).payment, 1000)
for (const [rate, years] of [
  [3.5, 20],
  [3.5, 25],
  [4, 25],
]) {
  const { payment, interest } = loan(300000, rate, years)
  let balance = 300000
  for (let i = 0; i < years * 12; i++) balance = balance * (1 + rate / 1200) - payment
  assert(Math.abs(balance) < 1e-6)
  const row = rate === 4 ? get('N21').values[1] : get('N06').values[years === 20 ? 0 : 1]
  assert.deepEqual(row.slice(1), [Math.round(payment), Math.round(interest)])
}
assert.deepEqual(edition(get('P64')).values[2], [5186, 4506])
assert.equal(600 * 39 + 2000 * Math.floor(39 / 12), 29400)
assert.equal(600 * 40 + 2000 * Math.floor(40 / 12), 30000)
console.log(catalog.length + ' fiches • contrôles de catalogue, révisions et calculs OK')
if (!process.env.FRANCE_BASE) process.exit(0)
const url = process.env.FRANCE_BASE + '/france-100-menages'
const engine = process.env.BROWSER || 'chromium'
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    })
    const arc = CanvasRenderingContext2D.prototype.arc
    CanvasRenderingContext2D.prototype.arc = function (x, y, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) window.points?.push([x, y])
      return arc.call(this, x, y, ...args)
    }
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) {
        if (text === 'LA FRANCE EN CHIFFRES') {
          window.art = []
          window.points = []
        }
        window.art?.push(String(text))
      }
      return draw.call(this, text, ...args)
    }
  })
  await page.goto(url)
  const subject = page.getByLabel('Sujet', { exact: true })
  const copy = page.getByRole('button', { name: 'Copier le tweet', exact: true })
  const editor = page.getByLabel('Texte modifiable')
  const year = page.getByLabel(/Année de départ/)
  const dir = process.env.FRANCE_OUT
  if (dir) await mkdir(dir, { recursive: true })
  const samples = process.env.FRANCE_FAST
    ? ['N01', 'N05', 'P64', 'P04', 'N08', 'P07', 'E04', 'X01'].map(get)
    : catalog
  for (const item of samples) {
    const data = edition(item)
    await choose(subject, item.id)
    const png = page.locator('.hh-scope a[download^="france-en-chiffres-' + item.code + '-"]')
    await png.waitFor()
    assert.equal(await editor.inputValue(), data.text)
    assert.equal(await year.count(), item.years ? 1 : 0)
    await copy.click()
    assert.equal(await page.evaluate(() => window.copied), data.text)
    const art = await page.evaluate(() => window.art.join(' '))
    if (data.years) {
      const points = await page.evaluate(() => window.points)
      const low = Math.floor(Math.min(...data.values.flat())),
        high = Math.ceil(Math.max(...data.values.flat()))
      assert.equal(points.length, data.values.flat().length)
      points.forEach(([x, y], j) => {
        const i = j % data.years.length
        assert(
          Math.abs(data.years[0] + ((x - 198) / 767) * (data.years.at(-1) - data.years[0]) - data.years[i]) <
            0.001,
        )
        assert(Math.abs(low + ((1024 - y) * (high - low)) / 365 - data.values.flat()[j]) < 0.001)
      })
      if (item.code === 'N08') assert(art.includes('42 %') && !art.includes('€'))
    }
    const labelled = data.years ? data.values.flatMap((row) => [row[0], row.at(-1)]) : data.values.flat()
    for (const expected of [
      data.period,
      data.caption,
      'Épargnant Libre',
      ...labelled.map((n) => (typeof n === 'number' ? format(n) : n)),
    ]) {
      assert(art.toLowerCase().includes(expected.toLowerCase()), item.code + ' ' + expected + ' ' + art)
    }
    const [file] = await Promise.all([page.waitForEvent('download'), png.click()])
    const bytes = await readFile(await file.path())
    assert.equal(bytes.readUInt32BE(16), 1080)
    assert.equal(bytes.readUInt32BE(20), 1350)
    assert.equal(
      bytes.toString('base64'),
      (await page.locator('.hh-scope .publication-image-stage img').getAttribute('src')).split(',')[1],
    )
    if (dir) {
      await file.saveAs(dir + '/' + item.code + '.png')
      await writeFile(dir + '/' + item.code + '.json', JSON.stringify({ ...data, art }))
    }
  }
  console.log(engine, samples.length + ' copies, légendes et PNG téléchargés')
  await page.goto(url + '?sujet=bills-on-time&design=illustrated')
  await page.getByText(/E27 suspendu/).waitFor()
  assert(await copy.isDisabled())
  assert.equal(await page.locator('.hh-scope a[download],.hh-scope img').count(), 0)
  for (const code of ['P04', 'P07', 'N08']) {
    await choose(subject, code)
    const item = get(code)
    for (const start of [item.years.at(-2), item.years[0], item.years[2]]) {
      await year.selectOption(String(start))
    }
    const final = edition(item, item.years[2])
    await page.locator('.hh-scope a[download$="-' + final.period.replace('–', '-') + '.png"]').waitFor()
    assert.equal(await editor.inputValue(), final.text)
    assert((await page.evaluate(() => window.art)).includes(final.period))
  }
  await editor.fill('Mon brouillon')
  await year.selectOption('2015')
  await page.reload()
  await editor.waitFor()
  assert.equal(await editor.inputValue(), 'Mon brouillon')
  assert(await copy.isDisabled())
  assert.equal(await page.locator('.hh-scope a[download]').count(), 0)
  await page.getByText('J’ai vérifié mon texte').click()
  const [save] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Exporter le JSON').click(),
  ])
  await page.getByText('Réinitialiser le texte').click()
  assert.equal(await editor.inputValue(), edition(get('N08'), 2015).text)
  await page.locator('.hh-scope input[type=file]').setInputFiles(await save.path())
  await page.getByText('J’ai vérifié mon texte').waitFor()
  assert.equal(await editor.inputValue(), 'Mon brouillon')
  await page.goto(url + '?sujet=pea&design=illustrated')
  await page.locator('[download$="pea-illustrated.png"]').waitFor()
  await page.getByText('☆ Favori').click()
  await page.getByText('Marquer comme publié').click()
  await page.reload()
  await page.getByText('★ Favori').waitFor()
  await page.getByText(/^Publié le /).waitFor()
  await page.goto(url + '?sujet=N05')
  await page.locator('[download*="N05"]').waitFor()
  for (const width of [320, 360, 390, 430, 540, 1080]) {
    await page.setViewportSize({ width, height: 844 })
    for (const view of ['Réglages', 'Aperçu']) {
      const button = page.getByRole('button', { name: view, exact: true })
      if (await button.isVisible()) await button.click()
      if (view === 'Aperçu') await page.getByRole('tab', { name: 'Image', exact: true }).click()
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        engine + ' overflow ' + width + ' ' + view,
      )
    }
  }
  assert.deepEqual(errors, [])
  console.log(engine, 'E27, périodes, brouillon, restauration, ancien lien et six largeurs OK')
} finally {
  await browser.close()
}

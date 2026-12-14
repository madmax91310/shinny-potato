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
import { comparisons, metrics } from '../src/pages/france-100-menages/comparisons.js'
import { scenarios } from '../src/pages/france-100-menages/scenarios.js'
import { filename } from '../src/pages/france-100-menages/edition.js'
const scenario = (k, o = {}) => edition(get(k), undefined, undefined, o)
let pairs = 0
for (const item of catalog) {
  const modeList = metrics[item.code] ?? [undefined]
  for (const mode of modeList) {
    const opts = comparisons[item.code] ? { history: true } : { mode }
    const full = scenario(item.code, opts)
    if (!full.years) continue
    for (const [i, start] of full.years.entries()) {
      for (const end of full.years.slice(i + 1)) {
        const result = edition(item, start, end, opts)
        assert.equal(result.period, start + '–' + end)
        assert(
          result.text.includes(String(start)) &&
            result.text.includes(String(end)) &&
            !/NaN|undefined/.test(result.text),
        )
        assert.deepEqual(
          result.values,
          full.values.map((row) => row.slice(i, full.years.indexOf(end) + 1)),
        )
        pairs++
      }
    }
  }
}
console.log(pairs, 'périodes et indicateurs')
assert.deepEqual(scenario('N05').values, [23100, 65700, 130800, 205900, 229300, 245600])
assert.equal(scenario('N05', { mode: 'Médiane brute' }).values[1], 146200)
assert.match(
  edition({ ...get('N08'), values: get('N08').values.map((row) => row.toReversed()) }).text,
  /−13,1 points/,
)
assert.equal(Object.keys(scenarios).length, 11)
for (const j of [1, 2, 3]) {
  const c = (12000035 * j) / 100
  const near = (a, b) => assert(Math.abs(a - b) < 0.0051, a + ' ≠ ' + b)
  for (const code of ['N06', 'N21', 'P64']) {
    const data = scenario(code, {
      principal: c,
      nominal: '2,75',
      cover: 0.31,
      base: 'balance',
      fees: 40,
      otherRate: j,
      pricing: 'different',
    })
    const { years, otherYears = years } = data.parameters
    for (const [idx, y] of [years, otherYears].entries()) {
      const i = (idx ? j : 2.75) / 1200
      const m = c / Array.from({ length: 12 * y }, (_, n) => (1 + i) ** (-1 - n)).reduce((a, b) => a + b)
      let balance = c,
        cost = 40
      for (let n = 0; n < 12 * y; n++) {
        cost += balance * (i + 0.31 / 1200)
        balance += balance * i - m
      }
      near(balance, 0)
      if (code === 'P64') assert.equal(data.values[2][idx], Math.ceil((m + (c * 0.31) / 1200) / 0.35))
      else {
        near(data.values[idx][1], m + (c * 0.31) / 1200)
        near(data.values[idx][2], cost)
      }
    }
    assert.notEqual(filename(data), filename(scenario(code)))
  }
  const total = 300 * j
  const save = scenario('N22', { first: total, second: 0, frequency: 4, date: 3 })
  let balance = 10000,
    t = 0
  while (balance < 40000) {
    t++
    balance += total + (t % 4 === 3 ? 2000 : 0)
  }
  assert.equal(t, save.values.at(-1))
  const pension = scenario('N28', { growth: j, cash: c })
  let b = c
  for (let m = 0; m < 240; m++) b = b * (1 + j / 100) ** (1 / 12) - pension.values[1]
  assert(Math.abs(b) < 2)
  near(scenario('P31', { fees: j, change: j }).values[1], 40000 + 1999 * j)
  near(scenario('P65', { nominal: 0, advance: 1000 * j }).values[1], (150000 - 1000 * j) / 180)
  near(scenario('P66', { years: j, change: j }).values[1], 19000 + 1500 * j)
  near(scenario('P77', { months: j }).values[2], 1200 * j)
  near(scenario('P78', { cash: c }).values[0], c - 22500)
  near(scenario('P90', { cash: c }).values[0], c / 1200)
}
assert.match(scenario('N21', { otherRate: 2 }).text, /de moins/)
assert.match(scenario('N06', { otherYears: 20 }).text, /autant/)
assert.equal(scenario('N06', { nominal: 0 }).values[0][2], 0)
assert.match(scenario('N28', { growth: 12 }).text, /ne s’épuise pas/)
for (const invalid of [
  { cash: 40000 },
  { first: 0, second: 0, bonus: 0 },
  { first: 0.01, second: 0, bonus: 0 },
  { bonus: '' },
  { first: '12,345' },
])
  assert.throws(() => scenario('N22', invalid))
assert.equal(scenario('N22', { cash: 39999.99, first: '0,01', second: 0 }).values[1], 1)
assert(needsReview(get('E01'), HOUSEHOLD_STATISTICS, { E01: 'corrigé' }))
assert(!needsReview(get('E02'), HOUSEHOLD_STATISTICS, { E01: 'corrigé' }))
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
import { salaryText } from '../src/pages/france-100-menages/salary.js'
assert.equal(catalog.length, 146)
const salary = scenario('N01')
assert.match(salary.text, /95 % gagnent moins de 5 730 €\n99 % gagnent moins de 10 552 €/)
assert.match(salary.text, /plus de 70 %/)
assert(needsReview(get('N01'), HOUSEHOLD_STATISTICS, { N10: 'révision' }))
for (const [index, threshold] of [
  [6, 3000],
  [6, 3100],
  [7, 2999],
  [8, 4500],
  [8, 4700],
]) {
  const values = salary.values.with(index, threshold)
  const updated = edition({ ...get('N01'), values })
  assert.doesNotMatch(updated.text, /gagner 3 000 €|Et avec 4 500 €/)
  assert(updated.text.includes('Le seuil se situe à ' + format(values[8]) + ' €'))
}
for (const values of [[5730], [null, 10552], [5730, NaN], [4441, 10552], [5730, 5730]])
  assert.throws(() => salaryText(salary, { ...get('N10'), values }, format))
assert.throws(() => edition({ ...get('N01'), period: '2026' }))
for (const x of catalog) {
  for (const mode of metrics[x.code] ?? [undefined]) {
    const data = scenario(x.code, { mode })
    assert.doesNotMatch(data.text, /insee|amf|drees|banque de france|source|https?:/i)
  }
}
assert.equal(
  salary.text,
  (await readFile(new URL('./france-n01-2025.txt', import.meta.url), 'utf8')).replace(/\r?\n$/, ''),
)
import { containsSource } from '../src/pages/france-100-menages/publication.js'
for (const token of [
  'Source : étude',
  'Références : étude',
  'Données : étude',
  'Prélèvement à la source selon l’Insee',
  'www.exemple.fr',
  'Selon l’Insee',
  'https://exemple.net',
  'Banque de France',
  'AMF',
  'Eurostat',
  'Drees',
])
  assert(containsSource(token))
assert(!containsSource('Revenus après prélèvement à la source'))
assert(!containsSource('Les prélèvements à la source et les données du ménage'))
for (const threshold of [4499, 4500, 4501]) {
  const text = salaryText(
    { ...salary, period: '2026' },
    { ...get('N10'), period: '2026', values: [threshold, 10552] },
    format,
  )
  assert.equal(text.includes('Et avec 4 500 €'), threshold > 4500)
}
const withValues = (code, values) => edition({ ...get(code), values }).text
for (const [real, expected] of [
  [2, 'gain de pouvoir'],
  [-1, 'perte de pouvoir'],
  [0, 'stable à la précision publiée'],
  [-0.01, 'stable à la précision publiée'],
]) {
  const text = withValues('P69', [4, real])
  assert(text.includes(expected) && text.includes('+4,0 %'))
  if (Math.abs(real) < 0.05) assert(text.includes(' 0,0 % après inflation'))
}
for (const nominal of [-2, -0.01, 0, 0.01, 2])
  for (const real of [-1, -0.01, 0, 0.01, 1]) {
    const hook = withValues('P69', [nominal, real]).split('\n')[0]
    assert(hook.includes(nominal < -0.05 ? 'baisse' : nominal > 0.05 ? 'augmente' : 'reste stable'))
    assert(
      hook.includes(real < -0.05 ? 'moins' : real > 0.05 ? 'davantage' : 'stable à la précision publiée'),
    )
  }
const pension = comparisons.P69
assert.deepEqual(
  pension.values.map((row) => row.at(-1)),
  get('P69').values,
)
assert.equal(String(pension.years.at(-1)), get('P69').period)
for (const year of pension.years.slice(0, -1)) {
  const text = edition(get('P69'), year, 2023, { history: true }).text
  assert(text.includes('2023 • +2,4 % en euros courants, −1,2 % après inflation (perte de pouvoir'))
}
for (const a of [-1, 0, 1])
  for (const b of [-1, 0, 1]) {
    const text = withValues('P43', [a, b])
    const lines = text.split('\n').filter((line) => /^(Unités de compte|Supports en euros) •/.test(line))
    assert.equal(lines.length, 2)
    assert(lines[0].startsWith('Unités de compte'))
    assert(lines[1].startsWith('Supports en euros'))
    for (const [i, n] of [a, b].entries())
      assert(lines[i].includes(n > 0 ? 'entrées nettes' : n < 0 ? 'sorties nettes' : 'flux net nul'))
    assert.equal(text.includes('à égalité'), a === b)
  }
for (const code of ['P69', 'P43', 'N10', 'P40']) {
  for (const bad of [[], [1], [1, null], [1, undefined], [NaN, 1], [1, '2']])
    assert.throws(() => withValues(code, bad))
  assert.throws(() => edition({ ...get(code), period: 'incompatible' }))
}
assert.match(scenario('P18').text, /50 % et 60 %/)
assert.match(scenario('P18', { mode: 'Brut' }).text, /patrimoine brut à deux est de 250 000 €/)
assert.match(withValues('P18', get('P18').values.with(4, 150000)), /au seuil de 50 %/)
assert.match(withValues('P18', get('P18').values.with(4, 180000)), /40 % et 50 %/)
assert.throws(() => withValues('P18', get('P18').values.toReversed()))
assert.match(withValues('N04', [10, 12, 23, 45, 56, 95]), /👇\n\nÉpargne salariale • 95 %/)
assert.match(withValues('P02', [1, 3, 2, 3, 1]), /1 600 à 1 700 € et 1 800 à 1 900 €/)
assert(!needsReview(get('P43'), HOUSEHOLD_STATISTICS, { P69: 'à revoir' }))
assert.equal(new Set(catalog.map((x) => edition(x).text.split('\n').at(-1))).size, catalog.length)
assert.equal(loan(12000, 0, 1).payment, 1000)
const defaultLoan = scenario('N06')
assert.match(defaultLoan.text, /238 €.*près de 33 000 € d’intérêts supplémentaires/)
assert.match(defaultLoan.method, /32 990,22 € de plus/)
assert.match(scenario('N06', { principal: 250000, nominal: '4,25' }).method, /34 762,89 € de plus/)
assert.match(scenario('N06', { years: 25, otherYears: 20 }).text, /238 € de plus.*32 990 € de moins/)
assert.match(scenario('N06', { principal: 100 }).text, /0,08 €/)
assert.match(scenario('N06', { pricing: 'different', otherRate: 2 }).text, /de moins par mois.*de moins/)
const insured = scenario('N06', { pricing: 'different', otherRate: 3.6, cover: 0.3, fees: 120 })
assert.match(insured.text, /300 000 €/)
assert.doesNotMatch(insured.text, /d’intérêts supplémentaires/)
assert.match(insured.method, /assurance 18 000 €, frais 120 €/)
assert.match(scenario('P31', { deposit: 19999.99 }).text, /Il manque 0,01 €/)
assert.throws(() => scenario('P31', { price: 1, deposit: 0, change: -0.01 }), /centime/)
assert.match(scenario('P65', { advance: 0.01 }).text, /sans gagner de mois/)
for (const mode of metrics.N05) {
  const d = scenario('N05', { mode })
  assert(d.text.split('\n')[0].includes(format(d.values[1])))
  assert(d.heading.includes(mode.includes('brute') ? 'brut' : 'net'))
  assert(d.heading.includes(mode.includes('Moyenne') ? 'moyen' : 'médian'))
}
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
  const realClipboard = engine === 'chromium'
  if (realClipboard) await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const readClipboard = () =>
    page.evaluate((real) => (real ? navigator.clipboard.readText() : window.copied), realClipboard)
  if (!realClipboard)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copied = text
          },
        },
      })
    })
  await page.addInitScript(() => {
    const arc = CanvasRenderingContext2D.prototype.arc
    CanvasRenderingContext2D.prototype.arc = function (x, y, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) window.points?.push([x, y])
      return arc.call(this, x, y, ...args)
    }
    const fill = CanvasRenderingContext2D.prototype.fillRect
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.width === 1080 &&
        this.canvas.height === 1350 &&
        x === 64 &&
        w === 952 &&
        h >= 10 &&
        h <= 30
      )
        window.bars?.push([y, y + h])
      return fill.call(this, x, y, w, h)
    }
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) {
        if (args[1] === 74 && args[0] === 1016) {
          window.bars = []
          window.ink = []
          window.art = []
          window.points = []
        }
        const bounds = this.measureText(text)
        window.ink?.push([
          args[1] - bounds.actualBoundingBoxAscent,
          args[1] + bounds.actualBoundingBoxDescent,
          String(text),
        ])
        window.art?.push(String(text))
      }
      return draw.call(this, text, ...args)
    }
  })
  await page.goto(url)
  const subject = page.getByLabel('Sujet', { exact: true })
  const copy = page.getByRole('button', { name: 'Copier le tweet', exact: true })
  const editor = page.getByLabel('Texte modifiable')
  const year = page.getByRole('group', { name: 'Année de départ', exact: true })
  const dir = process.env.FRANCE_OUT
  if (dir) await mkdir(dir, { recursive: true })
  const samples = process.env.FRANCE_FAST
    ? ['N01', 'N05', 'P29', 'P64', 'P04', 'N08', 'P07', 'E04', 'X01'].map(get)
    : catalog
  for (const item of samples) {
    const data = edition(item)
    await choose(subject, item.id)
    const png = page.locator('.hh-scope a[download^="france-en-chiffres-' + item.code + '-"]')
    await png.waitFor()
    assert.equal(await editor.inputValue(), data.text)
    assert.equal(await year.count(), item.years ? 1 : 0)
    await copy.click()
    assert.equal(await readClipboard(), data.text)
    const [json] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Exporter le JSON').click(),
    ])
    const payload = JSON.parse(await readFile(await json.path(), 'utf8'))
    assert.equal(payload.tweet, data.text)
    assert.equal(payload.edition.text, data.text)
    assert.deepEqual(payload.edition.values, data.values)
    assert.deepEqual(payload.edition.reference, data.reference)
    const art = await page.evaluate(() => window.art.join(' '))
    assert.equal(/la\s+france\s+en\s+chiffres/i.test(art), false)
    const collisions = await page.evaluate(() =>
      window.ink.filter(([t, b]) => window.bars.some(([a, z]) => b > a && t < z)),
    )
    assert.deepEqual(collisions, [], item.code + ' • barre et texte')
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
    assert.equal(file.suggestedFilename(), filename(data) + '.png')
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
  const variant = async (data, suffix) => {
    const link = page.locator('.hh-scope a[download="' + filename(data) + '.png"]')
    await link.waitFor()
    assert.equal(await editor.inputValue(), data.text)
    await copy.click()
    assert.equal(await readClipboard(), data.text)
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
    const file = await readFile(await download.path())
    assert.equal(
      file.toString('base64'),
      (await page.locator('.hh-scope .publication-image-stage img').getAttribute('src')).split(',')[1],
    )
    if (dir) {
      const path = dir + '-variants/' + suffix
      await mkdir(dir + '-variants', { recursive: true })
      await download.saveAs(path + '.png')
      await writeFile(
        path + '.json',
        JSON.stringify({ ...data, art: await page.evaluate(() => window.art.join(' ')) }),
      )
    }
  }
  await choose(subject, 'N05')
  await choose(page.getByLabel('Indicateur', { exact: true }), 'Médiane brute')
  await variant(scenario('N05', { mode: 'Médiane brute' }), 'N05-brut')
  await choose(page.getByLabel('Indicateur', { exact: true }), 'Médiane nette')
  await choose(subject, 'N08')
  await choose(year, '2004')
  await choose(page.getByRole('group', { name: 'Année de fin', exact: true }), '2018')
  await variant(edition(get('N08'), 2004, 2018), 'N08-2004-2018')
  await choose(page.getByRole('group', { name: 'Année de fin', exact: true }), '2024')
  for (const [code, defs] of Object.entries(scenarios)) {
    await choose(subject, code)
    await page.getByText('Modifier la simulation').click()
    const first = Object.keys(defs)[0]
    const input = page.locator('.hh-tune input').first()
    await input.fill('')
    assert(await copy.isDisabled())
    const value = code === 'N06' ? '250000' : String(Number(defs[first].value) + 1)
    await input.fill(value)
    const o = { [first]: value }
    if (code === 'N06') {
      await page.getByLabel('Taux nominal annuel').fill('4,25')
      o.nominal = '4,25'
    }
    await variant(scenario(code, o), code + '-bis')
    await page.getByText('Réinitialiser la simulation').click()
    assert.equal(await editor.inputValue(), scenario(code).text)
  }
  await choose(subject, get('E06').id)
  await page.getByText('Comparer deux années').click()
  await choose(year, '2015')
  await variant(edition(get('E06'), 2015, 2024, { history: true }), 'E06-2015-2024')
  await page.getByText('Revenir à la fiche').click()
  await page.goto(url + '?sujet=bills-on-time&design=illustrated')
  await page.getByText(/E27 suspendu/).waitFor()
  assert(await copy.isDisabled())
  assert.equal(await page.locator('.hh-scope a[download],.hh-scope img').count(), 0)
  await page.locator('.hh-scope input[type=file]').setInputFiles({
    name: 'ancienne.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, id: 'bills-on-time', tweet: 'Exemple E27' })),
  })
  assert(await copy.isDisabled())
  assert.equal(await page.locator('.hh-scope a[download]').count(), 0)
  await choose(subject, 'N06')
  await editor.fill('Simulation à conserver')
  await page.getByText('Modifier la simulation').click()
  const capital = page.locator('.hh-tune input').first()
  await capital.fill('270000')
  await page.getByText('J’ai vérifié mon texte').click()
  await capital.fill('280000')
  assert(await copy.isDisabled())
  await choose(subject, 'N05')
  await choose(subject, 'N06')
  assert.equal(await editor.inputValue(), 'Simulation à conserver')
  await page.getByText('Adopter la proposition').click()
  assert.equal(await editor.inputValue(), scenario('N06', { principal: 280000 }).text)
  await page.getByText('Reprendre le brouillon précédent').click()
  assert.equal(await editor.inputValue(), 'Simulation à conserver')
  for (const code of ['P04', 'P07', 'N08']) {
    await choose(subject, code)
    const item = get(code)
    for (const start of [item.years.at(-2), item.years[0], item.years[2]]) {
      await choose(year, String(start))
    }
    const final = edition(item, item.years[2])
    await page.locator('.hh-scope a[download$="-' + final.period.replace('–', '-') + '.png"]').waitFor()
    assert.equal(await editor.inputValue(), final.text)
    assert((await page.evaluate(() => window.art)).includes(final.period))
  }
  await editor.fill('Mon brouillon')
  await choose(year, '2015')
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
  await page.locator('.hh-scope input[type=file]').setInputFiles({
    name: 'pea-v1.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, id: 'pea', tweet: 'Sauvegarde PEA de test' })),
  })
  await page.getByText('J’ai vérifié mon texte').waitFor()
  assert.equal(await editor.inputValue(), 'Sauvegarde PEA de test')
  assert(await copy.isDisabled())
  await page.getByText('J’ai vérifié mon texte').click()
  await page.locator('[download$="pea-illustrated.png"]').waitFor()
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

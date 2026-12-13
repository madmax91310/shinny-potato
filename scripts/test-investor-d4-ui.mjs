import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { choose } from './card-selection.mjs'
import { INVESTORS, normalizePortfolio } from '../src/pages/investor-portfolio/data.js'
import { MODEL_INVESTORS } from '../src/data/investor-models.js'
import { publicationIssue } from '../src/pages/investor-portfolio/eligibility.js'
const base = process.env.INVESTOR_VISUAL_URL || 'http://127.0.0.1:4310/shinny-potato/'
const out =
  process.env.INVESTOR_D4_OUT ||
  (process.env.INVESTOR_VISUAL_OUT || 'test-artifacts/investor-visual-ui') + '/d4'
const engine = { chromium, firefox, webkit }[process.env.D4_BROWSER || 'chromium']
const executablePath =
  engine === chromium ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH : process.env.D4_EXECUTABLE
const b = await engine.launch(executablePath ? { executablePath } : {})
await mkdir(out, { recursive: true })
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
  // Inspect actual Canvas strings before encoding, independently of iTXt.
  await page.addInitScript(() => {
    const ctx = CanvasRenderingContext2D.prototype,
      draw = ctx.fillText
    const frames = new WeakMap()
    ctx.fillText = function (text, x, y, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) {
        if (!frames.has(this)) frames.set(this, [])
        frames.get(this).push([String(text), x, y])
        if (text === 'Épargnant Libre') window.posterText = frames.get(this)
      }
      return draw.call(this, text, x, y, ...args)
    }
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  const picker = page.getByLabel('Choisir un investisseur')
  const img = page.locator('.ip-d4 img')
  const button = (name) => page.getByRole('button', { name })
  async function download(name, file) {
    const [event] = await Promise.all([page.waitForEvent('download'), button(name).click()])
    await event.saveAs(out + '/' + file)
    return event.suggestedFilename()
  }
  await page.goto(base + 'portefeuilles-investisseurs')
  let i = 0
  for (const [slug] of [...INVESTORS, ...MODEL_INVESTORS]) {
    const model = MODEL_INVESTORS.some(([k]) => k === slug)
    const p = model
      ? null
      : normalizePortfolio(await (await fetch(base + 'data/investors/' + slug + '.json')).json())
    const width = ['tepper', 'cathie-wood', 'li-lu'].includes(slug)
      ? 390
      : [320, 360, 390, 430, 768, 1440][i++ % 6]
    await page.setViewportSize({ width, height: 844 })
    const started = Date.now()
    await choose(picker, slug)
    if (p && publicationIssue(p)) {
      await page
        .locator('.ip-scope .tool-settings [role=status]')
        .filter({ hasText: publicationIssue(p) })
        .waitFor()
      assert(await button(/Télécharger le PNG/).isDisabled())
      assert.equal(await img.count(), 0)
      continue
    }
    await img.waitFor()
    await img.evaluate((im) => im.decode())
    const delay = Date.now() - started
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), slug)
    const path = slug + '.png'
    const file = await download(/Télécharger le PNG/, path)
    assert(file.startsWith('portefeuille-' + slug + '-') && file.endsWith('-001.png'), file)
    const bytes = await readFile(out + '/' + path)
    assert(bytes.equals(Buffer.from((await img.getAttribute('src')).split(',')[1], 'base64')))
    assert.equal(bytes.readUInt32BE(16), 1080)
    assert.equal(bytes.readUInt32BE(20), 1350)
    const off = bytes.indexOf('iTXtDescription')
    const { meta, periodEnd, positions, total, title, portrait } = JSON.parse(
      bytes.subarray(off + 20, off + 4 + bytes.readUInt32BE(off - 4)),
    )
    console.log(
      slug,
      width,
      title,
      delay,
      Date.now() - started - delay,
      meta.n,
      meta.inside.length,
      meta.mosaic.length,
    )
    assert.equal(
      positions.reduce((a, r) => a + r.value, 0),
      total,
    )
    for (const [j, l] of meta.labels.entries()) {
      assert(Math.abs(meta.angles[j][1] - meta.angles[j][0] - positions[j].weight * Math.PI * 2) < 1e-10)
      for (const other of meta.labels.slice(j + 1))
        assert(
          Math.abs(other.x - l.x) >= (other.w + l.w) / 2 || Math.abs(other.y - l.y) >= (other.h + l.h) / 2,
        )
    }
    if (portrait?.license.startsWith('CC BY')) {
      assert(portrait.source && portrait.author && portrait.licenseUrl && portrait.adaptation)
    }
    const strings = await page.evaluate(() => window.posterText)
    const header = strings.filter(([, x, y]) => x === 540 && y <= 205)
    assert.equal(header.length, 2)
    assert.equal(header[0][0], title)
    if (model) assert(header[1][0].startsWith('Modèle · '))
    if (meta.count) {
      assert(meta.otherTitles >= meta.count)
      assert(meta.mosaic.length <= meta.availableMarks)
      assert.equal(meta.otherTitles, positions.at(-1).ids.length)
    }
    for (const [j, a] of meta.mosaic.entries()) {
      for (const b of meta.mosaic.slice(j + 1))
        assert(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2)
    }
    const footer = strings.filter(([, x, y]) => y >= (model ? 1250 : 1210))
    const expected = ['Épargnant Libre']
    if (!model) {
      const value = p.total
      expected.unshift(
        value >= 1e9
          ? (value / 1e9).toFixed(2).replace('.', ',') + ' Md$'
          : value >= 1e6
            ? (value / 1e6).toFixed(2).replace('.', ',') + ' M$'
            : value.toLocaleString('fr-FR') + ' $',
      )
      const quarter = 'T' + Number(periodEnd.slice(5, 7)) / 3 + ' ' + periodEnd.slice(0, 4)
      assert(strings.some(([t]) => t.endsWith(quarter)))
      assert(header[1][0].endsWith(quarter))
      if (slug === 'marks' && periodEnd === '2026-06-30') {
        assert.equal(meta.count, 128)
        assert.equal(meta.mosaic.length, 117)
      }
      if (slug === 'berkshire') assert.equal(portrait, null)
    }
    assert(
      strings.every(([t]) => !/(groupes?|repère historique|lignes?|hors options)/i.test(t)),
      slug,
    )
    assert.deepEqual(
      footer.map(([text]) => text),
      expected,
    )
    assert(footer.every(([, x]) => x === 540))
    assert.deepEqual(meta.footer, expected)
    if (model) continue
    assert.equal(periodEnd, p.snapshot.periodEnd)
    assert.equal(total, p.total)
    assert.deepEqual(positions.flatMap((r) => r.ids).sort(), p.holdings.map((h) => h.cusip).sort())
    if (slug === 'li-lu' && periodEnd === '2026-09-30') {
      assert(positions.some((r) => r.label === 'GOOG + GOOGL'))
      await page.locator('.ip-reg summary').click()
      const search = page.getByLabel('Rechercher un titre')
      await search.fill('GOOG')
      await page.locator('.ip-reg').getByText('2 résultats').waitFor()
      await search.evaluate((el) => el.closest('details').scrollIntoView({ block: 'center' }))
      await page.screenshot({ path: out + '/registre.png' })
      await page.locator('.ip-reg summary').click()
      await page.locator('.ip-pack summary').click()
      await download(/CSV des titres/, slug + '.csv')
      assert.match(await readFile(out + '/' + slug + '.csv', 'utf8'), /02079K305/)
      await page.getByRole('button', { name: 'Par titre', exact: true }).click()
      await img.waitFor()
      await download(/Télécharger le PNG/, slug + '-titres.png')
      const raw = await readFile(out + '/' + slug + '-titres.png')
      const index = raw.indexOf('iTXtDescription')
      const details = JSON.parse(raw.subarray(index + 20, index + 4 + raw.readUInt32BE(index - 4)))
      assert.equal(details.view, 'titres')
      assert.equal(details.total, total)
      assert(!details.positions.some((r) => r.label === 'GOOG + GOOGL'))
      assert.notEqual(details.meta.stat[1], meta.stat[1])
    }
    if (['tepper', 'cathie-wood', 'renaissance'].includes(slug)) {
      await img.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      if (slug === 'tepper') await page.screenshot({ path: out + '/outil.png' })
      await page.locator('.ip-pack summary').click()
      await page.locator('.ip-pack').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const start = Date.now()
      await download(/Télécharger le ZIP/, slug + '.zip')
      console.log('ZIP', slug, Date.now() - start)
      if (slug === 'cathie-wood') {
        await page.screenshot({ path: out + '/telechargement.png' })
        await download(/Télécharger cette suite/, 'suite.png')
        const suite = await page.evaluate(() => window.posterText)
        assert.deepEqual(
          suite.filter(([, x, y]) => y > 1255).map(([text]) => text),
          ['Épargnant Libre'],
        )
        assert(suite.some(([text]) => /^1 \/ \d+$/.test(text)))
      }
    }
  }
  // Delay the old selection, then switch away. No stale download may escape.
  await page.setViewportSize({ width: 390, height: 844 })
  const slow = '**/data/investors/ackman.json'
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  await page.route(slow, async (route) => {
    await gate
    await route.continue().catch(() => {})
  })
  await choose(picker, 'ackman')
  assert.equal(await img.count(), 0)
  await choose(picker, 'pabrai')
  release()
  await img.waitFor()
  assert.match(await img.getAttribute('alt'), /Pabrai/)
  await page.unroute(slow)
  const logos = '**/asset-art/investor-d4/*.png'
  await page.route(logos, (route) => route.abort())
  await choose(picker, 'ackman')
  await img.waitFor()
  const decoded = Buffer.from((await img.getAttribute('src')).split(',')[1], 'base64')
  const at = decoded.indexOf('iTXtDescription')
  const fallback = JSON.parse(decoded.subarray(at + 20, at + 4 + decoded.readUInt32BE(at - 4)))
  assert.equal(fallback.meta.inside.length, 0)
  assert.equal(
    fallback.positions.reduce((s, r) => s + r.value, 0),
    fallback.total,
  )
  await page.unroute(logos)
  await choose(picker, 'cathie-wood')
  await img.waitFor()
  await page.locator('.ip-pack summary').click()
  let unblock
  const barrier = new Promise((resolve) => {
    unblock = resolve
  })
  await page.route(logos, async (route) => {
    await barrier
    await route.continue().catch(() => {})
  })
  let stale = false
  page.on('download', () => {
    stale = true
  })
  await button(/Télécharger le ZIP/).click()
  await choose(picker, 'tepper')
  unblock()
  await img.waitFor()
  assert.match(await img.getAttribute('alt'), /Tepper/)
  assert(!stale)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}

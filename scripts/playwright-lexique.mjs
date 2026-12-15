import { chromium } from 'playwright'
import { choose } from './card-selection.mjs'
import {
  FICHE_LEXIQUE_SUBJECTS as groups,
  getFicheLexiqueText as tweet,
} from '../src/pages/tweet-midi/data/ficheLexique.js'
import { titles } from '../src/pages/tweet-midi/data/ficheLexiqueCatalogue.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const viewportWidth = process.env.LEXIQUE_MOBILE === '1' ? 390 : 1366
const dir = process.argv[2] ?? 'test-artifacts/lexique'
fs.mkdirSync(dir, { recursive: true })
const data = groups.flatMap((g) => g.items.map((i) => ({ ...i, category: g.categorie, text: tweet(i.id) })))
fs.writeFileSync(dir + '/data.json', JSON.stringify(data))
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
try {
  const p = await b.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  p.setDefaultTimeout(60000)
  await p.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText
    const lines = new WeakMap()
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 1080 && this.canvas.height === 1350) {
        if (!lines.has(this)) lines.set(this, [])
        const title = lines.get(this)
        if (text === 'Épargnant Libre') window.lexiqueTitle = title.join(' ')
        else title.push(text)
      }
      return draw.call(this, text, ...args)
    }
  })
  await p.goto((process.env.BASE_URL ?? 'http://localhost:5173/shinny-potato') + '/fiche-lexique')
  for (const { id, text } of data) {
    console.log(id)
    await p.setViewportSize({ width: viewportWidth, height: 844 })
    await choose(p.locator('#subject-select'), id)
    await p.getByRole('button', { name: '🔄 Générer', exact: true }).click()
    const preview = p.getByRole('button', { name: 'Aperçu', exact: true })
    if (await preview.isVisible()) await preview.click()
    await p.locator('pre').waitFor()
    const publication = p.locator('pre')
    assert.equal(await publication.innerText(), text, id)
    assert(await publication.evaluate((node) =>
      ['pre-wrap', 'break-spaces', 'pre-line'].includes(getComputedStyle(node).whiteSpace) &&
      node.scrollWidth <= node.clientWidth + 1
    ), id)
    await p
      .locator('details')
      .filter({ hasText: 'Sources internes' })
      .locator('a')
      .first()
      .waitFor({ state: 'attached' })
    await p.getByRole('button', { name: /Copier le texte|Copié ✓/ }).click()
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), text)
    const [d] = await Promise.all([
      p.waitForEvent('download'),
      p.getByRole('button', { name: /Télécharger l’image PNG/ }).click(),
    ])
    const file = dir + '/' + id + '.png'
    await d.saveAs(file)
    assert.equal(await p.evaluate(() => window.lexiqueTitle), titles[id], id)
    await p.getByRole('tab', { name: 'Image', exact: true }).click()
    const img = p.locator('.publication-image-stage img')
    await img.waitFor()
    assert.equal((await img.getAttribute('src')).split(',')[1] === fs.readFileSync(file, 'base64'), true)
    // Comparer les bords au fond de la fiche pour détecter les tracés rognés.
    const clearMargins = await img.evaluate(async (image) => {
      await image.decode()
      const canvas = document.createElement('canvas')
      const w = (canvas.width = image.naturalWidth)
      const h = (canvas.height = image.naturalHeight)
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const pixels = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer)
      for (let y = 0; y < h; y++) {
        const edge = y < 50 || y >= h - 60 ? w : 40
        for (let x = 0; x < edge; x++) {
          if (pixels[y * w + x] !== pixels[0] || pixels[(y + 1) * w - x - 1] !== pixels[0]) return false
        }
      }
      return true
    })
    assert(clearMargins, id)
    for (const width of viewportWidth === 390 ? [390] : [1366, 390]) {
      await p.setViewportSize({ width, height: 844 })
      await p.evaluate(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
      )
      if (!(await img.isVisible())) await p.getByRole('button', { name: 'Aperçu', exact: true }).click()
      await img.waitFor()
      await img.evaluate((e) => e.decode())
      await img.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
      assert(
        await img.evaluate(
          (e) =>
            e.naturalWidth === 1080 &&
            e.naturalHeight === 1350 &&
            e.getBoundingClientRect().width <= innerWidth,
        ),
      )
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (['pea', 'reinvestissement-dividendes'].includes(id))
        await p.screenshot({ path: dir + '/' + width + id + '.jpg' })
    }
    await p.setViewportSize({ width: viewportWidth, height: 844 })
    await p.getByRole('tab', { name: 'Texte', exact: true }).click()
  }
  console.log('OK', data.length)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}

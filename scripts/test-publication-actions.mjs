import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { choose } from './card-selection.mjs'

const base = process.env.PUBLICATION_URL || 'http://localhost:4173/shinny-potato'
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch()
  try {
    for (const width of [1440, 390, 360]) for (const route of ['fiches-etf', 'calculateur-investissement']) {
      const mobile = width < 900
      const page = await browser.newPage({ viewport: { width, height: 820 }, isMobile: mobile, hasTouch: mobile })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(base + '/' + route)
      if (route === 'calculateur-investissement') {
        await choose(page.getByRole('group', { name: 'Choisir un actif', exact: true }), 'totalenergies')
        await page.getByRole('button', { name: 'Mensuel (DCA)', exact: true }).click()
      } else {
        await page.getByRole('searchbox', { name: 'Rechercher : Choisir un ETF' }).fill('IE00B52SF786')
        await page.locator('[data-asset-id]').first().click()
      }
      if (mobile) await page.getByRole('button', { name: 'Aperçu', exact: true }).tap()
      await page.getByRole('tab', { name: 'Image', exact: true }).click()
      const image = page.locator('.publication-image-stage img')
      await image.evaluate(img => img.decode())
      const actions = page.locator('.workspace-actions')
      if (mobile) await image.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }))
      else await image.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const bar = await actions.boundingBox()
      const rect = await image.boundingBox()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      assert(rect.y + rect.height <= bar.y, JSON.stringify({ rect, bar }))
      if (mobile) {
        const viewport = await page.locator('.workspace').boundingBox()
        assert(viewport.y + viewport.height <= bar.y)
        assert(rect.y + rect.height <= viewport.y + viewport.height + 1)
        assert(bar.y >= 0 && bar.y + bar.height <= 821)
        assert(await actions.getByRole('button').evaluateAll(buttons => buttons.length >= 2 && buttons.every(b => {
          const r = b.getBoundingClientRect()
          return !r.width || b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        })))
      } else assert.equal(await actions.evaluate(el => getComputedStyle(el).position), 'fixed')
      const [download] = await Promise.all([page.waitForEvent('download'),
        page.getByRole('button', { name: 'Télécharger cet aperçu' }).click()])
      const png = await readFile(await download.path())
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(png.toString('base64'), await image.evaluate(async img => {
        const blob = await (await fetch(img.src)).blob()
        const reader = new FileReader()
        const data = new Promise(resolve => { reader.onload = () => resolve(reader.result.split(',')[1]) })
        reader.readAsDataURL(blob)
        return data
      }))
      assert.deepEqual(errors, [])
      console.log(engine.name(), width, route, png.length, { rect, bar })
      await page.close()
    }
  } finally { await browser.close() }
}

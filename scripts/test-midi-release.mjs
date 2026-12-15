import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://localhost:4173/shinny-potato/'
const browser = await chromium.launch()
try {
  for (const action of ['cancel', 'switch', 'unmount']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      Math.random = () => 0.81
    })
    const started = page.waitForRequest((r) => r.url().includes('/performanceImage-'))
    const release = Promise.withResolvers()
    await page.route(/\/performanceImage-.*\.js$/, async (route) => {
      await release.promise
      await route.continue()
    })
    await page.goto(base + 'tweet-midi', { waitUntil: 'domcontentloaded' })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const tab = (name) => page.getByRole('tab', { name, exact: true }).click()
    await tab('Image')
    await started
    if (action === 'cancel') await tab('Texte')
    if (action === 'switch') {
      await click('Il y a X ans')
      await click('Fiche lexique')
      await click(/Générer$/)
    }
    if (action === 'unmount') {
      await page.evaluate((url) => {
        history.pushState({}, '', url)
        dispatchEvent(new PopStateEvent('popstate'))
      }, base + 'fiche-lexique')
      await page.locator('#subject-select').waitFor({ state: 'attached' })
    }
    const loaded = page.waitForEvent('requestfinished', (r) => r.url().includes('/performanceImage-'))
    release.resolve()
    await loaded
    const image = page.locator('.publication-image-stage img')
    if (action === 'switch') {
      await image.evaluate((img) => img.decode())
      for (let i = 0; i < 2; i++) {
        const [file] = await Promise.all([page.waitForEvent('download'), click('Télécharger l’image PNG')])
        assert.equal(await file.failure(), null)
        assert.match(file.suggestedFilename(), /lexique/)
      }
    } else {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      assert.equal(await image.count(), 0)
    }
    assert.deepEqual(errors, [])
    console.log(action, 'OK')
    await page.context().close()
  }
} finally {
  await browser.close()
}

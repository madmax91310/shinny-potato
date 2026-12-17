import { choose } from './card-selection.mjs'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { topics, generate } from '../src/pages/france-cartes/lib.js'
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
})
try {
  for (const width of [1400, 375]) {
    const page = await browser.newPage({
      viewport: { width, height: 870 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const button = (name) => page.getByRole('button', { name, exact: true })
    await page.goto(
      (process.env.CARTES_ORIGIN || 'http://127.0.0.1:4173') +
        '/shinny-potato/france-en-cartes',
    )
    await page.locator('.fc').waitFor()
    const budget = page.locator('.fc input[type=number]')
    const text = page.locator('.fc textarea')
    assert(
      (await page.evaluate(() => document.documentElement.scrollWidth)) <=
        width,
    )
    if (width < 500) await button('Aperçu').click()
    const img = page.locator('.fc .publication-image-stage img')
    await img.waitFor()
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      button('Télécharger le PNG').click(),
    ])
    const data = (await readFile(await dl.path())).toString('base64')
    const url = 'data:image/png;base64,' + data
    assert.equal(await img.getAttribute('src'), url)
    assert.deepEqual(
      await page.evaluate(async (url) => {
        const im = new Image()
        im.src = url
        await im.decode()
        return [im.naturalWidth, im.naturalHeight]
      }, url),
      [1080, 1350],
    )
    await page.getByRole('tab', { name: 'Texte' }).click()
    await button('Copier le tweet').click()
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      generate('appartement', 200000).tweet,
    )
    await text.fill('Modifié')
    if (width < 500) await button('Réglages').click()
    await budget.fill('250000')
    assert.equal(await text.inputValue(), generate('appartement', 250000).tweet)
    await budget.fill('200000')
    assert.equal(
      await text.inputValue(),
      'Modifié\n\n' + generate('appartement', 200000).credits,
    )
    await button('Marquer comme utilisé').click()
    await button('Annuler l’utilisation').click()
    for (const topic of Object.keys(topics).filter(
      (t) => t !== 'appartement',
    )) {
      await choose(page.locator('.fc [data-selector]').first(), topic)
      assert.equal(await text.inputValue(), generate(topic, 200000).tweet)
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(width, 'px • OK')
  }
} finally {
  await browser.close()
}

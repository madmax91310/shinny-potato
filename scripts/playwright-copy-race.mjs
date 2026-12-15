import assert from 'node:assert/strict'
import { staticBrowser, staticBase } from './static-browser.mjs'

// A delayed rejection must not copy the previous draft via execCommand,
// or expose it in the manual fallback after the editor has changed.
const { browser, page } = await staticBrowser(1366)
try {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: () => new Promise((_, reject) => {
        window.failCopy = () => reject(new Error('Clipboard unavailable'))
      }),
    } })
    window.fallbacks = []
    document.execCommand = () => {
      window.fallbacks.push(document.activeElement.value)
      return true
    }
  })
  for (const [path, selector, name] of [
    ['generateur-portefeuilles', '.pg-tweet-card textarea', /Copier le texte/],
    ['portefeuilles-investisseurs', '#ip-draft', /Copier le tweet/],
    ['le-dca-de?mode=dca', '#dca-draft', /Copier le texte/],
  ]) {
    await page.goto(staticBase + path)
    if (path === 'generateur-portefeuilles')
      await page.getByRole('button', { name: 'Modifier le texte', exact: true }).click()
    const editor = page.locator(selector)
    await editor.waitFor()
    const copy = page.getByRole('button', { name }).first()
    await copy.click()
    await editor.fill('Nouveau brouillon fictif')
    await page.evaluate(() => window.failCopy())
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
    assert.deepEqual(await page.evaluate(() => window.fallbacks), [], path)
    assert.equal(await editor.inputValue(), 'Nouveau brouillon fictif')
    console.log(path, 'obsolete copy ignored')
  }
} finally {
  await browser.close()
}

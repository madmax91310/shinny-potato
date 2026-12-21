// Run against the Vite preview of the production build.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { expect } from 'playwright/test'
import { editorialWeek, periods } from '../src/data/editorial-calendar.js'
import { generators } from '../src/pages/daily/generate.js'

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/shinny-potato/'
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium
const browser = await engine.launch(
  engine === chromium ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {},
)
const first = Date.parse('2026-12-28') / 86400000
const iso = (n) => new Date((first + n) * 86400000).toISOString().slice(0, 10)
const seen = new Set()
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
  page.setDefaultTimeout(60000)
  const cards = page.locator('.daily article')
  const go = (n) => page.goto(base + 'ma-journee?date=' + iso(n))
  await go(0)
  const field = page.getByLabel('Date de préparation')
  for (let n = 0; n < 14; n++) {
    await field.fill(iso(n))
    await page.waitForURL('**/ma-journee?date=' + iso(n))
    // The URL changes before React has restored the new day's IndexedDB cards.
    await expect(page.locator('.daily h2').first()).toHaveText(
      new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(iso(n))),
    )
    const { cycle, days, monday } = editorialWeek(first + n)
    await expect(page.locator('.daily strong').first()).toHaveText('Semaine ' + cycle)
    const day = days[first + n - monday]
    await expect(cards.locator('h2')).toHaveText(periods.map(([period]) => day[period].title))
    for (const [i, [period, time]] of periods.entries()) {
      const card = cards.nth(i)
      const { title, path } = day[period]
      assert.equal(await card.locator('h2').textContent(), title)
      assert.equal(await card.locator('strong').textContent(), time)
      if (path) {
        seen.add(path.split('?')[0])
        const href = path === '/le-dca-de' ? path + '?mode=dca' : path
        assert.equal(
          await card.locator('a').first().getAttribute('href'),
          new URL(href.slice(1), base).pathname + new URL(href.slice(1), base).search,
        )
      } else {
        await expect(card.locator('textarea')).toBeEditable()
        await expect(card.locator('a')).toHaveCount(0)
      }
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.deepEqual(seen, new Set(Object.keys(generators)))
  await field.fill(iso(0))
  await cards.nth(1).getByText('Performance depuis', { exact: true }).waitFor()
  const generate = page.getByText('Générer ma journée', { exact: true })
  const done = () => page.locator('article[aria-busy=true]').first().waitFor({ state: 'detached' })
  await generate.click()
  await field.fill(iso(1))
  await cards.nth(1).getByText('Il y a X ans', { exact: true }).waitFor()
  assert.equal(await cards.nth(1).locator('h2').textContent(), 'Il y a X ans')
  await generate.click()
  await done()
  assert.equal(await cards.nth(4).locator('img').count(), 4)
  assert.equal(await cards.nth(1).locator('h2').textContent(), 'Il y a X ans')
  const manual = cards.first()
  const lexicon = cards.nth(2)
  const text = 'Essai local 👋\nDeuxième ligne'
  await manual.locator('textarea').fill(text)
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }))
  await manual.getByText('Copier le tweet').click()
  await manual.getByText(/Texte sélectionné/).waitFor()
  const png = lexicon.locator('a[download]').first()
  const [file] = await Promise.all([page.waitForEvent('download'), png.click()])
  const bytes = await readFile(await file.path())
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG')
  await manual.locator('input').setInputFiles({ name: 'image.png', mimeType: 'image/png', buffer: bytes })
  await manual.locator('img').waitFor()
  await lexicon.locator('textarea').fill(text)
  await lexicon.getByText(/visuel d’origine/).waitFor()
  page.once('dialog', (dialog) => dialog.dismiss())
  await lexicon.getByText('Autre proposition').click()
  await page.reload()
  await manual.locator('img').waitFor()
  assert.equal(await manual.locator('textarea').inputValue(), text)
  assert.equal(await lexicon.locator('textarea').inputValue(), text)
  page.once('dialog', (dialog) => dialog.accept())
  await lexicon.getByText('Autre proposition').click()
  await done()
  assert.notEqual(await lexicon.locator('textarea').inputValue(), text)
  assert.equal(await manual.locator('textarea').inputValue(), text)
  page.once('dialog', (dialog) => dialog.accept())
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByText(/Télécharger la journée/).click()])
  assert.equal((await readFile(await zip.path())).subarray(0, 2).toString(), 'PK')
  await page.setViewportSize({ width: 1366, height: 900 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.goto(base)
  await page.locator('.home-days [role=tab]').nth(2).click()
  await page.locator('.home-daily').click()
  await page.getByRole('heading', { name: /mercredi/ }).waitFor()
  // Keep the failure local, even when durable storage is denied.
  const isolated = await browser.newPage()
  isolated.setDefaultTimeout(60000)
  await isolated.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await isolated.route('**/broker-logos/**', (route) => route.abort())
  await isolated.goto(base + 'ma-journee?date=' + iso(6))
  await isolated.getByText(/Stockage local indisponible/).waitFor()
  await isolated.getByText('Générer ma journée', { exact: true }).click()
  const broker = isolated.locator('.daily article').last()
  await broker.getByText(/Impossible de charger le logo/).waitFor()
  const other = isolated.locator('.daily article').nth(1).locator('textarea')
  const original = await other.inputValue()
  assert(original.length > 0)
  await isolated.unroute('**/broker-logos/**')
  await broker.getByText('Réessayer').click()
  await broker.locator('img').waitFor()
  assert.equal(await other.inputValue(), original)
  console.log(
    '14 dates, 70 créneaux, 18 routes, changement rapide, copie manuelle, retouche, restauration, PNG et ZIP vérifiés.',
  )
} finally {
  await browser.close()
}

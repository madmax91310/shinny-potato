import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { serveNavigation } from './navigation-server.mjs'
import { buildReview } from '../src/pages/data-review/lib.js'

const day = '2026-12-15'
const items = buildReview(day).items.filter(item =>
  ['expired', 'future-date', 'reserve', 'stale', 'undated'].includes(item.category))
assert(items.length > 400)
const title = item => item.name + ' · ' + item.field
const { server, origin } = await serveNavigation()
try {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch()
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' })
      page.setDefaultTimeout(15000)
      await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'))
      await page.route('**/*', route => route.request().url().startsWith(origin + '/')
        ? route.continue() : route.fulfill({ status: 503, body: '{}' }))
      await page.goto(origin + '/donnees-a-revoir', { waitUntil: 'commit' })
      const cards = page.locator('.data-review > .dr-list > article h2')
      await cards.first().waitFor({ state: 'attached' })
      assert.deepEqual(await cards.allTextContents(), items.slice(0,40).map(title))
      const nav = page.getByRole('navigation', { name: 'À traiter', exact: true })
      await nav.getByText('Dernière page').press('Enter')
      assert.deepEqual(await cards.allTextContents(), items.slice(Math.floor((items.length-1)/40)*40).map(title))
      const grouped = page.locator('details.dr-reminders[aria-label="Vérifications regroupées par source"]')
      assert.equal(await grouped.locator('li').count(), 0)
      await grouped.locator(':scope > summary').press('Enter')
      await grouped.locator('li').first().waitFor({state:'attached'})
      assert.equal(await grouped.locator('li').count(), items.length)
      await grouped.locator(':scope > summary').press('Enter')
      await nav.getByText('Première page').click()
      assert.equal(await cards.first().textContent(), title(items[0]))
      console.log(engine.name(), items.length, 'actions, première et dernière pages, clavier et regroupement OK')
    } finally { await browser.close() }
  }
} finally { server.close() }

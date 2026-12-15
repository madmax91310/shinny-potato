import assert from 'node:assert/strict'
import { expect } from 'playwright/test'
import { RADAR_POLICY_VERSION } from '../src/lib/radar-overview.js'
import { editorialWeek, parisDay, periods } from '../src/data/editorial-calendar.js'

export async function checkPlanning(browser, base) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const now = new Date('2026-12-15T12:00:00Z')
  await page.clock.setFixedTime(now)
  const id = 'a'.repeat(24)
  const marker = 'Donnée privée de test'
  const fresh = {
    schemaVersion: 1, policyVersion: RADAR_POLICY_VERSION, checkedAt: now.toISOString(), groups: [[id]],
    selection: [{ id, eventIds: [id], readEventIds: [id], title: marker, mainFact: marker, reason: marker,
      score: 90, to: '/radar-editorial?subject=' + id, sourceUrl: 'https://example.org/' }],
  }
  await page.addInitScript(() => {
    localStorage.setItem('epargnant-libre:home-view', '"overview"')
    if (!localStorage.getItem('epargnant-libre:home-favorites')) localStorage.setItem('epargnant-libre:home-favorites', '[]')
  })
  let fixture
  await page.route('**/radar-data/summary.json', route => fixture ? route.fulfill({ json: fixture }) : route.abort())
  for (const [value, status] of [[fresh, '1 priorité non lue'], [{ ...fresh, checkedAt: '2026-12-10T00:00:00Z' }, 'À actualiser'],
    [{ paused: true }, 'Veille en pause'], [null, 'Indisponible']]) {
    fixture = value
    await page.goto(base + '/')
    await expect(page.locator('.quick-access small')).toHaveText(status)
    await expect(page.locator('body')).not.toContainText(marker)
    assert.equal(await page.evaluate(() => localStorage.getItem('epargnantlibre-radar-read-v1')), null)
  }
  for (const path of ['radar-editorial', 'banque-tweets']) {
    await page.locator(`.quick-access a[href$="/${path}"]`).click()
    await expect(page.locator('main h1').first()).toBeAttached()
    assert(new URL(page.url()).pathname.endsWith('/' + path))
    await page.goBack()
    await expect(page.locator('.home-calendar')).toBeVisible()
  }
  for (const offset of [0, 7]) {
    if (offset) await page.getByLabel('Semaine suivante').click()
    const { cycle, days } = editorialWeek(parisDay(now) + offset)
    await expect(page.locator('.home-week h2')).toContainText('Semaine ' + cycle)
    for (const [i, day] of days.entries()) {
      for (const [period] of periods) {
        const links = page.locator(`[data-day="${i}"] [data-period="${period}"] a`)
        const actual = await links.evaluateAll(items => items.map(item => item.getAttribute('href')))
        const expected = day[period].filter(item => item.path).map(item => '/shinny-potato' + (item.href ?? item.path))
        assert.deepEqual(actual.sort(), expected.sort())
      }
    }
  }
  const panel = page.getByRole('tabpanel')
  await panel.locator('summary').first().click()
  const link = panel.locator('details a').first()
  await link.focus()
  await page.evaluate(() => scrollTo(0, 180))
  const y = await page.evaluate(() => scrollY)
  await link.click()
  await expect(page.locator('.home-calendar')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('.home-week h2')).toContainText('Semaine B')
  await expect(link).toBeFocused()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y)
  await page.reload()
  await expect(link).toBeVisible()
  await expect(page.locator('.home-week h2')).toContainText('Semaine B')
  await page.keyboard.press('Control+k')
  const field = page.locator('#home-tool-search')
  await expect(field).toBeFocused()
  await field.fill('budget')
  await page.locator('.library-list a[href$="/le-budget-de"]').click()
  await expect(page.locator('main h1').first()).toHaveText(/budget/i)
  await page.goBack()
  await expect(field).toHaveValue('budget')
  await page.reload()
  await expect(field).toHaveValue('budget')
  const nav = title => page.locator('.library-nav a:visible').filter({ hasText: title }).click()
  await nav('Favoris')
  await expect(page.locator('.library-list a')).toHaveCount(0)
  await nav('Recherche')
  for (const path of ['/le-budget-de', '/fiches-etf']) await page.locator(`[data-star="${path}"]`).click()
  await nav('Favoris')
  await page.locator('button[aria-label^="Monter"]').last().press('Enter')
  await page.reload()
  await expect(page.locator('.library-list a').first()).toHaveAttribute('href', /fiches-etf$/)
  await page.close()
}

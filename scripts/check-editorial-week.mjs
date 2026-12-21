import { reference, times } from './editorial-reference.mjs'
import assert from 'node:assert/strict'
import { expect } from 'playwright/test'

export async function checkEditorialWeek(browser, base) {
  const page = await browser.newPage({ timezoneId: 'America/New_York' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.clock.install({ time: new Date('2026-12-20T22:59:00Z') })
  await page.goto(base + '/')
  const button = name => page.getByRole('button', { name, exact: true })
  await page.locator('.home-calendar').waitFor()
  const heading = page.locator('.home-week h2')
  const selected = page.getByRole('tab', { selected: true })
  await expect(selected).toHaveAttribute('id', 'home-tab-6')
  for (const width of [360, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    for (const cycle of ['A', 'B']) {
      const b = cycle === 'B'
      if (b) await button('Semaine suivante').click()
      await expect(heading).toContainText('Semaine ' + cycle)
      await expect(page.locator('.home-today')).toHaveCount(b ? 0 : 1)
      await expect(page.locator('.home-day:visible')).toHaveCount(width <= 390 ? 1 : 7)
      await expect(page.locator('.home-free')).toHaveCount(0)
      await expect(page.locator('.home-reminder')).toHaveCount(14)
      await expect(page.locator('.home-period a')).toHaveCount(21)
      for (const [i, { day, slots }] of reference(cycle).entries()) {
        await page.locator('#home-tab-' + i).click()
        const panel = page.getByRole('tabpanel')
        await expect(panel.locator('.home-day-band h2')).toContainText(day)
        await expect(panel.locator('h3')).toHaveText(times)
        const charts = panel.locator('.home-day-band + .daily-prep a.day-charts')
        await expect(charts).toBeVisible()
        await expect(panel.locator('.daily-prep > *')).toHaveText([
          'À préparer dans ChatGPT', 'Les 4 quadrants de Max', 'Classement en thread',
        ])
        await expect(charts).toHaveAttribute('href', /\/graphiques$/)
        await expect(panel.locator('.daily-prep + .home-period')).toHaveAttribute('data-period', 'morning')
        const actual = await panel.locator('.home-period').evaluateAll(items => items.map(item => {
          const link = item.querySelector('a')
          const title = item.querySelector('h2')?.textContent
          if (link) return { title, path: link.getAttribute('href').replace(/^\/shinny-potato/, '') }
          return item.querySelector('.home-free')?.textContent === 'Libre' ? null : { title }
        }))
        assert.deepEqual(actual, slots)
        await expect(panel.locator('button, details, [role=link]')).toHaveCount(0)
        const planned = slots.filter(Boolean).length
        await expect(panel.locator('.home-planned')).toHaveCount(planned)
        await expect(panel.locator('a small')).toHaveText(slots.filter(s => s?.path).map(() => '✓ Prévu'))
        await expect(panel.locator('.home-planned').first()).toHaveCSS('background-color', 'rgb(187, 247, 208)')
        const clipped = await panel.locator('h2, h3, small, .daily-prep > *, .home-free, .agenda-row').evaluateAll(nodes =>
          nodes.filter(node => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1 ||
            node.getBoundingClientRect().right > innerWidth).map(node => node.textContent))
        assert.deepEqual(clipped, [], day)
        const minContrast = await page.locator('.home-day:visible .home-tool-entry').evaluateAll(cards => {
          function luminance(rgb) {
            const [r, g, b] = rgb.match(/\d+/g).map(Number).map(n => n / 255)
              .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          return Math.min(...cards.flatMap(card => {
            const style = getComputedStyle(card)
            // Use the darker endpoint of the neutral mobile gradient.
            const bg = style.backgroundImage === 'none' ? style.backgroundColor : 'rgb(240,247,255)'
            return [...card.querySelectorAll('h2,.workspace-publication-day,.home-reminder')].map(text =>
              (luminance(bg) + 0.05) / (luminance(getComputedStyle(text).color) + 0.05))
          }))
        })
        assert(minContrast >= 4.5, 'Contraste des cartes : ' + minContrast)
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.evaluate(() => scrollTo(0, 0))
        if (width <= 390 || i === 2) await page.screenshot({path:`test-artifacts/week/${cycle}-${width}-${i}.png`,fullPage:true})
      }
    }
    await button('Semaine précédente').click()
    await expect(heading).toContainText('Semaine A')
    await button('Aujourd’hui').click()
    await expect(selected).toHaveAttribute('id', 'home-tab-6')
  }
  await page.clock.fastForward(61000)
  await expect(heading).toContainText('Semaine B')
  await expect(selected).toHaveAttribute('id', 'home-tab-0')
  await button('Semaine précédente').click()
  await page.clock.fastForward(7 * 86400000)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(heading).toContainText('14 au 20')
  await button('Aujourd’hui').click()
  await expect(heading).toContainText('28 décembre')
  // Local history and drafts must survive navigation without changing either week.
  const budget = page.locator('.home-period a[href$="/le-budget-de"]')
  await expect(budget).toHaveCount(0)
  const raw = await page.evaluate(() => {
    const data = JSON.stringify({
      version: 5, drafts: [{ id: 'draft' }], activeId: 'draft', used: [], queued: [], scheduledDates: {},
      published: ['test', 'other'], publicationDates: { test: '2026-12-22', other: '2027-01-02' },
    })
    localStorage.setItem('el-budget-workspace-v2', data)
    window.dispatchEvent(new StorageEvent('storage', { key: 'el-budget-workspace-v2' }))
    return data
  })
  await page.reload()
  for (const cycle of ['A', 'B']) {
    if (cycle === 'B') await button('Semaine précédente').click()
    await expect(heading).toContainText('Semaine ' + cycle)
    await expect(budget).toHaveCount(cycle === 'B' ? 1 : 0)
    await expect(page.locator('.home-period a[href$="/le-dca-de"]')).toHaveCount(cycle === 'A' ? 1 : 0)
    await expect(page.locator('[data-day="1"] [data-period="evening"] a')).toHaveAttribute('href',
      cycle === 'A' ? /le-dca-de$/ : /le-budget-de$/)
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('el-budget-workspace-v2')), raw)
  for (const i of [0, 6, 0]) {
    await page.locator('#home-tab-' + i).click()
    await page.getByRole('tabpanel').locator('a[href*="france-100-menages"]').click()
    if (i === 0) {
      await expect(page.getByRole('heading', { name: 'Combien faut-il gagner ?' })).toBeVisible()
      await expect(page.locator('.el-position')).toHaveCount(0)
    } else {
      await expect(page.locator('.el-position')).toBeVisible()
    }
    await page.goBack()
    await expect(heading).toContainText('Semaine B')
  }
  assert.deepEqual(errors, [])
  await page.close()
}

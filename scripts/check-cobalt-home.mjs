import assert from 'node:assert/strict'
import { HOME_TOOLS, TOOL_GROUPS } from '../src/tools.js'
import { editorialWeek, parisDay, scheduleLabel } from '../src/data/editorial-calendar.js'

// Shared by the home, weekly-publication and full tool suites.
export async function checkCobaltHome(page) {
  await page.getByRole('button', { name: 'Vue d’ensemble', exact: true }).click()
  const paths = await page.locator('.workspace-tool-card').evaluateAll(cards => cards.map(card => new URL(card.href).pathname.split('/').at(-1)))
  assert.deepEqual(paths.slice().sort(), HOME_TOOLS.map(tool => tool.to.slice(1)).sort(), 'Each visible registry tool appears exactly once')
  assert.equal(new Set(paths).size, paths.length, 'No duplicate tools')
  assert.equal(await page.locator('.home-favorite').count(), HOME_TOOLS.length)
  for (const group of TOOL_GROUPS) {
    const cards = await page.locator(`[data-group="${group.id}"] .workspace-tool-card`).evaluateAll(cards => cards.map(card => '/' + new URL(card.href).pathname.split('/').at(-1)))
    assert(cards.every(path => group.tools.some(tool => tool.to === path)), `Wrong category: ${group.id}`)
  }
  assert.equal(await page.locator('.workspace-brand').count(), 0, 'No decorative hero')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: horizontal overflow`)
    const columns = await page.locator('.home-overview').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)
    assert.equal(columns, 3, `${width}: three tools per row`)
    const problems = await page.locator('.workspace-tool-card').evaluateAll(cards => cards.flatMap(card => {
      const title = card.querySelector('h2').getBoundingClientRect()
      const dayBox = card.querySelector('.workspace-publication-day')?.getBoundingClientRect()
      const day = dayBox?.width > 1 ? dayBox : null
      const box = card.getBoundingClientRect()
      return box.width <= 0 || box.height < 44 || title.bottom > box.bottom || title.right > box.right || (day && (title.bottom > day.top || day.bottom > box.bottom || day.right > box.right)) ? [card.textContent] : []
    }))
    assert.deepEqual(problems, [], `${width}: inaccessible or overlapping labels`)
  }
  await page.getByRole('button', {name:'Calendrier',exact:true}).click()
  assert.equal(await page.getByRole('tab').count(), 7)
  const snapshot = []
  const today = parisDay(new Date(await page.evaluate(() => Date.now())))
  const { monday, days } = editorialWeek(today)
  assert.equal(await page.locator('.home-today').locator('..').getAttribute('id'), 'home-tab-' + (today - monday))
  for (const [index, day] of days.entries()) {
    await page.getByRole('tab', {name:new RegExp(`^${day.day}`)}).click()
    const panel = page.getByRole('tabpanel')
    assert.equal(await panel.getAttribute('data-day'), String(index))
    assert.equal(await panel.locator('.home-day-band h2').textContent(), day.day + ' ' + day.date.getUTCDate())
    for (const period of ['morning','midday','evening']) {
      const links = day[period].filter(entry => entry.path)
      const slot = panel.locator(`[data-period="${period}"]`)
      assert.deepEqual(await slot.locator('.workspace-tool-card').evaluateAll(cards => cards.map(card => new URL(card.href).pathname.split('/').at(-1) + new URL(card.href).search)), links.map(entry => (entry.href ?? entry.path).slice(1)), `${day.day}: exact ${period} destinations`)
      assert.deepEqual(await slot.locator('.workspace-tool-card h2').allTextContents(), links.map(entry => entry.title ?? HOME_TOOLS.find(tool => tool.to === entry.path).title))
      assert.deepEqual(await slot.locator('a .workspace-publication-day').allTextContents(), links.map(scheduleLabel))
      assert.deepEqual(await slot.locator('.home-reminder').allTextContents(), day[period].filter(e => !e.path).map(e => e.title + '✓ Prévu · Rappel'))
      assert.deepEqual(await slot.locator('.home-day-note').allTextContents(), day[`${period}Note`] ? [day[`${period}Note`]] : [])
      snapshot.push([index, period, day[period].map(entry => entry.path ?? entry.title)])
    }
  }
  assert.match(await page.locator('.home-calendar-intro').innerText(), /✓ Prévu/)
  await page.getByRole('button', {name:'Vue d’ensemble',exact:true}).click()
  return snapshot
}

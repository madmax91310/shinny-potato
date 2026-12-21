import assert from 'node:assert/strict'
import { HOME_TOOLS, LIBRARY } from '../src/tools.js'
import { editorialWeek, parisDay, periods } from '../src/data/editorial-calendar.js'

// Shared by the home, weekly-publication and full tool suites.
export async function checkCobaltHome(page) {
  const nav = title => page.locator('.library-nav a:visible').filter({ hasText: title }).click()
  await nav('Outils')
  for (const width of [320, 360, 390, 768, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    assert.equal(await page.locator('.library-cards').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), width > 900 ? 3 : 2)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.deepEqual(LIBRARY.map(group => group.tools.length), [3,6,6,3,4,4])
  assert.equal(LIBRARY.find(group => group.id === 'chart').tools.filter(tool => tool.to === '/graphiques').length, 1)
  assert.equal(LIBRARY.flatMap(group => group.tools).filter(tool => tool.to === "/patrimoine-personnalites").length, 1)
  assert.deepEqual(LIBRARY.find(group => group.id === 'budget').tools.map(tool => tool.to), ['/le-budget-de', '/pouvoir-achat', '/france-en-cartes', '/france-100-menages'])
  for (const group of LIBRARY) {
    await page.locator('.library-cards a').filter({hasText:group.title}).click()
    await page.locator(".library-list").waitFor()
    assert.deepEqual(await page.locator('.library-list a').evaluateAll(cards => cards.map(card => '/' + new URL(card.href).pathname.split('/').at(-1))), group.tools.map(tool => tool.to))
    await page.locator('.library-back').click()
  }
  await page.getByText('Voir tous les outils', {exact:false}).click()
  await page.locator(".library-list").waitFor()
  const paths = await page.locator('.workspace-tool-card').evaluateAll(cards => cards.map(card => new URL(card.href).pathname.split('/').at(-1)))
  assert.deepEqual(paths.slice().sort(), HOME_TOOLS.map(tool => tool.to.slice(1)).sort(), 'Each visible registry tool appears exactly once')
  assert.equal(new Set(paths).size, paths.length, 'No duplicate tools')
  assert.equal(await page.locator('[data-star]').count(), HOME_TOOLS.length)
  assert.equal(await page.locator('.workspace-brand').count(), 0, 'No decorative hero')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: horizontal overflow`)
    const problems = await page.locator('.workspace-tool-card').evaluateAll(cards => cards.flatMap(card => {
      const title = card.querySelector('h2').getBoundingClientRect()
      const dayBox = card.querySelector('.workspace-publication-day')?.getBoundingClientRect()
      const day = dayBox?.width > 1 ? dayBox : null
      const box = card.getBoundingClientRect()
      return box.width <= 0 || box.height < 44 || title.bottom > box.bottom || title.right > box.right || (day && (title.bottom > day.top || day.bottom > box.bottom || day.right > box.right)) ? [card.textContent] : []
    }))
    assert.deepEqual(problems, [], `${width}: inaccessible or overlapping labels`)
  }
  await nav('Planning')
  await page.locator('.home-calendar').waitFor()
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
    for (const [period] of periods) {
      const entry = day[period]
      const links = entry?.path ? [entry] : []
      const slot = panel.locator(`[data-period="${period}"]`)
      assert.deepEqual(await slot.locator('.workspace-tool-card').evaluateAll(cards => cards.map(card => new URL(card.href).pathname.split('/').at(-1) + new URL(card.href).search)), links.map(entry => entry.path.slice(1)), `${day.day}: exact ${period} destinations`)
      assert.deepEqual(await slot.locator('.workspace-tool-card h2').allTextContents(), links.map(entry => entry.title))
      assert.deepEqual(await slot.locator('a .workspace-publication-day').allTextContents(), links.map(() => '✓ Prévu'))
      const note = entry?.title === 'Duel bancaire' ? 'Comparer deux banques connues' : ''
      assert.deepEqual(await slot.locator('.home-reminder').allTextContents(), entry && !entry.path ? [entry.title + note + '✓ Prévu · Rappel'] : [])
      assert.deepEqual(await slot.locator('.home-free').allTextContents(), entry ? [] : ['Libre'])
      snapshot.push([index, period, entry ? [entry.path ?? entry.title] : []])
    }
  }
  assert(await page.getByText('✓ Prévu', {exact:true}).count() > 0)
  await nav('Recherche')
  await page.locator('#home-tool-search').waitFor()
  return snapshot
}

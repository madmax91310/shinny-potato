import { reference } from './editorial-reference.mjs'
import { editorialWeek, parisDay, periods } from '../src/data/editorial-calendar.js'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { TOOLS } from '../src/tools.js'
import { checkCobaltHome } from './check-cobalt-home.mjs'

const base = 'http://127.0.0.1:4324/shinny-potato'
const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4324', '--strictPort'], { stdio: 'ignore' })
const formats = [
  ['/fiche-lexique', 'Fiche lexique', 'Fiche lexique'],
  ['/comparatif-etf', 'Comparatif ETF', 'Comparatif ETF'],
  ['/il-y-a-x-ans', 'Il y a X ans', 'Il y a X ans'],
  ['/performance-depuis', 'Performance depuis', 'Performance depuis'],
  ['/pouvoir-achat', 'La France d’hier à aujourd’hui', 'Comparaison historique'],
]
let browser
try {
  for (let attempt = 0; ; attempt++) {
    try { if ((await fetch(`${base}/`)).ok) break } catch { /* starting */ }
    assert(attempt < 100, 'Preview server unavailable')
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {})
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${base}/`, { waitUntil: 'networkidle' })
  const snapshot = await checkCobaltHome(page)
  // Keep the explicit approved schedule as well as comparing all registry notes,
  // titles and exact hrefs in the shared check.
  const { cycle } = editorialWeek(parisDay(new Date(await page.evaluate(() => Date.now()))))
  assert.deepEqual(snapshot, reference(cycle).flatMap(({ slots }, i) =>
    slots.map((slot, j) => [i, periods[j][0], slot ? [slot.path ?? slot.title] : []])))
  assert.equal(await page.getByRole('link', {name:/Vrai ou faux|Cas concrets|Dilemme/}).count(), 0)
  assert.equal(await page.locator('.workspace-tool-card[href$="/tweet-midi"]').count(), 0)
  assert.equal(await page.locator('a[href$="/analyse-entreprise"]').count(), 0)
  // The comparator remains available in the overview and must open a real publication and export its image.
  await page.locator('.library-nav a:visible').filter({hasText:'Planning'}).click()
  await page.getByRole('tab', {name:/^Jeudi/}).click()
  assert.equal(await page.locator('.home-calendar a[href$="/comparateur-indices"]').count(), 0)
  await page.locator('.library-nav a:visible').filter({hasText:'Outils'}).click()
  await page.locator('.library-back').click()
  await page.locator('.workspace-tool-card[href$="/comparateur-indices"]').click()
  await page.getByRole('heading', {name:TOOLS.find(tool => tool.to === '/comparateur-indices').title,exact:true,level:1}).waitFor()
  assert((await page.locator('.xc-preview-text').textContent()).includes('💬'))
  await page.setViewportSize({width:390,height:844})
  await page.getByRole('button', {name:'Aperçu',exact:true}).click()
  await page.getByRole('tab', {name:'Image',exact:true}).click()
  await page.locator('.publication-image-stage img').waitFor()
  await page.waitForFunction(() => document.querySelector('.publication-image-stage img')?.naturalWidth > 0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', {name:'Télécharger l’image PNG',exact:true}).click()
  assert.match((await download).suggestedFilename(), /^comparateur-indices-.+\.png$/)
  await page.reload({waitUntil:'networkidle'})
  await page.getByRole('heading', {name:TOOLS.find(tool => tool.to === '/comparateur-indices').title,exact:true,level:1}).waitFor()
  await page.setViewportSize({width:1280,height:900})
  await page.goto(base+'/?vue=ensemble&groupe=tous', {waitUntil:'networkidle'})
  await page.locator('.library-nav a:visible').filter({hasText:'Planning'}).click()
  if (cycle === 'B') await page.getByLabel('Semaine suivante').click()
  await page.getByRole('tab', {name:/^Mardi/}).click()
  await page.locator('[data-day="1"] [data-period="evening"] a[href$="/le-dca-de"]').click()
  await page.getByRole('button', {name:'Le DCA d’un abonné',exact:true}).click()
  await page.getByRole('heading', {name:'Le DCA d’un abonné',exact:true,level:1}).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('mode'), 'dca')
  await page.reload({waitUntil:'networkidle'})
  await page.getByRole('heading', {name:'Le DCA d’un abonné',exact:true,level:1}).waitFor()
  await page.getByRole('button', {name:'Analyser une allocation',exact:true}).click()
  await page.getByRole('heading', {name:'Actifs & expositions',exact:true,level:1}).waitFor()
  await page.goBack()
  await page.getByRole('heading', {name:'Le DCA d’un abonné',exact:true,level:1}).waitFor()
  // The filtered bank remains available independently of the reminder.
  await page.goto(base+'/banque-tweets?category=Question%20dimanche')
  assert.equal(new URL(page.url()).searchParams.get('category'), 'Question dimanche')
  for (const reload of [false, true]) {
    if (reload) await page.reload({waitUntil:'networkidle'})
    await page.locator('.tb-scope.is-sunday').waitFor()
    assert(await page.locator('.tb-tweet').count() > 0)
    assert((await page.locator('.tb-tag-cat').allTextContents()).every(text => text === 'Question dimanche'))
  }
  for (const path of ['/classements-performances','/tweets-factsheets','/calculateur-investissement']) {
    const tool=TOOLS.find(item=>item.to===path)
    await page.goto(base+path, {waitUntil:'networkidle'})
    await page.getByRole('heading', {name:tool.title,exact:true,level:1}).waitFor()
    assert.equal(await page.locator('.workspace-sidebar').getByRole('link',{name:tool.title,exact:true,includeHidden:true}).count(),1)
    assert.equal(await page.locator('.library-menu a[href$="?vue=ensemble"]').count(),1)
    assert.equal(await page.locator('a[href$="/analyse-entreprise"]').count(),0)
  }
  await page.goto(base+'/?vue=ensemble&groupe=tous',{waitUntil:'networkidle'})
  // Short screens and enlarged text must grow cards instead of overlapping labels.
  for (const [width, height, enlarged] of [[320, 568, false], [360, 640, false], [390, 700, false], [390, 844, true]]) {
    await page.setViewportSize({ width, height })
    const style = enlarged ? await page.addStyleTag({ content: '.workspace--home .workspace-tool-card h2 { font-size: 20px !important; line-height: 1.25 !important; } .workspace--home .workspace-publication-day { font-size: 15px !important; line-height: 1.25 !important; }' }) : null
    const problems = await page.locator('.workspace-tool-card').evaluateAll(cards => cards.flatMap(card => {
      const title = card.querySelector('h2').getBoundingClientRect()
      const dayBox = card.querySelector('.workspace-publication-day')?.getBoundingClientRect()
      const day = dayBox?.width > 1 ? dayBox : null
      const box = card.getBoundingClientRect()
      return title.bottom > box.bottom || (day && (title.bottom > day.top || day.bottom > box.bottom || day.right > box.right)) ? [card.textContent] : []
    }))
    assert.deepEqual(problems, [], `${width}x${height}${enlarged ? ' enlarged text' : ''}: label overlap or clipping`)
    if (style) await style.evaluate(node => node.remove())
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await mkdir('test-artifacts/weekly-publications', { recursive: true })
  await page.screenshot({ path: 'test-artifacts/weekly-publications/home-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.screenshot({ path: 'test-artifacts/weekly-publications/home-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, title, badge] of formats) {
    await page.goto(`${base}/?vue=ensemble&groupe=tous`, { waitUntil: 'networkidle' })
    await page.locator(`.workspace-tool-card[href$="${path}"]`).click()
    await page.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor()
    assert.equal(await page.getByText('Étape 1 — Format', { exact: true }).count(), 0)
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click()
    assert.equal(await page.locator('.tool-preview').getByText(badge, { exact: true }).count(), 1, `${path}: incorrect initial format`)
    await page.getByRole('button', { name: 'Réglages', exact: true }).click()
    await page.getByRole('button', { name: path === '/pouvoir-achat' ? 'Autre suggestion' : '🔄 Générer', exact: true }).click()
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click()
    assert.equal(await page.locator('.tool-preview').getByText(badge, { exact: true }).count(), 1, `${path}: generation escaped format`)
    await page.reload({ waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor()
  }
  // Switching between routes backed by the same component must remount its state.
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${base}/dilemme`, { waitUntil: 'networkidle' })
  await page.locator('.library-groups summary').filter({ hasText: 'Comparaisons' }).click()
  await page.locator('.workspace-sidebar').getByRole('link', { name: 'Comparatif ETF', exact: true }).click()
  await page.getByRole('heading', { name: 'Comparatif ETF', exact: true, level: 1 }).waitFor()
  assert.equal(await page.locator('.tool-preview').getByText('Comparatif ETF', { exact: true }).count(), 1)
  await page.goBack()
  await page.getByRole('heading', { name: 'Dilemme', exact: true, level: 1 }).waitFor()
  assert.equal(await page.locator('.tool-preview').getByText('Dilemme', { exact: true }).count(), 1)
  await page.goto(`${base}/tweet-midi`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Tweet Midi', exact: true, level: 1 }).waitFor()
  assert.equal(await page.getByText('Étape 1 — Format', { exact: true }).count(), 1)
  assert.deepEqual(errors, [])
  console.log('Weekly publications: mobile layout, schedule, six direct formats, generation, reload, shared-route switching and legacy URL OK.')
} finally {
  await browser?.close()
  server.kill('SIGTERM')
}

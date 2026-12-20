import { checkPlanning } from './check-planning.mjs'
import { checkEditorialWeek } from './check-editorial-week.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { expect } from 'playwright/test'
import { HOME_TOOLS } from '../src/tools.js'
import { checkCobaltHome } from './check-cobalt-home.mjs'

// BASE_URL also exercises the actual public artifact after deployment.
const base = (process.env.BASE_URL ?? 'http://127.0.0.1:4338/shinny-potato').replace(/\/$/, '')
const server = process.env.BASE_URL ? null : spawn('node', ['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4338','--strictPort'], {stdio:'ignore'})
let browser
try {
  for (let attempt = 0; ; attempt++) {
    try { if ((await fetch(`${base}/`)).ok) break } catch { /* starting */ }
    assert(attempt < 100, 'Site unavailable')
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})
  const page = await browser.newPage({viewport:{width:390,height:844}})
  const nav = (title, target = page) => target.locator('.library-nav a:visible').filter({ hasText: title }).click()
  const all = async (target = page) => {
    await nav('Outils', target)
    await target.locator('.library-back').click()
    await target.locator('.library-list').waitFor()
  }
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${base}/`, {waitUntil:'networkidle'})
  await checkCobaltHome(page)
  await checkEditorialWeek(browser, base)
  await checkPlanning(browser, base)
  await page.setViewportSize({width:390,height:844})
  const search = page.getByRole('searchbox',{name:'Rechercher un outil',exact:true})
  for (const [query, path] of [['generateur','/generateur-portefeuilles'],['GÉNÉRATEUR','/generateur-portefeuilles'],['recouvrement','/le-dca-de']]) {
    await search.fill(query)
    assert.equal(await page.locator('.workspace-tool-card').count(),1)
    assert((await page.locator('.workspace-tool-card').getAttribute('href')).endsWith(path))
  }
  await search.fill('zzzzzz')
  assert.equal(await page.locator('.workspace-tool-card').count(),0)
  assert.match(await page.getByRole('status').innerText(), /0 outil/)
  await page.getByRole('button',{name:'Effacer',exact:true}).click()
  assert.equal(await page.locator('.workspace-tool-card').count(), HOME_TOOLS.length)
  // Favorites also remain in the catalog.
  const favorite = page.getByRole('button',{name:'Favori : Comparatif courtiers',exact:true})
  await favorite.click()
  await nav('Favoris')
  await page.getByRole('heading',{name:'Favoris',level:1}).waitFor()
  assert.equal(await page.locator('.library-list a[href$="/comparatif-courtiers"]').count(),1)
  await nav('Recherche')
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await favorite.getAttribute('aria-pressed'),'true')
  await favorite.focus()
  await page.keyboard.press('Enter')
  // The application restores focus in requestAnimationFrame after regrouping.
  // Assert the same real focus condition after that render, not before it.
  await expect(favorite).toBeFocused()
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await favorite.getAttribute('aria-pressed'),'false')
  await nav('Planning')
  await page.reload({waitUntil:'networkidle'})
  await expect(page.locator('.home-calendar')).toBeVisible()
  // Roving keyboard tabs: arrows wrap and Home/End select the endpoints.
  await page.getByRole('tab').first().click()
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.getByRole('tab',{selected:true}).getAttribute('id'),'home-tab-6')
  await page.keyboard.press('Home')
  assert.equal(await page.getByRole('tab',{selected:true}).getAttribute('id'),'home-tab-0')
  await page.keyboard.press('End')
  assert.equal(await page.getByRole('tab',{selected:true}).getAttribute('id'),'home-tab-6')
  await page.getByRole('tab',{name:/^Jeudi/}).click()
  await expect(page.getByRole('tabpanel').locator('[data-period="evening"] a')).toHaveAttribute('href', /patrimoine-personnalites$/)
  await page.goto(base + '/banque-tweets?category=Guide%20ETF')
  const categories = page.locator('.tb-chiprow').filter({has:page.getByRole('button',{name:'Toutes catégories',exact:true})})
  await categories.getByRole('button',{name:'Guides pratiques',exact:true}).waitFor()
  assert.equal(await categories.locator('.tb-chip.active').innerText(),'Guides pratiques')
  assert(await page.locator('.tb-tweet').count() > 0)
  assert((await page.locator('.tb-tag-cat').allTextContents()).every(text => text === 'Guides pratiques'))
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await categories.locator('.tb-chip.active').innerText(),'Guides pratiques')
  await categories.getByRole('button',{name:'Toutes catégories',exact:true}).click()
  assert.equal(await categories.locator('.tb-chip.active').innerText(),'Toutes catégories')
  await page.locator('.workspace-identity').click()
  await nav('Planning')
  if ((await page.locator('.home-week h2').innerText()).includes('Semaine B')) await page.getByLabel('Semaine suivante').click()
  await page.getByRole('tab',{name:/^Mardi/}).click()
  await page.getByRole('tabpanel').locator('a[href$="/le-dca-de"]').click()
  await page.getByRole('button',{name:'Le DCA d’un abonné',exact:true}).click()
  await page.getByRole('heading',{name:'Le DCA d’un abonné',level:1,exact:true}).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('mode'),'dca')
  await page.locator('.workspace-identity').click()
  await all()
  assert.equal(await page.locator('.workspace-tool-card').count(), HOME_TOOLS.length)
  await page.locator('.workspace-tool-card[href$="/comparatif-courtiers"]').click()
  await page.getByRole('heading',{name:'Comparatif courtiers',exact:true,level:1}).waitFor()
  await page.locator('.workspace-identity').click()
  await all()
  await nav('Planning')
  await page.reload({waitUntil:'networkidle'})
  await expect(page.locator('.home-calendar')).toBeVisible()
  await mkdir('test-artifacts/cobalt-home',{recursive:true})
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:844})
    await all()
    await page.evaluate(() => scrollTo(0,0))
    await page.screenshot({path:`test-artifacts/cobalt-home/overview-${width}.png`,fullPage:true})
    await page.evaluate(() => scrollTo(0,document.body.scrollHeight))
    for (const selector of ['.library-nav a:first-child:visible','.library-nav a:nth-child(2):visible']) {
      const rect = await page.locator(selector).boundingBox()
      assert(rect.y >= 0 && rect.y + rect.height <= 844, `${width}: sticky controls hidden`)
    }
    // Browser scrolling to a keyboard target must account for the sticky bar.
    const last = page.locator('.workspace-tool-card').last()
    await last.focus()
    await page.keyboard.press('Shift+Tab')
    const target = await page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect()
      return {top:box.top,bottom:box.bottom,dock:document.querySelector('.library-dock').getBoundingClientRect().top || innerHeight,outline:getComputedStyle(document.activeElement).outlineStyle}
    })
    assert(target.top >= 0 && target.bottom <= target.dock, `${width}: focus obscured`)
    assert.notEqual(target.outline,'none',`${width}: keyboard focus invisible`)
    await nav('Planning')
    await page.getByRole('tab',{name:/^Dimanche/}).click()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.evaluate(() => scrollTo(0,0))
    await page.screenshot({path:`test-artifacts/cobalt-home/calendar-${width}.png`,fullPage:true})
  }
  // Enlarged text must grow cards instead of clipping long titles or dates.
  await all()
  await page.setViewportSize({width:320,height:568})
  const large = await page.addStyleTag({content:'.workspace--home .workspace-tool-card h2 {font-size:20px!important} .workspace--home .workspace-publication-day {font-size:15px!important}'})
  assert.deepEqual(await page.locator('.workspace-tool-card').evaluateAll(cards => cards.filter(card => card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth).map(card => card.textContent)),[])
  await large.evaluate(node => node.remove())
  // Denied, corrupt, and stale preference values must never break navigation.
  for (const fixture of ['denied','corrupt','stale']) {
    const context = await browser.newContext()
    await context.addInitScript(kind => {
      if (kind === 'denied') {
        Object.defineProperty(Storage.prototype,'getItem',{value(){throw new DOMException('blocked','SecurityError')}})
        Object.defineProperty(Storage.prototype,'setItem',{value(){throw new DOMException('blocked','QuotaExceededError')}})
      } else {
        localStorage.setItem('epargnant-libre:home-view', kind === 'corrupt' ? '{' : JSON.stringify('unknown'))
        localStorage.setItem('epargnant-libre:home-favorites',kind === 'corrupt' ? '{' : JSON.stringify(['/dilemme','/impact-frais','/simulateur-patrimoine','/comparatif-courtiers','/comparatif-courtiers','/removed']))
      }
    }, fixture)
    const isolated = await context.newPage()
    isolated.on('pageerror', error => errors.push(error.message))
    await isolated.goto(`${base}/`,{waitUntil:'networkidle'})
    await expect(isolated.locator('.home-calendar')).toBeVisible()
    await isolated.getByRole('tab',{name:/^Lundi/}).click()
    await all(isolated)
    await isolated.getByRole('button',{name:'Favori : Comparatif courtiers',exact:true}).click()
    assert.equal(await isolated.locator('.workspace-tool-card').count(), HOME_TOOLS.length)
    await context.close()
  }
  assert.deepEqual(errors,[])
  console.log(`Cobalt home OK: ${base}; registry, seven days, exact hrefs, search, preferences, storage failures, keyboard, sticky controls, four widths and real tools.`)
} finally {
  await browser?.close()
  server?.kill('SIGTERM')
}

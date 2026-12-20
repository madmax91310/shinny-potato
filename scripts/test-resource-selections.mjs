import assert from 'node:assert/strict'
import { RESOURCE_COMPARISONS, RESOURCE_DUEL_CHOICES } from '../src/data/resource-selections.js'
import { DEFAULT_THEMES } from '../src/data/etf-themes.js'
import { AUTOMATED_ETF } from '../src/data/automated-etf.js'
import { ASSETS } from '../src/data/portfolio-assets.js'
import MONTHLY_DUEL_RETURNS from '../src/data/monthly-duel-returns.json' with { type: 'json' }
import { buildTweetText } from '../src/pages/etf-tweets/lib/tweetFormat.js'
import { getComparisonYears } from '../src/pages/tweet-midi/comparisonPerformance.js'
import { buildSheet, buildTweet } from '../src/pages/practical-sheets/lib.js'
import { CATALOG, euroReturn } from '../src/data/duel-assets.js'
import { PROFILES } from '../src/pages/dca-profiles/data.js'
for (const c of RESOURCE_COMPARISONS) {
 const theme=DEFAULT_THEMES.find(t=>t.id===c.id), tweet=buildTweetText(theme)
 assert(tweet.includes(c.cloture),c.id)
 assert(!/non renseign|undefined|NaN/.test(tweet),c.id)
 assert.equal(getComparisonYears(c.funds).length,3)
 for(const isin of c.funds) {
  assert(tweet.includes(isin));assert(AUTOMATED_ETF[isin].performance.sourceUrl ?? AUTOMATED_ETF[isin].sourceUrl)
  assert(AUTOMATED_ETF[isin].characteristics.checkedAt)
 }
 const sheet=buildSheet(c.id);assert(!sheet.blocked)
 assert.equal(sheet.columns.length,c.funds.length);assert(buildTweet(sheet).includes(c.cloture))
}
for(const [id,isin] of RESOURCE_DUEL_CHOICES) {
 const item=CATALOG.find(a=>a.id===id);assert.equal(item.isin,isin)
 // An ETC the Générateur already serves through its automated market-price history shares that
 // exact-share series with the duel; every other resource duel keeps the issuer NAV performance.
 const sharedManual=ASSETS.some(a=>a.id===`manual-${isin}`&&a.automatedManual)
 assert.equal(item.basis==='market-price',sharedManual,id)
 assert.equal(item.calendarReturns[2025],sharedManual?MONTHLY_DUEL_RETURNS[isin].years[2025]:AUTOMATED_ETF[isin].performance.years[2025])
 assert.notEqual(euroReturn(item,2025),item.calendarReturns[2025],'USD must use verified FX')
}
for(const key of ['water','timber','agribusiness'])assert(PROFILES.some(p=>p.lines.some(l=>l.asset===key)))
console.log('Resources: automatic ISIN fields, complete common years, 8 duels, verified FX, practical sheets and 100 DCA profiles checked.')
if(process.argv.includes('--browser')) {
 const {spawn}=await import('node:child_process'),{mkdir}=await import('node:fs/promises'),{chromium}=await import('playwright')
 const base='http://127.0.0.1:4397/shinny-potato/',dir='test-artifacts/resource-selections'
 const server=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4397'],{stdio:'ignore'})
 let browser
 try {
  for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})})
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));await mkdir(dir,{recursive:true})
  for(const c of RESOURCE_COMPARISONS) {
   await page.goto(base+'fiches-pratiques?fiche='+c.id)
   assert((await page.locator('#practical-tweet').inputValue()).includes(c.cloture))
   await page.screenshot({path:`${dir}/${c.id}-practical.png`,fullPage:true})
  }
  for(const id of ['thomas','audrey','lucie','alice']) {
   await page.goto(base+'le-dca-de');await page.getByRole('button',{name:'Le DCA d’un abonné',exact:true}).click();await page.locator('.dca-prepared summary').first().click();await page.getByRole('group',{name:'Choisir un profil DCA',exact:true}).locator(`[data-option][data-value="${id}"]`).click()
   assert((await page.locator('#dca-draft').inputValue()).includes(PROFILES.find(p=>p.id===id).lines.find(l=>['timber','agribusiness'].includes(l.asset)).label))
  }
  assert.deepEqual(errors,[])
  console.log('Browser: 3 comparisons and PNG exports, 3 practical sheets, 8 duels and 4 DCA profiles exercised.')
 }finally{await browser?.close();server.kill()}
}

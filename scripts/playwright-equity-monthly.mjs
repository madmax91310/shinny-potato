import {choose} from './card-selection.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { ASSETS } from '../src/data/market-history.js'
import {getValidYearsBackOptions} from '../src/pages/tweet-midi/data/marketHistory.js'
const port=4359,base=`http://127.0.0.1:${port}/shinny-potato`
const ids=JSON.parse(readFileSync('scripts/monthly-automation.json')).series.filter(s=>s.consumerScope==='equity').map(s=>s.id)
const samples={roche:'CHF','rolls-royce':'GBp',catl:'¥','hdfc-bank':'₹',dbs:'$',xiaomi:'$',keyence:'¥',netflix:'$',rheinmetall:'€',walmart:'$',airbus:'€',samsung:'₩','sk-hynix':'₩',thales:'€',tsmc:'$',novartis:'CHF','novo-nordisk':'kr',nintendo:'¥',tencent:'$'}
const server=spawn('node',['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port)],{stdio:'ignore'})
let browser
try {
  for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})})
  const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message))
  for (const route of ['calculateur-investissement','il-y-a-x-ans','performance-depuis']) {
    await page.goto(`${base}/${route}`,{waitUntil:'networkidle'})
    await page.evaluate(()=>{window.__painted=[];const original=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__painted.push(String(text));return original.call(this,text,...args)}})
    const picker=route==='calculateur-investissement'?page.getByRole('group',{name:'Choisir un actif',exact:true}):page.locator('#subject-select')
    await picker.waitFor()
    if (route === 'calculateur-investissement') {
      const currency = page.getByRole('group',{name:'Devise de l’investissement',exact:true})
      assert.equal(await currency.getAttribute('data-value'),'EUR')
      await choose(picker, Object.keys(samples).find(id => samples[id] !== '€'))
      const capital = await page.locator('.ic-hero-number').innerText()
      assert.match(capital, /€/)
      await page.evaluate(()=>{window.__painted=[]})
      await page.getByRole('tab',{name:'Image',exact:true}).click()
      await page.locator('.publication-image-stage img').waitFor({state:'visible',timeout:60000})
      assert(await page.evaluate(value=>window.__painted.includes(value),capital),'Default EUR capital on exported image')
      await page.getByRole('tab',{name:'Texte',exact:true}).click()
      await choose(currency, 'native')
    }
    const more=picker.getByRole('button',{name:/^Afficher davantage/})
    while(await more.count()) await more.click()
    for(const id of ids) assert.equal(await picker.locator(`[data-option][data-value="${id}"]`).count(),route==='il-y-a-x-ans'&&!getValidYearsBackOptions(id,new Date()).length?0:1,`${route}: ${id} qualified availability`)
    for(const [id,symbol] of Object.entries(samples)) {
      if(route==='il-y-a-x-ans'&&!getValidYearsBackOptions(id,new Date()).length)continue
      console.log(`Checking ${route}/${id}`)
      await choose(picker,id)
      if(route!=='calculateur-investissement') {
        await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
        // The text disambiguates CNY/JPY, HKD/SGD, etc. The PNG keeps its original narrow symbol.
        const currency = ASSETS[id].currency
        const textUnit = ['EUR','USD'].includes(currency) ? symbol : currency
        await page.waitForFunction(({label,symbol})=>{
          const text=document.querySelector('pre')?.textContent??''
          return text.includes(label)&&(!symbol||text.includes(symbol))
        },{label:ASSETS[id].label,symbol:route==='il-y-a-x-ans'?textUnit:null})
        // Selected histories load asynchronously; wait for the generated text before checking its currency.
        await page.waitForFunction(()=>Boolean(document.querySelector('pre')?.textContent.trim()),{},{timeout:60000})
        const post=await page.locator('pre').innerText()
        assert(!/NaN|undefined|\[à saisir\]/.test(post),post)
        if(route==='il-y-a-x-ans') assert(post.includes('\u00a0'+textUnit),`${id}: currency in text`)
      } else {
        assert(!(await page.locator('body').innerText()).includes('NaN'))
        assert((await page.locator('.ic-current-level').innerText()).includes(symbol),`${id}: currency in current level`)
      }
      await page.evaluate(()=>{window.__painted=[]})
      await page.getByRole('tab',{name:'Image',exact:true}).click()
      await page.locator('.publication-image-stage img').waitFor({state:'visible',timeout:60000})
      assert((await page.locator('.publication-image-stage img').getAttribute('src')).startsWith('data:image/png'))
      if(route!=='performance-depuis') assert(await page.evaluate(symbol=>window.__painted.some(t=>t.includes(symbol)),symbol),`${route}/${id}: currency on exported image`)
      await page.getByRole('tab',{name:'Texte',exact:true}).click()
    }
    if(route==='il-y-a-x-ans')for(const id of ids.filter(id=>!getValidYearsBackOptions(id,new Date()).length)){
      assert(ASSETS[id].anniversaryExclusionReason,`${id}: financial reason required`)
      await page.goto(`${base}/${route}?asset=${id}`,{waitUntil:'networkidle'})
      assert.equal(await page.getByRole('alert').innerText(),ASSETS[id].anniversaryExclusionReason)
      assert.equal(await page.locator('.publication-image-stage img').count(),0)
    }
    await page.setViewportSize({width:390,height:844})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${route}: mobile overflow`)
    await page.setViewportSize({width:1280,height:900})
  }
  assert.deepEqual(errors,[])
  console.log(`Browser: ${ids.length} equities checked against qualified availability in all 3 tools; sample PNGs and explicit price-window refusals, all quote currencies and mobile verified.`)
} finally {await browser?.close();server.kill()}

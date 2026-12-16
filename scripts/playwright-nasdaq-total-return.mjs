import {choose} from './card-selection.mjs'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import records from '../src/data/automated-monthly.json' with {type:'json'}
import fx from '../src/data/monthly-fx.json' with {type:'json'}
import { resolveAnniversaryLevel } from '../src/data/anniversary-levels.js'
import { readFileSync } from 'node:fs'
import { START_YEAR, LAST_YEAR, years, rows, totals as EXPECTED, hasOfficialEur } from './world-expectations.mjs'
const parsePct = text => Number(text.replace(/[\s  ]/g, '').replace('−', '-').replace(',', '.'))
const periodTotal = tweet => tweet.match(/Sur toute la période : ([+−-][\d\s  ,]+) %/)
const yearRow = (tweet, year) => tweet.match(new RegExp(`${year} : ([+−-][\\d\\s\\u00a0\\u202f,]+) %`))
const port=4359,base=process.env.TEST_BASE_URL || `http://127.0.0.1:${port}/shinny-potato`
const server=process.env.TEST_BASE_URL ? null : spawn('node',['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port)],{stdio:'ignore'})
let browser
try {
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=process.argv.includes('--webkit') ? await webkit.launch({executablePath:webkit.executablePath()}) : await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})})
 const page=await browser.newPage()
  if (process.env.REHEARSAL_UTC) await page.clock.setFixedTime(new Date(process.env.REHEARSAL_UTC))
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedText=text}}}))
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 for(const route of ['performance-depuis','calculateur-investissement','il-y-a-x-ans']){
  await page.goto(`${base}/${route}?asset=nasdaq100`,{waitUntil:'networkidle'})
  await choose(route==='calculateur-investissement'?page.getByRole('group',{name:'Choisir un actif',exact:true}):page.locator('#subject-select'),'nasdaq100')
  if(route==='calculateur-investissement' && !fx.months[records.nasdaq100.periodEnd]){
   const refusal=await page.locator('[aria-label="Résultat de la simulation"]').innerText()
   assert.match(refusal,/Change incomplet.*USD/)
   assert.equal(await page.getByRole('button',{name:/Copier le texte du post/}).count(),0)
   await choose(page.getByRole('group',{name:'Devise de l’investissement',exact:true}),'native')
  }
  if(route!=='calculateur-investissement')await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
  if(route==='il-y-a-x-ans' && !resolveAnniversaryLevel('nasdaq100','')){
   assert.match(await page.locator('pre').innerText(),/indisponible ou trop ancienne/)
   assert(await page.getByRole('button',{name:/Renseigne.*pour copier/}).isDisabled({timeout:3000}))
   await page.locator('#niveau-actuel').fill('25000')
  }
  const text=await page.locator(route==='calculateur-investissement' ? '[aria-label="Résultat de la simulation"]' : 'pre').innerText()
  assert.match(text,/dividendes bruts réinvestis/)
  assert(!/hors dividendes|NaN|undefined/.test(text),text)
  await page.evaluate(()=>{window.__painted=[];const original=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__painted.push(String(text));return original.call(this,text,...args)}})
  await page.getByRole('tab',{name:'Image',exact:true}).click()
  await page.locator('.publication-image-stage img').waitFor({state:'visible',timeout:60000})
  assert((await page.locator('.publication-image-stage img').getAttribute('src')).startsWith('data:image/png'))
  assert(!await page.evaluate(()=>window.__painted.some(t=>/hors dividendes/.test(t))))
  await page.setViewportSize({width:390,height:844})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.setViewportSize({width:1280,height:900})
  console.log(`${route}: Nasdaq Total Return text, PNG and mobile verified`)
 }
 // Currency selection updates the same actual period in text and PNG, including mobile.
 if(process.argv.includes('--mobile')) await page.setViewportSize({width:390,height:844})
 await page.goto(`${base}/performance-depuis?asset=msciWorld`,{waitUntil:'networkidle'})
 await page.locator(`#secondary-select [data-option][data-value="${START_YEAR}"]`).click()
 await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
 let previousImage
 for(const [currency,label] of [['USD','Dollars (USD)'],['EUR','Euros (EUR)']]) {
  if(EXPECTED[currency]===null){
   const option=page.getByRole('button',{name:label,exact:true})
   if(await option.count()) assert(await option.isDisabled())
   assert.doesNotMatch(await page.locator('pre').innerText(),/Gross Return · EUR/)
   continue
  }
  await page.getByRole('button',{name:label,exact:true}).click()
  assert.equal(await page.getByRole('button',{name:label,exact:true}).getAttribute('aria-pressed'),'true')
  const tweet=await page.locator('pre').innerText()
  assert(tweet.includes(`entre ${START_YEAR} et ${LAST_YEAR}`),tweet)
  assert(tweet.includes(`Gross Return · ${currency} · dividendes bruts réinvestis`),tweet)
  assert.deepEqual([...tweet.matchAll(/(\d{4}) : /g)].map(m=>Number(m[1])),years)
  const labels=years.map((year,i)=>{
   const match=yearRow(tweet,year)
   assert(match && Math.abs(parsePct(match[1])-rows[currency][i])<0.051,`${currency} ${year}: ${tweet}`)
   return match[1]+' %'
  })
  await page.getByRole('button',{name:/Copier le texte|Copié/}).first().click()
  assert.equal(await page.evaluate(()=>window.copiedText),tweet)
  const totalMatch=periodTotal(tweet)
  assert(totalMatch,tweet)
  const total=`${totalMatch[1]} %`
  assert(Math.abs(parsePct(totalMatch[1])-EXPECTED[currency])<0.051,`${currency}: ${total} vs ${EXPECTED[currency]}`)
  if(currency==='EUR'){
   if(hasOfficialEur){
    assert.match(tweet,/série officielle/);assert.doesNotMatch(tweet,/conversion BCE/)
    const last=yearRow(tweet,LAST_YEAR);assert(last,tweet)
    assert(Math.abs(parsePct(last[1])-rows.EUR.at(-1))<0.051,`${LAST_YEAR}: ${last[1]} vs ${rows.EUR.at(-1)}`)
   } else assert.match(tweet,/conversion BCE/)
  }
  await page.evaluate(()=>{window.__currencyPaint=[];const original=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__currencyPaint.push(String(text));return original.call(this,text,...args)}})
  if(process.argv.includes('--mobile')) await page.getByRole('button',{name:'Aperçu',exact:true}).click()
  await page.getByRole('tab',{name:'Image',exact:true}).click()
  await page.locator('.publication-image-stage img').waitFor({state:'visible',timeout:60000})
  const image=await page.locator('.publication-image-stage img').getAttribute('src')
  assert.notEqual(image,previousImage)
  previousImage=image
  assert(await page.evaluate(currency=>window.__currencyPaint.some(label=>label.endsWith(`EN ${currency}`)),currency))
  assert(await page.evaluate(total=>window.__currencyPaint.includes(total),total))
  const painted=await page.evaluate(()=>window.__currencyPaint)
  for(const [i,year] of years.entries()) {
   const index=painted.lastIndexOf(String(year))
   assert(index>=0 && painted[index+1]===labels[i], JSON.stringify(painted))
  }
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Télécharger l’image PNG/}).click()])
  const bytes=readFileSync(await download.path())
  assert.equal(bytes.toString('base64')===image.split(',')[1],true)
  const size=await page.evaluate(async url=>{
   const img=new Image()
   img.src=url
   await img.decode()
   return [img.naturalWidth,img.naturalHeight]
  },'data:image/png;base64,'+bytes.toString('base64'))
  assert(size[0]===1600 && size[1]>=1600)
  if(process.env.CAPTURE_DIR) await download.saveAs(`${process.env.CAPTURE_DIR}/${currency}.png`)
  console.log({currency,total,size})
  await page.getByRole('tab',{name:'Texte',exact:true}).click()
  if(process.argv.includes('--mobile')) await page.getByRole('button',{name:'Réglages',exact:true}).click()
 }
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 // Fresh selection after currency switches, then a direct refused deep link.
 await page.setViewportSize({width:1280,height:900})
 const usd=page.getByRole('button',{name:'Dollars (USD)',exact:true})
 if(EXPECTED.EUR!==null){
  await usd.click()
  await page.getByRole('button',{name:'Euros (EUR)',exact:true}).click()
  await usd.click()
  assert.match(await page.locator('pre').innerText(),/Gross Return · USD/)
 }
 await choose(page.locator('#secondary-select'),String(LAST_YEAR))
 await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
 const single=await page.locator('pre').innerText()
 assert(single.includes(`en ${LAST_YEAR} 👇`),single)
 assert.deepEqual([...single.matchAll(/(\d{4}) : /g)].map(m=>Number(m[1])),[LAST_YEAR])
 await page.goto(`${base}/performance-depuis?asset=unknown-calendar`,{waitUntil:'networkidle'})
 await page.getByText(/Aucun calendrier annuel qualifié/).waitFor()
 assert.equal(await page.locator('pre,.publication-image-stage img').count(),0)
 assert.equal(await page.getByRole('button',{name:/Télécharger l’image PNG|Copier le texte/}).count(),0)
 await page.goBack({waitUntil:'networkidle'})
 await choose(page.locator('#secondary-select'),String(START_YEAR))
 await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
 assert((await page.locator('pre').innerText()).includes(`entre ${START_YEAR} et ${LAST_YEAR}`))
 console.log('MSCI World: EUR/USD controls, exact periods, converted cumulative returns, PNG and mobile verified')
 assert.deepEqual(errors,[])
} finally {await browser?.close();server?.kill()}

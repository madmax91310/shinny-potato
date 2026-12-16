import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {choose} from './card-selection.mjs'
import {getFicheLexiqueText} from '../src/pages/tweet-midi/data/ficheLexique.js'
import {brokerTariffCopy, BROKER_TARIFFS} from '../src/data/broker-tariffs.js'
import {brokerDuel} from '../src/pages/broker-comparator/duelText.js'
const base='http://127.0.0.1:4311/shinny-potato'
const server=spawn('node',['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4311','--strictPort'],{stdio:'pipe'})
let serverOutput=''
server.stdout.on('data',chunk=>{serverOutput+=chunk})
server.stderr.on('data',chunk=>{serverOutput+=chunk})
let browser
try {
 const deadline=Date.now()+30000
 for (;;) {
  try {if((await fetch(base+'/')).ok) break} catch {}
  if(Date.now()>deadline) throw new Error('Preview server unavailable: '+serverOutput)
  await new Promise(resolve=>setTimeout(resolve,250))
 }
 browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})
 const page=await browser.newPage()
 await page.goto(base+'/fiche-lexique')
 for(const id of ['pea','cto','ldds','assurance-vie','flat-tax','per','pee-perco','lmnp','rendement-locatif','plus-value-immobiliere']) {
  await choose(page.locator('#subject-select'), id)
  await page.getByRole('button',{name:'🔄 Générer',exact:true}).click()
  const expected=getFicheLexiqueText(id)
  await page.waitForFunction(expected=>Array.from(document.querySelectorAll('pre')).some(e=>e.textContent.trim()===expected.trim()),expected)
 }
 await page.goto(base+'/comparatif-courtiers')
 await page.locator('.bc-broker-select input:checked').first().waitFor({state:'attached'})
 for (const id of Object.keys(BROKER_TARIFFS)) {
  const selected=await page.locator('.bc-broker-select input:checked').evaluateAll(inputs=>inputs.map(input=>input.id))
  for(const checkbox of selected)await page.locator('#'+checkbox).uncheck()
  const other=id==='tr'?'xtb':'tr'
  await page.locator('#chk-'+id).check()
  await page.locator('#chk-'+other).check()
  const {text,blocks}=brokerDuel([id,other])
  const tweet=page.locator('.bc-tweet-textarea')
  assert.equal(await tweet.inputValue(),text)
  const key={tr:'minimum',xtb:'threshold',fortuneo:'threshold',saxo:'minimum',caidf:'small',bd:'fee0',ibkr:'fixedMinimum',bourso:'minimum'}[id]
  const price=BROKER_TARIFFS[id].values[key].toLocaleString('fr-FR').replaceAll('\u202f',' ')
  assert((await tweet.inputValue()).split('🇫🇷 ')[1].split('\n\n')[2].includes(price))
  assert.equal(await page.locator('.bc-scope .workspace-actions button').first().isDisabled(),blocks.length>0)
  assert(await page.locator('.bc-resume').filter({hasText:brokerTariffCopy(id).resume}).count())
 }
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('Browser: ten fiscal sheets, recalculated examples, eight broker tables/tweets and mobile OK')
} finally {await browser?.close();server.kill()}

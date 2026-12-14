import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {AUTOMATED_ETF} from '../src/data/automated-etf.js'
import policy from '../src/data/freshness-policy.json' with {type:'json'}

const base=process.env.AUDIT_BASE ?? 'http://127.0.0.1:4173/shinny-potato'
assert.equal(new URL(base).hostname,'127.0.0.1')
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  for (const width of [1366,390]) {
  const context=await browser.newContext({permissions:['clipboard-read','clipboard-write'],isMobile:width===390,hasTouch:width===390,viewport:{width,height:990}})
  for(const [isin,field,key] of [['IE00BKLF1R75','aum','etf.default'],['IE00BZ048462','aum','etf.default']]){
    const proof=AUTOMATED_ETF[isin][field],window=policy.fields[key]
    const end=Math.min(Date.parse(proof.checkedAt)+(window.checkDays+1)*86400000,Date.parse(proof.asOf)+(window.dataDays+1)*86400000)
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.clock.setFixedTime(new Date(end-1))
    const url=base+'/fiches-etf?isin='+isin
    await page.goto(url,{waitUntil:'networkidle'})
    async function showPreview() {
      const button=page.getByRole('button',{name:'Aperçu',exact:true})
      if(await button.isVisible())await button.click()
    }
    await showPreview()
    const card=page.locator('.es-card')
    // On the new sheets a later issuer check may itself be in the future
    // at this replay date. Verify the closed gate rather than backdating it.
    await page.locator('.es-card, .tool-preview [role=alert]').first().waitFor()
    if(await card.isVisible()){
      await card.locator('summary').click()
      assert.match(await card.innerText(),/Encours : (Fonds|Part) au/)
      await page.getByRole('tab',{name:'Image',exact:true}).click()
      await page.getByRole('button',{name:'Agrandir l’image'}).click()
      await page.locator('dialog.publication-zoom').first().waitFor()
    } else {
      assert(await page.getByRole('button',{name:/Copier le texte/}).isDisabled())
    }
    await page.clock.setFixedTime(new Date(end))
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await page.locator('dialog.publication-zoom').first().waitFor({state:'hidden'})
    await showPreview()
    const notice=card.getByText(/Encours non vérifiable/)
    await notice.waitFor()
    await card.locator('summary').click()
    for(const reload of [false,true]){
      if(reload){
        await page.clock.setFixedTime(new Date(end+1))
        await page.reload({waitUntil:'networkidle'})
        await showPreview()
        await card.locator('summary').click()
        await notice.waitFor()
      }
      const text=await card.innerText()
      assert.doesNotMatch(text,/Encours : (Fonds|Part) au/)
      assert(text.includes(isin))
      if(isin==='IE00BZ048462')assert(text.includes('2025'))
      await page.getByRole('button',{name:/Copier le texte/}).click()
      const copied=await page.evaluate(()=>navigator.clipboard.readText())
      assert(copied.trim()=== (await card.locator('.es-post-text').innerText()).trim() && !copied.includes('undefined'))
      if(field==='aum')assert.doesNotMatch(copied,/140[.,]39|140385728/)
      const pending=page.waitForEvent('download')
      await page.getByRole('button',{name:/Télécharger l’image/}).first().click()
      const download=await pending
      assert.equal(await download.failure(),null)
      const png=await (await import('node:fs/promises')).readFile(await download.path())
      assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
      assert(png.length>10000)
      if(process.env.PROOF_DIR)await download.saveAs(process.env.PROOF_DIR+'/'+isin+'-'+width+'-'+reload+'.png')
      console.log(width,isin,reload?'reload':'open','copy and PNG',download.suggestedFilename())
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  await context.close()
  }
} finally { await browser.close() }

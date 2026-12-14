import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// Run against a local, Vite server only. All mutations die with the browser context.
const base='http://localhost:'+Number(process.env.ETF_DEV_PORT || 5173)+'/shinny-potato/'
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  const page=await browser.newPage({permissions:['clipboard-write','clipboard-read']})
  await page.addInitScript(()=>{
    const paint=CanvasRenderingContext2D.prototype.fillText
    window.labels=[]
    CanvasRenderingContext2D.prototype.fillText=function(t,...args){
      if(this.canvas.width===1080) window.labels.push(t)
      return paint.call(this,t,...args)
    }
  })
  await page.goto(base+'fiches-etf?isin=FR0013412012')
  await page.locator('.es-card').waitFor()
  const ids=await page.evaluate(async()=>{
    const {ETFS,loadSheetRecord}=await import('/shinny-potato/src/pages/etf-sheets/records.js')
    const get=isin=>ETFS.find(e=>e.isin===isin)
    const e=get('IE00B3XXRP09'),world=get('FR001400U5Q4')
    const {publication:d}=await loadSheetRecord(e.id)
    e.ter='0,37%'
    d.fee=.37
    d.periods.USD.values=[1.23,-4.56,0]
    d.performance.values[d.performance.values.findIndex(Number.isFinite)]=12.34
    const old=await loadSheetRecord(world.id)
    old.publication.periods.EUR.asOf='2000-01-31'
    return [e.id,world.id]
  })
  const select=async(isin,id)=>{
    await page.getByRole('searchbox',{name:'Rechercher : Choisir un ETF'}).fill(isin)
    await page.locator('[data-asset-id="'+id+'"]').click()
  }
  await select('IE00B3XXRP09',ids[0])
  const copy=page.getByRole('button',{name:/Copier le texte|Copié !/})
  const save=page.getByRole('button',{name:'Télécharger l’image',exact:true})
  await copy.click()
  const text=await page.evaluate(()=>navigator.clipboard.readText())
  assert(text.includes('0,37 %') && text.includes('+12,34 %') && !text.includes('−4,56 %'))
  const [file]=await Promise.all([page.waitForEvent('download'),save.click()])
  assert.equal(await file.failure(),null)
  const labels=await page.evaluate(()=>window.labels.map(x=>x.replace(/\s/g,'')))
  for(const s of ['0,37%','+1,23%','−4,56%','0,00%']) assert(labels.includes(s),s)
  await select('FR001400U5Q4',ids[1])
  await page.locator('.tool-preview [role=alert]').waitFor()
  assert(await copy.isDisabled() && await save.isDisabled())
  console.log('Isolated fee, annual and rolling changes reached the clipboard and PNG. Stale source disabled both actions.')
  // Simulate a suspended tab. No timer or focus event between expiry and click.
  const day=Date.now()
  for (const action of [copy,save]) {
    await page.clock.setFixedTime(new Date(day))
    await page.reload({waitUntil:'networkidle'})
    await page.locator('.es-post-text').waitFor()
    await page.evaluate(()=>navigator.clipboard.writeText('avant expiration'))
    const downloads=[]
    const record=file=>downloads.push(file)
    page.on('download',record)
    await page.clock.setFixedTime(new Date(day+100*86400000))
    await action.click()
    await page.locator('.tool-preview [role=alert]').waitFor()
    assert(await copy.isDisabled() && await save.isDisabled())
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'avant expiration')
    await page.clock.setFixedTime(new Date(day))
    await page.reload({waitUntil:'networkidle'})
    await copy.click()
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await page.locator('.es-post-text').textContent())
    const [download]=await Promise.all([page.waitForEvent('download'),save.click()])
    assert.equal(await download.failure(),null)
    assert.equal(downloads.length,1)
    page.off('download',record)
  }
} finally { await browser.close() }

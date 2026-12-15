import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PRESENTATION_ACTORS, applyActorOffer } from '../src/data/presentation-actors.js'
import { SCPI } from '../src/data/scpi.js'
import { INSURANCE } from '../src/data/insurance.js'
import { presentationImageModel, presentationReliefModel } from '../src/pages/presentation-shared/image-model.js'

const base='http://127.0.0.1:4334/shinny-potato'
const server=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4334','--strictPort'],{stdio:'ignore'})
let browser
const output='test-artifacts/presentation-images'
try {
  await mkdir(output,{recursive:true})
  for(let i=0;;i++) {try {if((await fetch(`${base}/`)).ok)break} catch{/* starting */} assert(i<100);await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(`${base}/presentation-scpi`,{waitUntil:'networkidle'})
  for(const [kind,records] of [['scpi',SCPI],['insurance',INSURANCE],['actor',PRESENTATION_ACTORS.flatMap(record=>record.offers.map(offer=>applyActorOffer(record,offer.id)))]]) {
    for(const record of records) {
      const result=await page.evaluate(async({record,kind})=>{
        const {renderPresentationImage}=await import('/shinny-potato/src/pages/presentation-shared/imageExport.js')
        const original=CanvasRenderingContext2D.prototype.fillText,calls=[]
        CanvasRenderingContext2D.prototype.fillText=function(value,x,y,...rest){
          if(this.canvas.width===1600){const m=this.measureText(value);let left=x;if(this.textAlign==='center')left-=m.width/2;else if(this.textAlign==='right')left-=m.width;calls.push({value,font:this.font,left,right:left+m.width,top:y,bottom:y+m.actualBoundingBoxDescent})}
          return original.call(this,value,x,y,...rest)
        }
        try {const canvas=await renderPresentationImage(record,kind);return {width:canvas.width,height:canvas.height,calls,url:canvas.toDataURL('image/png')}} finally {CanvasRenderingContext2D.prototype.fillText=original}
      },{record,kind})
      assert.equal(result.width,1600)
      for(const c of result.calls)assert(c.left>=55 && c.right<=1545 && c.top>=45 && c.bottom<result.height-15,`${record.id}: overflowing text ${c.value}`)
      for(const c of result.calls.filter(c=>/^[≤>]?[ \d ,]+(?:%|€)/.test(c.value)))assert(parseFloat(c.font.match(/([\d.]+)px/)[1])>=56,`${record.id}: figures too small ${c.value}`)
      // Check the actual row boundaries of each layout, including long sector labels.
      const labelTop=kind==='scpi'?831:kind==='insurance'?712:797
      const qualifierTop=kind==='scpi'?887:kind==='insurance'?793:875
      const footerTop=kind==='scpi'||kind==='insurance'?940:952, metricTop=kind==='insurance'?608:640
      for(const c of result.calls.filter(c=>c.top>=metricTop && c.top<labelTop)) assert(c.bottom<labelTop,`${record.id}: metric value overlaps label`)
      for(const c of result.calls.filter(c=>c.top>=labelTop && c.top<qualifierTop)) assert(c.bottom<(kind==='scpi'&&c.top===831&&c.left>550?footerTop:qualifierTop),`${record.id}: metric label overlaps conditions`)
      for(const c of result.calls.filter(c=>c.top>=qualifierTop && c.top<footerTop)) assert(c.bottom<footerTop,`${record.id}: conditions overlap footer`)
      const copy=result.calls.map(c=>c.value).join(' ').replace(/\s+/g,' ')
      assert.equal(copy.split('Épargnant Libre').length-1,1)
      assert(!copy.includes('Détail dans le texte'))
      assert.equal(result.height,1000)
      if(kind==='scpi') {
        assert(!copy.includes('Je te fais les présentations'))
        assert(!copy.includes('Prix au') && !copy.includes('Minimum initial'))
        const signature=result.calls.find(c=>c.value==='Épargnant Libre')
        assert(Math.abs((signature.left+signature.right)/2-800)<1)
        const top=[...record.snapshot.sectors].sort((a,b)=>b.value-a.value)[0]
        assert(copy.includes(top.label) && copy.includes(String(top.value).replace('.',',')))
      }
      const model=presentationReliefModel(record,kind)
      assert.equal(model.highlights.length,3)
      for(const r of model.highlights) {
        assert(copy.includes(r.label.replace(/\s+/g,' ')))
        assert(copy.includes(r.value.replace(/\s+/g,' ')),`${record.id}: missing key figure ${r.value}`)
      }
      assert(copy.includes(model.qualifier.replace(/\s+/g,' ')),`${record.id}: missing conditions`)
      if(record.id==='placement-direct-vie')assert(copy.includes('1,9 à 3,45 %') && copy.includes('selon la part'))
      await writeFile(`${output}/${record.id}.png`,Buffer.from(result.url.split(',')[1],'base64'))
      console.log(`${record.id}: ${result.width}×${result.height}, conditions and bounds OK`)
    }
    if(kind==='actor')continue
    const route=kind==='scpi'?'presentation-scpi':'presentation-assurance-vie'
    const draft=kind==='scpi'?'#scpi-draft':'#insurance-draft'
    await page.goto(`${base}/${route}`,{waitUntil:'networkidle'})
    await page.locator(draft).fill('Mon texte conservé')
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    let img=page.getByRole('img',{name:`Visuel de ${records[0].name}`,exact:true})
    await img.waitFor()
    const imageUrl=await img.getAttribute('src')
    const pending=page.waitForEvent('download')
    await page.getByRole('button',{name:'Télécharger l’image',exact:true}).click()
    const download=await pending
    assert.equal(download.suggestedFilename(),`${records[0].id}-epargnant-libre.png`)
    assert.deepEqual(await readFile(await download.path()),Buffer.from(imageUrl.split(',')[1],'base64'))
    await page.getByRole('tab',{name:'Texte',exact:true}).click()
    assert.equal(await page.locator(draft).inputValue(),'Mon texte conservé')
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    await page.getByRole('button',{name:records.at(-1).name,exact:true}).click()
    img=page.getByRole('img',{name:`Visuel de ${records.at(-1).name}`,exact:true})
    await img.waitFor()
    assert.notEqual(await img.getAttribute('src'),imageUrl)
    for(const width of [320,390]) {
      await page.setViewportSize({width,height:844})
      await page.getByRole('button',{name:'Aperçu',exact:true}).click()
      await img.waitFor({state:'visible'})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.screenshot({path:`${output}/${kind}-${width}.png`,fullPage:true})
      await page.getByRole('button',{name:'Réglages',exact:true}).click()
    }
    await page.setViewportSize({width:1440,height:1000})
    await page.screenshot({path:`${output}/${kind}-desktop.png`,fullPage:true})
  }
  const awaiting=structuredClone(INSURANCE.at(-1))
  awaiting.euroFunds[0].publication={latestPublishedYear:2025,expectedYear:2026,awaitingPublication:true}
  const waitingNotes=presentationImageModel(awaiting,'insurance').sections.flatMap(s=>s.notes ?? []).join(' ')
  assert(waitingNotes.includes('Dernier exercice publié : 2025') && waitingNotes.includes('chiffres 2026 restent en attente'))
  const expired=structuredClone(INSURANCE.find(r=>r.id==='linxea-vie'))
  const netissima=expired.euroFunds.find(f=>f.name==='Netissima')
  netissima.accessValidUntil='2000-12-31'
  const expiredNotes=presentationImageModel(expired,'insurance').sections.find(s=>s.title==='Netissima').notes.join(' ')
  assert(expiredNotes.includes('Conditions d’accès échues'))
  assert(!expiredNotes.includes('Jusqu’à 100 %') && !expiredNotes.includes('sans quota'))
  // A modified observation must alter the exported facts rather than decorative artwork.
  const changed=structuredClone(SCPI[0]);changed.price.value=1234
  assert(presentationImageModel(changed,'scpi').sections.flatMap(s=>s.columns ?? []).flatMap(c=>c.rows).some(r=>r.value.includes('1 234')))
  const originalModel=presentationReliefModel(SCPI[0],'scpi')
  const changedModel=presentationReliefModel(changed,'scpi')
  assert.notEqual(originalModel.highlights[1].value,changedModel.highlights[1].value)
  assert.equal(new Set([...SCPI,...INSURANCE].map(r=>presentationReliefModel(r,SCPI.includes(r)?'scpi':'insurance').brand.color)).size,SCPI.length + INSURANCE.length)
  // Asset failure must give a visible error and a later export must be able to retry.
  const failurePage=await browser.newPage()
  await failurePage.route('**/asset-art/presentation-logos/iroko-zen.svg',route=>route.abort())
  await failurePage.goto(`${base}/presentation-scpi`,{waitUntil:'networkidle'})
  await failurePage.getByRole('tab',{name:'Image',exact:true}).click()
  await failurePage.getByRole('alert').filter({hasText:'Logo indisponible'}).waitFor()
  await failurePage.unroute('**/asset-art/presentation-logos/iroko-zen.svg')
  const retry=failurePage.waitForEvent('download')
  await failurePage.getByRole('button',{name:'Télécharger l’image',exact:true}).click()
  await retry
  assert.deepEqual(errors,[])
  console.log('Presentation images: summary facts and conditions, text bounds, identical preview/download, selection, mobile and asset retry OK.')
} finally {await browser?.close();server.kill('SIGTERM')}

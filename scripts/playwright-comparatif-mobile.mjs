import { chromium, firefox, webkit } from 'playwright'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, appendFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { themes } from '../src/pages/tweet-midi/formats/comparatif/catalogue.js'
import { publication, comparison } from '../src/pages/tweet-midi/formats/comparatif/model.js'

const url = process.env.BASE ?? 'http://127.0.0.1:4173/shinny-potato/comparatif-etf'
const name = process.argv[2] ?? 'chromium'
const all = process.argv.includes('--all')
const chrome = name==='chromium'
const out = process.env.OUT ?? 'test-artifacts/comparatif'
mkdirSync(out,{recursive:true})
const browser = await ({chromium,firefox,webkit})[name].launch(chrome?{executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox']}:{})
const page = await browser.newPage({viewport:{width:1366,height:900},permissions:chrome?['clipboard-read','clipboard-write']:[]})
page.setDefaultTimeout(25000)
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
await page.addInitScript(()=>{
  const words = new WeakMap()
  const proto = CanvasRenderingContext2D.prototype, fill = proto.fillText
  proto.fillText = function(text,x,y,...args) {
    if(this.canvas.width===1080 && this.canvas.height===1350) {
      const list = words.get(this)??[]
      words.set(this,list)
      const m = this.measureText(text)
      if (x-m.actualBoundingBoxLeft<0 || x+m.actualBoundingBoxRight>1080 || y-m.actualBoundingBoxAscent<0 || y+m.actualBoundingBoxDescent>1350)
        throw Error('Débordement '+text)
      list.push(text)
      window.drawn = list
    }
    return fill.call(this,text,x,y,...args)
  }
})
const $=s=>page.locator(s).first()
const act=async label=>page.getByRole('button',{name:label,exact:true}).first().click()
const fast=(selector)=>page.evaluate(sel=>{const el=document.querySelector(sel); if (!el || el.disabled) throw Error(sel); el.click()},selector)
const choice=async label=>page.evaluate(label=>{
  const el=Array.from(document.querySelectorAll('.ce .ce-buttons button')).find(e=>e.innerText.trim()===label)
  if(!el||el.disabled)throw Error(label)
  if(el.getAttribute('aria-pressed')!=='true')el.click()
},label)
const go=async query=>{
  await page.goto(url+query,{timeout:120000})
  await $('.ce .workspace-actions button').waitFor({state:'attached',timeout:90000})
}
const img='.ce .publication-image-stage img'
const copy='.ce .workspace-actions button:first-child',save='.ce .workspace-actions button:last-child'
const normalize=s=>s.replace(/\s+/g,' ')
const shard=Number(process.env.SHARD??0)
const log=out+'/'+(all?'prepared'+shard:name)+'.jsonl'
const completed=new Set(process.env.RESUME && existsSync(log)?readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).key):[])
if(!completed.size)writeFileSync(log,'')
async function verify(sel,key) {
  const m=publication(sel)
  if(m.error){
    assert(await $(copy).isDisabled() && await $(save).isDisabled())
    assert.equal(await page.locator(img).count(),0)
    assert((await $('.ce [role=alert]').textContent()).includes(m.error))
    appendFileSync(log,JSON.stringify({key,sel,error:m.error})+'\n')
    return
  }
  await page.waitForFunction(()=>!!document.querySelector('.ce .workspace-actions button:not(:disabled), .ce [role=alert]'))
  const issue=await page.locator('.ce [role=alert]').allTextContents()
  assert(!issue.length,key+' '+issue)
  const data=await page.evaluate(async img=>({
    words:window.drawn, hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(atob(document.querySelector(img).src.split(',')[1]),c=>c.charCodeAt(0))))).map(b=>b.toString(16).padStart(2,'0')).join(''), text:document.querySelector('.ce pre')?.textContent,
    width:document.documentElement.scrollWidth, viewport:innerWidth
  }),img)
  assert(data.width<=data.viewport+1,key+' overflow '+data.width)
  assert.equal(data.text,m.text,key)
  const lines=normalize(data.words.join(' '))
  for(const s of [m.title,m.note,...m.funds.map(f=>f.ticker),...m.rows.flatMap(row=>[row.name.toLocaleUpperCase('fr'), ...row.short]),'Épargnant Libre'])
    assert(lines.includes(normalize(s)),key+' '+s+' '+lines)
  await fast(copy)
  if(chrome)assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),m.text,key)
  const pending=page.waitForEvent('download')
  await fast(save)
  const dl=await pending, bytes=readFileSync(await dl.path())
  assert.equal(bytes.subarray(1,4).toString(),'PNG')
  assert.equal(bytes.readUInt32BE(16),1080)
  assert.equal(bytes.readUInt32BE(20),1350)

  const hash=createHash('sha256').update(bytes).digest('hex')
  assert.equal(hash,data.hash,key)
  const file=hash.slice(0,20)+'.png'
  if(!existsSync(out+'/'+file))writeFileSync(out+'/'+file,bytes)
  await dl.delete()
  appendFileSync(log,JSON.stringify({key,sel,file,hash,lines,text:m.text})+'\n')
}
async function pick(id) {
  const root='#subject-select'
  const box=$(root+' input')
  await box.fill('')
  const option=root+' [data-option][data-value="'+id+'"]'
  if(!await page.locator(option).count()){
    await box.fill(themes.find(t=>t.id===id).nom)
    while(!await page.locator(option).count() && await page.locator(root+' .asset-picker-more').filter({hasText:'Afficher davantage'}).count())
      await page.locator(root+' .asset-picker-more').filter({hasText:'Afficher davantage'}).click()
  }
  await fast(option)
  assert.equal(await $(root).getAttribute('data-value'),id)
}
async function sweep(){
  await go('?subject=usa')
  for(const [index,theme] of themes.entries()){
    if(index % Number(process.env.SHARDS??1)!==shard)continue
    const subject=theme.id
    if(process.env.ONLY && !process.env.ONLY.split(',').includes(subject)) continue
    await pick(subject)
    const start=comparison({subject})
    if(start.error){await verify({subject},subject);continue}
    const currencies=start.periods.length?['native','EUR','USD']:['native']
    for (const currency of currencies) {
      if(start.periods.length)await choice(({native:'Automatique',EUR:'Euros (EUR)',USD:'Dollars (USD)'})[currency])
      const periods=comparison({subject,currency}).periods
      for(const period of periods.length?['auto',...periods.slice(1),'off']:['auto']){
        const keyBase=[subject,currency,period].join('_')
        if(periods.length)await page.evaluate(period=>{const el=document.querySelector('.ce select');el.value=period;el.dispatchEvent(new Event('change',{bubbles:true}))},period)
        for(const version of ['short','long']){
          const key=keyBase+'_'+version
          if(completed.has(key))continue
          await choice(version==='long'?'Détaillé':'Court')
          await verify({subject,currency,period,version},key)
        }
      }
    }
    console.log(subject)
  }
}
async function smoke(){
  const world='meme-indice-msci-world'
  await go('?subject='+world)
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:844})
    const part=async label=>{if(await page.getByRole('button',{name:label,exact:true}).first().isVisible())await act(label)}
    await part('Réglages')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await page.screenshot({path:out+'/'+name+width+'-selection.png',fullPage:true})
    await part('Aperçu')
    await page.getByRole('tab',{name:'Image'}).click()
    await $(img).waitFor()
    await page.screenshot({path:out+'/'+name+width+'-image.png',fullPage:true})
    await verify({subject:world},'cw8-'+width)
  }
  await act('Comparer deux ETF')
  const fill=async(i,query,isin)=>{
    const part='#part-'+i
    await $(part+' input').fill(query)
    await $(part+' [data-option][data-value="'+isin+'"]').click()
  }
  const iwda='IE00B4L5Y983',vhve='IE00BK5BQV03',vuaa='IE00BFMXXD54'
  await fill(0,'vhve',vhve)
  assert(await $(save).isDisabled())
  await fill(1,vuaa,vuaa)
  await act('Court')
  await verify({ids:[vhve,vuaa],version:'short'},'vanguard')
  await act('Inverser')
  await verify({ids:[vuaa,vhve],version:'short'},'inverse')
  await act('Euros (EUR)')
  await page.selectOption('.ce select','2023–2025')
  await verify({ids:[vuaa,vhve],currency:'EUR',period:'2023–2025',version:'short'},'conversion')
  await act('Repartir de zéro')
  assert(await $(copy).isDisabled())
  await fill(0,'ishares core world',iwda)
  await $('#part-1 input').fill(iwda)
  assert.equal(await page.locator('#part-1 [data-option]').count(),0)
  await fill(1,'CSPX','IE00B5BMR087')
  await verify({ids:[iwda,'IE00B5BMR087'],version:'short'},'libre-1')
  await $('#part-1 .asset-picker-open').click()
  await fill(1,'WPEA','IE0002XZSHO1')
  await verify({ids:[iwda,'IE0002XZSHO1'],version:'short'},'libre-2')
  await act('Comparatifs préparés')
  await pick('monde')
  await pick('sp500-meme-indice-pea')
  await verify({subject:'sp500-meme-indice-pea',version:'short'},'spea')
  await pick('world-eur-hedged')
  await act('Euros (EUR)')
  await verify({subject:'world-eur-hedged',currency:'EUR',version:'short'},'hedge')
  await pick('spatial')
  await verify({subject:'spatial'},'solo')
  await go('?subject=nasdaq-equal-selection')
  assert.equal(await $('#subject-select').getAttribute('data-value'),'nasdaq-equal-weight')
  await go('?subject=inconnu')
  await verify({subject:'inconnu'},'inconnu')
}
try {
  if(all)await sweep()
  else await smoke()
  assert.deepEqual(errors,[])
  console.log('OK',name)
} finally { await browser.close() }

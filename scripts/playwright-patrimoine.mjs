import { chromium } from 'playwright'
import {rotation as catalog,archives} from '../src/pages/patrimoine-personnalites/data.js'
import {prepare,angles} from '../src/pages/patrimoine-personnalites/lib.js'
import assert from 'node:assert/strict'
import {mkdir, writeFile, readFile} from 'node:fs/promises'
const out=process.env.GALLERY || '/tmp/patrimoine'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',args:['--no-sandbox']})
try {
 const page=await browser.newPage({permissions:['clipboard-read','clipboard-write']})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const route=(process.env.BASE_URL||'http://localhost:5181/shinny-potato/')+'patrimoine-personnalites'
 const fallback=url=>url===route&&new URL(url).hostname==='madmax91310.github.io'
 page.on('console',msg=>{
   if(msg.type()==='error'&&!(fallback(msg.location().url)&&msg.text().includes('404')))errors.push(msg.text())
 })
 page.on('response',r=>{if(r.status()===404&&fallback(r.url())&&r.request().isNavigationRequest())console.log("Passage par 404.html",r.url())
   else if(r.status()>=400)errors.push([r.status(),r.url()])})
 page.on('requestfailed',r=>errors.push([r.failure(),r.url()]))
 page.setDefaultTimeout(30000)
 const base=process.env.BASE_URL||'http://localhost:5181/shinny-potato/'
 const root=page.locator('.pp')
 const button=name=>root.getByRole('button',{name})
 for(const width of [320,360,390,1280]){
 await page.setViewportSize({width,height:900})
 await page.goto(base)
 await page.locator('.library-nav a:visible').filter({hasText:'Outils'}).click()
 await page.locator('.library-cards a').filter({hasText:'Pédagogie'}).click()
 await page.locator('.library-list a[href$="/patrimoine-personnalites"]').click()
 await page.locator('.pp img').waitFor()
 assert.equal(page.url(),base+'patrimoine-personnalites')
 const reload=await page.reload({waitUntil:'domcontentloaded'})
 console.log('Rechargement',reload.status(),reload.url())
 await page.locator('.pp img').waitFor()
 assert.equal(page.url(),base+'patrimoine-personnalites')
 assert.equal(await page.locator('.pp [aria-label="Personnalité"] [data-option]').count(),catalog.length)
 await button('Voir les archives').click()
 assert.equal(await button('Suggérer').count(),0)
 await button('Retour au catalogue').click()
 await button('Dirigeants français').click()
 await root.getByText('Catalogue · 10 sur 33').waitFor()
 await button('Toutes les catégories').click()
 await button('Marquer comme publié').click()
 await button('Retirer de l’historique').click()
 const picker=root.getByRole('group',{name:'Personnalité'})
 assert.deepEqual(await picker.locator('[data-option]').evaluateAll(ls=>ls.map(x=>x.dataset.value)),catalog.map(d=>d.id))
 await picker.getByRole('searchbox').fill('Attal')
 await picker.locator('[data-value="DSP29059"]').click()
 await root.locator('img').waitFor()
 await button('Copier le texte').click()
 const attal=prepare(catalog[2],angles(catalog[2])[0])
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),attal.tweet)
 await root.getByText(/^Post long/).click()
 await button('Copier le message 1').click()
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),attal.blocks[0])
 const [exported]=await Promise.all([page.waitForEvent('download'),button('Télécharger').click()])
 assert.equal((await readFile(await exported.path())).readUInt32BE(16),1080)
 await page.getByRole('button',{name:'Fermer la confirmation'}).click()
 await picker.getByRole('searchbox').fill('Macron')
 await picker.locator('[data-value="JO-MACRON"]').click()
 for(const d of catalog){
   assert.equal(await root.locator('.pp-tweet').textContent(),prepare(d,angles(d)[0]).tweet)
   await button('Suggérer').click()
 }
 }
 await button('Déclaration').focus()
 await page.keyboard.press('Enter')
 await root.getByText('Catalogue · 15 sur 33').waitFor()
 await button('Toutes les sources').focus()
 await page.keyboard.press('Enter')
 assert.equal(await page.locator('select').count(),0)
 await page.setViewportSize({width:320,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 let html='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Patrimoine · Biens déclarés et participations</title><style>body{font:18px/1.5 system-ui;max-width:1080px;margin:auto;background:#faf9f5}img{max-width:100%;vertical-align:top}p{white-space:pre-line;overflow-wrap:anywhere}</style><h1>Épargnant Libre · Biens déclarés et participations</h1>'
 await page.setViewportSize({width:1280,height:960})
 assert.equal(await root.getByText(/Démonstration|cas fictif/).count(),0)
 for(const entry of [...catalog,...archives]){
   if(entry===archives[0])await button('Voir les archives').click()
   const {id}=entry
   const expected=prepare(entry,angles(entry)[0])
   const group=root.getByRole('group',{name:'Personnalité'})
   await group.getByRole('searchbox').fill(entry.name)
   await group.locator('[data-option][data-value="'+id+'"]').click()
   await group.getByRole('searchbox').fill('')
   const image=root.locator('img')
   await image.waitFor()
   const alt=await image.getAttribute('alt')
   const tweet=await root.locator('.pp-tweet').textContent()
   assert.equal(tweet,expected.tweet)
   assert.equal(alt,expected.alt)
   assert((await root.locator('.pp-evidence').textContent()).includes(expected.value))
   const hrefs=await root.locator('.pp-evidence a').evaluateAll(nodes=>nodes.map(a=>a.href))
   assert.equal(hrefs.length,entry.reports?.length===2||expected.rates?.length?3:2)
   if(catalog.includes(entry))for(const r of entry.reports||[entry])assert(hrefs.includes(r.url))
   assert.equal(await root.locator('img').evaluate(i=>i.naturalWidth),1080)
   await button('Copier le texte').click()
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),tweet)
   const [file]=await Promise.all([page.waitForEvent('download'),button('Télécharger').click()])
   await file.saveAs(out+'/'+id+'.png')
   await page.getByRole("button",{name:"Fermer la confirmation"}).click()
   const png=await readFile(out+'/'+id+'.png')
   assert.equal(png.readUInt32BE(16),1080)
   assert.equal(png.readUInt32BE(20),1350)
   assert.equal(await image.getAttribute('src'),'data:image/png;base64,'+png.toString('base64'))
   if(id==='JO-MACRON')await root.screenshot({path:out+'/desktop.png'})
   await writeFile(out+'/'+id+'.txt',tweet+'\n\nTexte alternatif\n'+alt)
   html+='<h2>'+entry.name+'</h2><p>'+tweet+'</p><a href="'+id+'.png">PNG original</a><p>'+alt+'</p>'
   for(const width of [320,360,390]){
     await page.setViewportSize({width,height:844})
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     if(['JO-MACRON','DSP29150','SEC1443340','SEC1467638','FR-NIEL','BR280001607829','TSLA'].includes(id)){
       await button('Copier le texte').click()
       assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),tweet)
       const [mobile]=await Promise.all([page.waitForEvent('download'),button('Télécharger').click()])
       assert.deepEqual(await readFile(await mobile.path()),png)
       await page.getByRole('button',{name:'Fermer la confirmation'}).click()
     }
     await root.screenshot({path:out+'/'+id+'-ui-'+width+'.png'})
     await page.evaluate(w=>{const img=document.querySelector('.pp img').cloneNode(); img.id='proof'; img.style='display:block;width:'+w+'px;position:absolute;top:0;left:0;z-index:99999;max-width:none';document.body.append(img)},width)
     const name=id+'-'+width+'.png'
     await page.locator('#proof').screenshot({path:out+'/'+name})
     await page.locator('#proof').evaluate(e=>e.remove())
     html+='<a href="'+id+'-ui-'+width+'.png"><img src="'+name+'" alt="'+alt+'"></a> '
   }
   await page.setViewportSize({width:1280,height:960})
 }
 await writeFile(out+'/index.html',html+'</html>')
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('patrimoine-personnalites:v1')).length),0)
 await button('Retour au catalogue').click()
 await button('Marquer comme publié').click()
 const old=await root.locator('.pp-tweet').textContent()
 await button('Suggérer').click()
 assert.notEqual(await root.locator('.pp-tweet').textContent(),old)
 await button('Voir les archives').click()
 await button('15/08/2025').click()
 assert.equal(await root.getByRole('group',{name:'Personnalité'}).locator('button').count(),2)
 await button('Responsables politiques').click()
 await root.getByText('Aucune fiche pour ces filtres').waitFor()
 await page.reload()
 await root.getByText('Historique local (1)').waitFor()
 assert.deepEqual(errors,[])
 console.log('33 personnes et 20 archives, 53 PNG, presse-papiers, clavier, filtres, historique et largeurs 320/360/390 validés')
}finally {await browser.close()}

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PRESENTATION_ACTORS, ACTOR_FAMILIES, applyActorOffer, buildActorTweet } from '../src/data/presentation-actors.js'
const base='http://127.0.0.1:4345/shinny-potato'
const server=spawn('node',['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4345','--strictPort'],{stdio:'ignore'})
let browser
try {
  for(let i=0;;i++){try{if((await fetch(`${base}/`)).ok)break}catch{}assert(i<100);await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})})
  const page=await browser.newPage({viewport:{width:1440,height:1000},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(`${base}/presentations`,{waitUntil:'networkidle'})
  const families=page.getByRole('group',{name:'Choisir une famille',exact:true})
  for(const record of PRESENTATION_ACTORS){
    await families.getByRole('button',{name:ACTOR_FAMILIES.find(row=>row.id===record.family).label,exact:true}).click()
    await page.getByRole('group',{name:'Choisir un acteur',exact:true}).getByRole('button',{name:record.name,exact:true}).click()
    if (record.selectedOffer.scopeType === 'platform') {
      await page.getByRole('heading',{name:'Fonctionnement de la plateforme',exact:true}).waitFor()
      await page.getByRole('heading',{name:'Conditions propres à chaque projet',exact:true}).waitFor()
      assert.equal(await page.getByRole('heading',{name:'Informations à compléter',exact:true}).count(),0)
      if (record.id === 'hectarea') await page.locator('.scpi-evidence').getByText(/1,20 € TTC/).waitFor()
    }
    await page.getByRole('tab',{name:'Texte',exact:true}).click()
    assert.equal(await page.locator('#actor-draft').inputValue(),buildActorTweet(record))
    if (['tudigo', 'hectarea'].includes(record.id)) {
      await page.getByRole('button',{name:'Copier le texte',exact:true}).click()
      const original=await page.evaluate(()=>navigator.clipboard.readText())
      assert.equal(original,buildActorTweet(record))
      assert.doesNotMatch(original,/accès ne sont pas encore ouverts|8 à 12 % sur les fermages/)
    }
    const warning = page.locator('.workspace-actions [role=alert]')
    if (record.id === 'france-valley') assert.match(await warning.innerText(), /DIC du 20.04.2026/)
    if (record.id === 'tudigo' || record.id === 'hectarea') {
      assert.equal(await warning.count(),0)
      await page.locator('#actor-draft').fill(record.id === 'tudigo' ? 'Les accès ne sont pas encore ouverts' : '8 à 12 % sur les fermages')
      await warning.waitFor()
      assert(await page.getByRole('button',{name:'Copier le texte',exact:true}).isDisabled())
      const retained = await page.locator('#actor-draft').inputValue()
      await families.getByRole('button',{name:'Forêts et actifs naturels',exact:true}).click()
      await families.getByRole('button',{name:ACTOR_FAMILIES.find(row=>row.id===record.family).label,exact:true}).click()
      await page.getByRole('tab',{name:'Texte',exact:true}).click()
      assert.equal(await page.locator('#actor-draft').inputValue(), retained)
      assert(await page.getByRole('button',{name:'Copier le texte',exact:true}).isDisabled())
    }
    await page.locator('#actor-draft').fill(`Retouche ${record.id}`)
    await page.getByRole('button',{name:'Copier le texte',exact:true}).click()
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),`Retouche ${record.id}`)
    assert.equal(await warning.count(),record.id === 'france-valley' ? 1 : 0)
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    const img=page.getByRole('img',{name:`Visuel de ${record.name}`,exact:true});await img.waitFor()
    const url=await img.getAttribute('src')
    const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Télécharger l’image',exact:true}).click()
    const download=await pending
    assert.equal(download.suggestedFilename(),`${record.id}-epargnant-libre.png`)
    assert.deepEqual(await readFile(await download.path()),Buffer.from(url.split(',')[1],'base64'))
  }
  await families.getByRole('button',{name:'Private equity',exact:true}).click()
  await page.getByRole('button',{name:'Fundora',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),'Retouche fundora')
  await page.getByRole('group',{name:'Choisir une offre',exact:true}).getByRole('button',{name:'Fundora — Horizon',exact:true}).click()
  await page.getByRole('tab',{name:'Texte',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),buildActorTweet(applyActorOffer(PRESENTATION_ACTORS.find(r=>r.id==='fundora'),'horizon')))
  await page.locator('#actor-draft').fill('Brouillon Horizon')
  await page.getByRole('group',{name:'Choisir une offre',exact:true}).getByRole('button',{name:'Fundora — Classique',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),'Retouche fundora')
  await page.getByRole('group',{name:'Choisir une offre',exact:true}).getByRole('button',{name:'Fundora — Horizon',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),'Brouillon Horizon')
  await page.getByRole('button',{name:'Anaxago',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),'Retouche anaxago')
  await page.getByRole('button',{name:'Rétablir le texte',exact:true}).click()
  assert.equal(await page.locator('#actor-draft').inputValue(),buildActorTweet(PRESENTATION_ACTORS.find(r=>r.id==='anaxago')))
  for (const [actorId,offerId] of [['anaxago','axclimat-i-b'],['france-valley','gfi-forets'],['france-valley','fonciere-europe']]) {
    const actor=PRESENTATION_ACTORS.find(row=>row.id===actorId), record=applyActorOffer(actor,offerId)
    await families.getByRole('button',{name:ACTOR_FAMILIES.find(row=>row.id===actor.family).label,exact:true}).click()
    await page.getByRole('group',{name:'Choisir un acteur',exact:true}).getByRole('button',{name:actor.name,exact:true}).click()
    await page.getByRole('group',{name:'Choisir une offre',exact:true}).getByRole('button',{name:record.offer,exact:true}).click()
    await page.getByRole('tab',{name:'Texte',exact:true}).click()
    assert.equal(await page.locator('#actor-draft').inputValue(),buildActorTweet(record))
    if (actorId==='anaxago') await page.getByText('Souscriptions clôturées le 04/02/2026.',{exact:false}).first().waitFor()
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    const img=page.getByRole('img',{name:`Visuel de ${actor.name}`,exact:true});await img.waitFor()
    const url=await img.getAttribute('src')
    const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Télécharger l’image',exact:true}).click()
    const download=await pending
    assert.equal(download.suggestedFilename(),`${actorId}-${offerId}-epargnant-libre.png`)
    assert.deepEqual(await readFile(await download.path()),Buffer.from(url.split(',')[1],'base64'))
  }
  await families.getByRole('button',{name:'Assurance-vie',exact:true}).click()
  await page.locator('#insurance-draft').fill('Assurance conservée')
  await families.getByRole('button',{name:'SCPI',exact:true}).click()
  await page.locator('#scpi-draft').fill('SCPI conservée')
  await families.getByRole('button',{name:'Assurance-vie',exact:true}).click()
  assert.equal(await page.locator('#insurance-draft').inputValue(),'Assurance conservée')
  await families.getByRole('button',{name:'SCPI',exact:true}).click()
  assert.equal(await page.locator('#scpi-draft').inputValue(),'SCPI conservée')
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844})
    await families.getByRole('button',{name:'Bovins',exact:true}).click()
    await page.getByRole('button',{name:'Aperçu',exact:true}).click()
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    await page.getByRole('img',{name:'Visuel de MyMarguerit',exact:true}).waitFor({state:'visible'})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  for(const [route,family] of [['presentation-scpi','scpi'],['presentation-assurance-vie','insurance']]){
    await page.goto(`${base}/${route}`,{waitUntil:'networkidle'})
    assert(new URL(page.url()).pathname.endsWith('/presentations'))
    assert.equal(new URL(page.url()).searchParams.get('famille'),family)
  }
  assert.deepEqual(errors,[])
  console.log('Unified presentations UI: actor exports, clipboard, preserved drafts, reset, mobile and legacy redirects OK.')
} finally{await browser?.close();server.kill('SIGTERM')}

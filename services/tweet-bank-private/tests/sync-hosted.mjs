// Staging uses the locally built Pages shell at its intended origin. Only the
// destination host is substituted. Never intercept Sites, sign-in or API traffic.
// --production uses both published applications, with no request interception.
import {readFile} from 'node:fs/promises'
import {roundtrips} from './roundtrip.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from 'playwright/test'
const production=process.argv.includes('--production')
const pages='https://madmax91310.github.io/shinny-potato/'
const live='https://epargnant-libre-mes-tweets.vvairat.chatgpt.site'
const origin=production?live:'https://recette-banque-1546.vvairat.chatgpt.site'
const target=origin+'/vault'
const boundaryOnly=process.argv.includes('--anonymous')
const options={executablePath:process.env.CHROMIUM_PATH,headless:boundaryOnly}
const name='test-'+randomUUID(),phrase=randomUUID()+randomUUID()
const marker='fiction-'+randomUUID()
const text=p=>p.getByLabel('Texte de la publication',{exact:true}).first()
const devices=[]
let leaked=false,writes=0
async function start(width) {
  // Separate browsers also keep both foreground timers active.
  const browser=await chromium.launch(options)
  devices.push(browser)
  const context=await browser.newContext({viewport:{width,height:900}})
  const page=await context.newPage()
  if(!production){
    await context.route(pages+'**',async route=>{
      const path=new URL(route.request().url()).pathname.slice('/shinny-potato/'.length)
      const file=path==='banque-tweets'?'index.html':path
      if(!/^(index\.html|assets\/[\w.-]+\.(css|js))$/.test(file))return route.abort()
      const body=await readFile(new URL('../../../dist/'+file,import.meta.url),'utf8')
      const contentType=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
      await route.fulfill({contentType,body:body.replaceAll(live,origin)})
    })
  }
  await page.goto(pages+'banque-tweets',{waitUntil:'domcontentloaded'})
  const navigation=page.waitForResponse(r=>r.url()===target&&r.request().isNavigationRequest())
  await page.getByRole('button',{name:'Activer la synchronisation'}).click()
  const response=await navigation
  if (boundaryOnly) {
    assert([401,403].includes(response.status()))
    for (const path of ['/api/vault','/vault.js']) {
      const result=await page.goto(origin+path,{waitUntil:'domcontentloaded'})
      assert([401,403].includes(result.status()))
    }
    return
  }
  console.log('Connectez-vous dans la fenêtre de '+width+' px. Revenez sur /vault si nécessaire.')
  await page.getByText(/Compte ChatGPT connecté/).waitFor({timeout:600000})
  assert.equal(new URL(page.url()).origin,origin)
  page.on('request',req=>{
    const url=new URL(req.url())
    if (url.origin!==origin || url.pathname!=='/api/vault') return
    const data=req.url()+' '+(req.postData()||'')
    leaked ||= [name,phrase,marker].some(s=>data.includes(s))
    if (req.method()==='POST' && req.postDataJSON().action==='write') writes++
  })
  return page
}
async function unlock(p,create) {
  await p.getByLabel('Nom du profil').fill(name)
  await p.getByLabel('Phrase secrète').fill(phrase)
  await p.getByRole('button',{name:create?'Créer un nouveau profil synchronisé':'Déverrouiller le profil',exact:true}).click()
  await expect(p.locator('.tb-sync strong').first()).toHaveText('À jour',{timeout:30000})
  await text(p).waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
try {
  const phone=await start(390),pc=await start(1366)
  if (boundaryOnly) console.log('Accès anonyme refusé pour le coffre, le client et l’API.')
  else {
    await unlock(phone,true)
    await unlock(pc,false)
    await roundtrips(phone,pc,marker)
    assert(writes>=7 && !leaked)
    const previous=await text(pc).inputValue()
    await pc.goto(pages+'banque-tweets',{waitUntil:'domcontentloaded'})
    await pc.waitForURL(target)
    await unlock(pc,false)
    await expect(text(pc)).toHaveValue(previous)
    await phone.context().setOffline(true)
    const offline=marker+randomUUID()
    await text(phone).fill(offline)
    await phone.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
    await phone.context().setOffline(false)
    await expect(text(pc)).toHaveValue(offline,{timeout:42000})
    const behind=await pc.context().newPage()
    const resumed=marker+randomUUID()
    await text(phone).fill(resumed)
    await phone.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
    await pc.bringToFront()
    await expect(text(pc)).toHaveValue(resumed,{timeout:42000})
    await behind.close()
    // Hold back both connections until each independent local edit is durable.
    for(const device of [phone,pc])await device.context().setOffline(true)
    await Promise.all([phone,pc].map(async device=>{
      await text(device).fill(marker+randomUUID())
      await device.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
    }))
    await Promise.all([phone,pc].map(device=>device.context().setOffline(false)))
    const conflict=await Promise.race([phone,pc].map(async device=>{
      await device.getByText('Conflit',{exact:true}).waitFor({timeout:42000})
      return device
    }))
    await expect(conflict.locator('.tb-sync pre')).toHaveCount(2)
    await conflict.getByRole('button',{name:'Garder la version reçue'}).click()
    await expect.poll(async()=>await text(phone).inputValue()===await text(pc).inputValue(),{timeout:42000}).toBe(true)
    assert(!leaked)
    for (const page of [phone,pc]) {
      assert(!await page.evaluate(m=>JSON.stringify(localStorage).includes(m),marker))
      await page.getByRole('button',{name:'Verrouiller le profil'}).click()
      await expect(text(page)).toHaveCount(0)
    }
    console.log('Recette distante bidirectionnelle réussie.')
  }
} catch {
  // Browser exception details can contain form input, redirect parameters or decrypted values.
  console.error('Échec de la recette hébergée. Vérifier la connexion, la page et les deux fenêtres.')
  process.exitCode=1
} finally {
  await Promise.all(devices.map(b=>b.close()))
}

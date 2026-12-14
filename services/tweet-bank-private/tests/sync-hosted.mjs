// Interactive, isolated staging only. No cookie imports, network stubs, screenshots or traces.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from 'playwright/test'
const origin='https://recette-banque-1546.vvairat.chatgpt.site'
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
  const response=await page.goto(target,{waitUntil:'domcontentloaded'})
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
    for (const [from,to,label] of [[phone,pc,'mobile vers ordinateur'],[pc,phone,'ordinateur vers mobile']]) {
      const value=marker+randomUUID(),startTime=Date.now()
      await text(from).fill(value)
      await expect(text(to)).toHaveValue(value,{timeout:65000})
      console.log(label,Date.now()-startTime,'ms')
    }
    assert(writes>=3 && !leaked)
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

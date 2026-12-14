// Manual, headed acceptance run only. Tokens are typed into the bank itself.
// Never run under CI, debugging, recording or tracing.
import {randomUUID} from 'node:crypto'
import {chromium,expect} from 'playwright/test'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const production=process.argv.includes('--production')
const name='essai-'+randomUUID(),phrase=randomUUID()+randomUUID()
const browsers=[]
let server,base,unexpected=false,writes=0,reads=0
const edit=p=>p.getByLabel('Texte de la publication',{exact:true}).first()
const synced=p=>expect(p.locator('.tb-sync strong').first()).toHaveText('À jour',{timeout:90000})
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
async function device(width) {
  const browser=await chromium.launch({headless:false,executablePath:process.env.CHROMIUM_PATH})
  browsers.push(browser)
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'})
  const page=await context.newPage()
  page.on('request',r=>{
    const url=new URL(r.url())
    if (url.origin!==new URL(base).origin && url.origin!=='https://api.github.com' && url.href!=='https://raw.githubusercontent.com/madmax91310/shinny-potato/radar-data/summary.json') unexpected=true
  })
  page.on('response',r=>{
    if (!r.ok() || !/^https:\/\/api\.github\.com\/repos\/madmax91310\/epargnant-libre-coffre\/contents\/[a-f0-9]{64}\.json(\?|$)/.test(r.url())) return
    if (r.request().method()==='PUT') writes++
    if (r.request().method()==='GET') reads++
  })
  return page
}
async function open(page,create=false) {
  await page.goto(base)
  if (create) {
    await page.locator('summary').filter({hasText:'Profil privé local'}).click()
    await page.getByLabel('Nom du profil',{exact:true}).fill(name)
    await page.getByLabel('Phrase secrète locale').fill(phrase)
    await click(page,'Créer le profil')
  }
  const action=create?'Activer la synchronisation GitHub':'Ouvrir un profil synchronisé'
  await page.locator('summary').filter({hasText:action}).click()
  assert(page.url()===base && !unexpected)
  await page.getByLabel('Nom synchronisé').fill(name)
  await page.getByLabel('Phrase synchronisée').fill(phrase)
  await page.getByLabel('Jeton GitHub').focus()
  console.log(page.viewportSize().width+' px · Saisissez le jeton de test dans la banque puis cliquez sur « '+action+' ».')
  await page.locator('.tb-sync').waitFor({timeout:300000})
  await synced(page)
}
async function change(from,to,label,offline=false) {
  const marker='Essai '+randomUUID()
  if (offline) await from.context().setOffline(true)
  await edit(from).fill(marker)
  await from.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
  if (offline) {
    await expect(from.locator('.tb-sync strong').first()).toHaveText('Hors ligne')
    await from.context().setOffline(false)
  }
  const start=performance.now()
  await expect(edit(to)).toHaveValue(marker,{timeout:90000})
  console.log(label,Math.round(performance.now()-start),'ms')
  await synced(from)
  return marker
}
try {
  assert(!process.env.CI && !process.env.DEBUG && !process.env.PWDEBUG && !process.env.NODE_DEBUG)
  if (!production) server=await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true,open:false}})
  base=(production?'https://madmax91310.github.io':'http://127.0.0.1:4173')+'/shinny-potato/banque-tweets'
  const phone=await device(390)
  await open(phone,true)
  const desktop=await device(1366)
  await open(desktop)
  let last
  for (let i=0;i<3;i++) {
    await change(desktop,phone,'Ordinateur → mobile')
    last=await change(phone,desktop,'Mobile → ordinateur')
  }
  await click(desktop,'Verrouiller le profil')
  await open(desktop)
  await expect(edit(desktop)).toHaveValue(last)
  await change(desktop,phone,'Retour réseau → mobile',true)
  assert(!unexpected && writes>=8 && reads>=writes)
  for(const p of [desktop,phone]) {
    assert(p.url()===base)
    await click(p,'Verrouiller le profil')
  }
  console.log('Échanges, relecture, réouverture et reprise réussis.')
} catch {
  console.error('Validation incomplète. Vérifiez le dépôt privé, le build et les deux fenêtres.')
  process.exitCode=1
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  await server?.close()
}

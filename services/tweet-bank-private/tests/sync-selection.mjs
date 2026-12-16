// Isolated test. The browser and the in-memory Worker only see synthetic data.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from 'playwright/test'
import {lot} from './sample-bank.mjs'

const url='http://127.0.0.1:4478/vault'
const server=spawn(process.execPath,['scripts/preview.mjs','--port','4478'],{stdio:'inherit'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const name=randomUUID(),secret=randomUUID()
let leak=false
const click=(p,label)=>p.getByRole('button',{name:label,exact:typeof label==='string'}).click()
const status=(p,text)=>expect(p.locator('.tb-sync strong').first()).toHaveText(text,{timeout:20000})
const synced=p=>status(p,'À jour')
const count=(p,n,m)=>expect(p.locator('section.tb-review > button').first()).toContainText(n+' publications · '+m+' idées',{timeout:15000})
// A previous "À jour" can still be displayed during the local encryption step.
// Match the actual operation and revision before querying another device.
async function commit(p,label){
  const ack=p.waitForResponse(r=>r.url()===new URL('/api/vault',url).href &&
    r.request().method()==='POST' && r.request().postDataJSON().action==='write')
  await click(p,label)
  const response=await ack
  assert.equal(response.status(),200)
  const {revision,operation}=response.request().postDataJSON()
  assert.deepEqual(await response.json(),{revision:revision+1,operation})
  await synced(p)
}
async function device(width,create=false){
  const ctx=await browser.newContext({viewport:{width,height:900}})
  const p=await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('request',req=>{
    const packet=req.url()+' '+(req.postData()||'')
    leak ||= [name,secret,lot.items[0].status,lot.items[0].text].some(s=>packet.includes(s))
  })
  await p.goto(url)
  await p.getByLabel('Nom du profil').fill(name)
  await p.getByLabel('Phrase secrète').fill(secret)
  await click(p,create?'Créer un nouveau profil synchronisé':'Déverrouiller le profil')
  await synced(p)
  await count(p,0,0)
  await click(p,/Mes archives privées/)
  return p
}
async function preview(p,items){
  await p.getByLabel('Aperçu du fichier privé').setInputFiles({
    name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...lot,items}))
  })
  await expect(p.getByText('Sauvegarder et importer ('+items.length+')',{exact:true})).toBeEnabled()
}
try{
  for(let i=0;;i++){
    try{if((await fetch(url)).ok)break}catch{}
    assert(i<100,'Preview unavailable')
    await new Promise(resolve=>setTimeout(resolve,150))
  }
  const phone=await device(360,true),desktop=await device(1366),old=await device(430)
  await old.context().setOffline(true)
  await preview(old,[lot.items[0]])
  await click(old,'Sauvegarder et importer (1)')
  await status(old,'Hors ligne')
  await preview(desktop,lot.items)
  await preview(phone,lot.items)
  await commit(phone,'Sauvegarder et importer (96)')
  await count(phone,55,41)
  await click(desktop,'Réessayer')
  await count(desktop,55,41)
  // The other device has received the very same rows during preview.
  const expander=desktop.getByText('Importer une sélection privée',{exact:true})
  if(!await desktop.getByLabel('Aperçu du fichier privé').isVisible())await expander.click()
  await click(desktop,'Sauvegarder et importer (96)')
  await expect(desktop.getByText(/Déjà présents 96 · Conflits 0/)).toBeVisible()
  await count(desktop,55,41)
  phone.once('dialog',dialog=>dialog.accept())
  await commit(phone,'Annuler cet import')
  await count(phone,0,0)
  await click(desktop,'Réessayer')
  await count(desktop,0,0)
  // This device missed both the insertion and its deletion despite a nonzero base.
  await old.context().setOffline(false)
  await status(old,'Conflit')
  await expect(old.locator('.tb-sync pre')).toHaveCount(2)
  await click(old,'Garder la version reçue')
  await count(old,0,0)
  await synced(old)
  for(const p of [old,phone,desktop]){
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert(!JSON.stringify(await p.context().storageState()).includes(lot.items[0].text))
  }
  assert(!leak)
  console.log('Isolated selection · stale preview, duplicate prevention, rollback and old device OK')
}finally{await browser.close();server.kill()}

import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium,expect} from 'playwright/test'
const base='http://127.0.0.1:4476/vault'
const server=spawn(process.execPath,['scripts/preview.mjs','--port','4476'],{stdio:'inherit'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const wire=[],errors=[]
const edit=p=>p.getByLabel('Texte de la publication',{exact:true}).first()
const synced=p=>expect(p.locator('.tb-sync strong').first()).toHaveText('À jour',{timeout:15000})
const waitLocal=p=>expect(p.getByText('Profil enregistré sur cet appareil',{exact:true})).toBeVisible()
const click=(p,s)=>p.getByRole('button',{name:s,exact:true}).click()
async function open(context,create=false,wrong=false) {
  const page=await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',req=>wire.push(req.url()+' '+(req.postData()||'')))
  await page.goto(base)
  await page.getByLabel('Nom du profil').fill('fiction-private')
  await page.getByLabel('Phrase secrète').fill(wrong?'incorrect-test':'exemple-sans-valeur')
  await click(page,create?'Créer un nouveau profil synchronisé':'Déverrouiller le profil')
  if (wrong) {await expect(page.getByRole('alert')).toBeVisible();await page.close();return}
  await edit(page).waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow')
  return page
}
try {
  for(let i=0;;i++) {
    try { if((await fetch(base)).ok) break } catch { /* starting */ }
    assert(i<80)
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  const phone=await browser.newContext({viewport:{width:360,height:850}})
  const pc=await browser.newContext({viewport:{width:1366,height:900}})
  let a=await open(phone,true)
  await synced(a)
  await edit(a).fill('sample-private-A')
  await waitLocal(a);await synced(a)
  await open(pc,false,true)
  const b=await open(pc)
  await expect(edit(b)).toHaveValue('sample-private-A')
  await synced(b)
  for(const [from,to,tag] of [[b,a,'B'],[a,b,'C']]) {
    const start=Date.now()
    await edit(from).fill('sample-private-'+tag)
    await waitLocal(from);await synced(from)
    await expect(edit(to)).toHaveValue('sample-private-'+tag,{timeout:42000})
    console.log(tag,Date.now()-start,'ms')
  }
  await phone.setOffline(true)
  await edit(a).fill('sample-private-offline')
  await waitLocal(a);await a.close()
  await edit(b).fill('sample-private-pc')
  await waitLocal(b);await synced(b)
  await phone.setOffline(false)
  a=await open(phone)
  await expect(a.getByText('Conflit',{exact:true})).toBeVisible()
  await expect(a.locator('.tb-sync pre')).toHaveCount(2)
  await click(a,'Garder la version locale')
  await synced(a)
  await click(b,'Réessayer')
  await expect(edit(b)).toHaveValue('sample-private-offline')
  const second=await open(pc)
  await edit(b).fill('sample-private-tabs')
  await expect(edit(second)).toHaveValue('sample-private-tabs')
  await second.close()
  await synced(b)
  await click(a,'Réessayer')
  await expect(edit(a)).toHaveValue('sample-private-tabs')
  await click(a,'Désactiver la synchronisation')
  await expect(a.getByText('Synchronisation désactivée',{exact:true})).toBeVisible()
  await edit(a).fill('sample-private-disabled')
  await waitLocal(a)
  await click(b,'Réessayer')
  await expect(edit(b)).toHaveValue('sample-private-tabs')
  for (const width of [390,430]) {
    await a.setViewportSize({width,height:900})
    assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  // Commit succeeds, but no HTTP reply reaches the writer.
  let lost=false
  await b.route('**/api/vault',async route=>{
    if (!lost && route.request().postDataJSON()?.action==='write') {
      lost=true
      assert.equal((await route.fetch()).status(),200)
      return route.abort()
    }
    return route.continue()
  })
  await edit(b).fill('sample-private-lost')
  await expect(b.locator('.tb-sync strong').first()).toHaveText('Échec')
  assert(lost)
  await click(b,'Réessayer')
  await synced(b)
  await b.unroute('**/api/vault')
  await b.route('**/api/vault',route=>route.fulfill({status:429,json:{}}))
  await edit(b).fill('sample-private-quota')
  await expect(b.locator('.tb-sync strong').first()).toHaveText('Échec')
  await b.unroute('**/api/vault')
  await click(b,'Réessayer')
  await synced(b)
  await b.evaluate(()=>{
    window.originalSet=Storage.prototype.setItem
    Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')}
  })
  await edit(b).fill('sample-private-local-quota')
  await expect(b.locator('.tb-sync strong').first()).toHaveText('Échec')
  await b.evaluate(()=>{Storage.prototype.setItem=window.originalSet})
  await click(b,'Réessayer')
  await synced(b)
  await b.route('**/api/vault',route=>route.request().method()==='POST'?route.fulfill({status:401,json:{}}):route.continue())
  await click(b,'Réessayer')
  await expect(b.getByLabel('Phrase secrète')).toBeVisible()
  await expect(edit(b)).toHaveCount(0)
  await b.close()
  const restored=await open(pc)
  await expect(edit(restored)).toHaveValue('sample-private-local-quota')
  assert(!/sample-private|fiction-private|exemple-sans-valeur/.test(wire.join('')))
  assert(!JSON.stringify(await phone.storageState()).includes('sample-private'))
  assert.deepEqual(errors,[])
  console.log('Isolated Chromium / SQLite sync OK')
} finally { await browser.close();server.kill() }

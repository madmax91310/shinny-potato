import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium,expect} from 'playwright/test'
import {staticBrowserContext,staticBase} from './static-browser.mjs'
const base=staticBase+'banque-tweets'
const fake='github_pat_'+'x'.repeat(60)
const repo={id:789,owner:{login:'madmax91310',id:54199744},full_name:'madmax91310/epargnant-libre-coffre',
  private:true,visibility:'private',default_branch:'main',permissions:{pull:true,push:true},
  disabled:false,fork:false,archived:false,has_pages:false}
let blob,lose=false,fault=0,commits=0
const api='https://api.github.com/repos/'+repo.full_name
async function device(width) {
  const context=await staticBrowserContext(browser,width)
  await context.route('https://api.github.com/**',async route=>{
    const req=route.request()
    const reply=(json,status=200)=>route.fulfill({status,json,headers:{'Access-Control-Allow-Origin':'*'}})
    if (req.url()==='https://api.github.com/user') return reply(repo.owner)
    assert(req.url().startsWith(api))
    assert(!req.headers().referer && req.headers().authorization==='Bearer '+fake)
    if (fault) return reply({},fault)
    const suffix=req.url().slice(api.length)
    if (!suffix) return reply(repo)
    if (suffix==='/contents?ref=main') return reply([{name:'README.md',type:'file'},...(blob?[blob]:[])])
    assert.match(suffix,/^\/contents\/[0-9a-f]{64}\.json(\?ref=main)?$/)
    if (req.method()==='GET') return reply(blob)
    const body=req.postDataJSON()
    if (body.sha!==blob?.sha) return reply({},409)
    const content=body.content,bytes=atob(content)
    assert(!/sample-private|fiction-private|exemple-sans-valeur|github_pat_/.test(bytes))
    const sha=createHash('sha1').update('blob '+bytes.length+'\0'+bytes).digest('hex')
    const name=suffix.slice(10)
    blob={type:'file',sha,content,encoding:'base64',size:bytes.length,path:name,name}
    commits++
    if (lose) {lose=false;return route.abort()}
    return reply({content:{sha}},201)
  })
  return context
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const wire=[],errors=[]
const edit=p=>p.getByLabel('Texte de la publication',{exact:true}).first()
const synced=p=>expect(p.locator('.tb-sync strong').first()).toHaveText('À jour',{timeout:28000})
const waitLocal=p=>expect(p.getByText('Profil enregistré sur cet appareil',{exact:true})).toBeVisible()
const click=(p,s)=>p.getByRole('button',{name:s,exact:true}).click()
async function open(context,create=false,wrong=false) {
  const page=await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',req=>wire.push(req.url()+' '+(req.postData()||'')))
  await page.goto(base)
  if (create) {
    await page.locator('summary').filter({hasText:'Profil privé local'}).click()
    await page.getByLabel('Nom du profil',{exact:true}).fill('fiction-private')
    await page.getByLabel('Phrase secrète locale').fill('exemple-sans-valeur')
    await click(page,'Créer le profil')
  }
  const title=create?'Activer la synchronisation GitHub':'Ouvrir un profil synchronisé'
  await page.locator('summary').filter({hasText:title}).click()
  await page.getByLabel('Nom synchronisé').fill('fiction-private')
  await page.getByLabel('Phrase synchronisée').fill(wrong?'incorrect-test':'exemple-sans-valeur')
  await page.getByLabel('Jeton GitHub').fill(fake)
  await click(page,title)
  if (wrong) {await expect(page.getByRole('alert')).toBeVisible();await page.close();return}
  await page.locator('.tb-sync').waitFor()
  await edit(page).waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow')
  return page
}
try {
  const phone=await device(360)
  const pc=await device(1366)
  let a=await open(phone,true)
  await synced(a)
  const first=blob
  await edit(a).fill('sample-private-A')
  await waitLocal(a);await synced(a)
  assert.equal(commits,2)
  await open(pc,false,true)
  const b=await open(pc)
  await expect(edit(b)).toHaveValue('sample-private-A')
  await synced(b)
  for(const [from,to,tag] of [[b,a,'B'],[a,b,'C']]) {
    const start=Date.now()
    await edit(from).fill('sample-private-'+tag)
    await waitLocal(from)
    const saved=Date.now()
    await expect(edit(to)).toHaveValue('sample-private-'+tag,{timeout:42000})
    console.log(tag==='B'?'PC → mobile':'Mobile → PC','enregistrement → affichage',Date.now()-saved,'ms · saisie → affichage',Date.now()-start,'ms')
    await synced(from)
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
  await click(a,'Conserver les deux et utiliser la version locale')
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
  lose=true
  await edit(b).fill('sample-private-lost')
  await expect(b.locator('.tb-sync strong').first()).toHaveText('Échec',{timeout:28000})
  assert(!lose)
  const count=commits
  await click(b,'Réessayer')
  await synced(b)
  assert.equal(commits,count)
  repo.private=false
  await click(b,'Réessayer')
  await expect(b.getByText(/confidentialité/)).toBeVisible()
  repo.private=true
  const good=blob
  for (const invalid of [first,{...good,content:btoa('invalid')}]) {
    await click(b,'Réessayer')
    await synced(b)
    blob=invalid
    await click(b,'Réessayer')
    await expect(b.locator('.tb-sync strong').first()).toHaveText('Échec')
    await expect(edit(b)).toHaveValue('sample-private-lost')
    assert.equal(commits,count)
    blob=good
  }
  await click(b,'Réessayer')
  await synced(b)
  fault=429
  await click(b,'Réessayer')
  await expect(b.getByText(/Limite GitHub|Reprise GitHub/)).toBeVisible()
  assert(await b.evaluate(()=>Number(localStorage.getItem('tb-github-resume'))>Date.now()))
  fault=0
  await b.evaluate(()=>localStorage.removeItem('tb-github-resume'))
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
  fault=401
  await click(b,'Réessayer')
  await expect(b.getByText(/Jeton expiré/)).toBeVisible()
  await expect(b.locator('.tb-sync strong').first()).toHaveText('Reconnexion nécessaire')
  await click(b,'Verrouiller le profil')
  await expect(b.locator('.tb-sync')).toHaveCount(0)
  fault=0
  await b.close()
  const local=await pc.newPage()
  await local.goto(base)
  await local.locator('summary').filter({hasText:'Ouvrir un profil synchronisé'}).click()
  await local.getByLabel('Nom synchronisé').fill('fiction-private')
  await local.getByLabel('Phrase synchronisée').fill('exemple-sans-valeur')
  await click(local,'Ouvrir la copie locale sans connexion')
  await expect(local.locator('.tb-sync strong').first()).toHaveText('Synchronisation désactivée')
  await expect(edit(local)).toHaveValue('sample-private-local-quota')
  await local.close()
  const restored=await open(pc)
  await expect(edit(restored)).toHaveValue('sample-private-local-quota')
  assert(!/sample-private|fiction-private|exemple-sans-valeur|github_pat_/.test(wire.join('')))
  for (const context of [phone,pc]) assert(!/sample-private|fiction-private|exemple-sans-valeur|github_pat_/.test(JSON.stringify(await context.storageState())))
  assert(wire.every(line=>line.startsWith(staticBase)||line.startsWith('https://api.github.com/')||line==='https://raw.githubusercontent.com/madmax91310/shinny-potato/radar-data/summary.json '))
  assert.equal(restored.url(),base)
  await expect(restored.locator('a[href*="chatgpt.site"]')).toHaveCount(0)
  assert.deepEqual(errors,[])
  console.log('Isolated Chromium / simulated GitHub Contents API OK')
} finally { await browser.close() }

import {chromium,expect} from 'playwright/test'
import {readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {resolve,extname} from 'node:path'
import assert from 'node:assert/strict'
const server=spawn(process.execPath,['scripts/preview.mjs','--port','4496'],{cwd:'services/tweet-bank-private'})
const site='https://epargnant-libre-mes-tweets.vvairat.chatgpt.site'
const pages='https://madmax91310.github.io/shinny-potato/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
 const context=await browser.newContext({viewport:{width:390,height:900}})
 const blocked=[]
 await context.route('**/*',async route=>{
   const req=route.request(), url=new URL(req.url())
   if (req.url().startsWith(pages)) {
     const file=resolve('dist',url.pathname.slice('/shinny-potato/'.length))
     if(!file.startsWith(resolve('dist')+'/')) return route.abort()
     const type={'.js':'text/javascript','.css':'text/css','.json':'application/json'}[extname(file)]
     try {return await route.fulfill({contentType:type||'text/html',body:await readFile(type?file:'dist/index.html')})}
     catch {return route.abort()}
   }
   if (url.origin!==site) return route.abort()
   if (/secret-test|passage-test|texte-fictif/.test(req.url()+' '+req.postData())) blocked.push('plaintext')
   const response=await fetch('http://127.0.0.1:4496'+url.pathname,{method:req.method(),
     headers:{origin:'http://127.0.0.1:4496','content-type':'application/json'},body:req.postData()})
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})
 })
 const p=await context.newPage()
 await p.goto(pages+'banque-tweets')
 await p.getByText(/Profil privé local/).click()
 await p.getByLabel('Nom du profil').fill('passage-test')
 await p.getByLabel('Phrase secrète locale').fill('secret-test-fictif')
 await p.getByText('Créer le profil',{exact:true}).click()
 await p.getByRole('button',{name:'Verrouiller le profil'}).waitFor()
 await p.getByLabel('Texte de la publication',{exact:true}).first().fill('texte-fictif <b>HTML</b>')
 await p.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
 const opened=p.waitForEvent('popup')
 await p.getByText('Activer la synchronisation',{exact:true}).click()
 const q=await opened
 await q.getByLabel('Nom du profil').fill('passage-test')
 await q.getByLabel('Phrase secrète').fill('secret-test-fictif')
 await q.getByText('Raccorder ma copie chiffrée',{exact:true}).click()
 await q.getByText('À jour',{exact:true}).first().waitFor()
 await expect(q.getByLabel('Texte de la publication',{exact:true}).first()).toHaveValue('texte-fictif <b>HTML</b>')
 await expect(q.getByText('Exporter la sauvegarde chiffrée avant raccordement')).toBeVisible()
 // A subsequent visit must reuse this tab. The local escape hatch clears
 // the device preference without clearing its original encrypted profile.
 await q.close()
 await p.goto(pages+'banque-tweets')
 await p.waitForURL(site+'/vault')
 await p.getByText('Banque locale',{exact:true}).click()
 await p.getByText(/Profil privé local/).waitFor()
 await p.goto(pages+'banque-tweets')
 await p.getByText(/Profil privé local/).click()
 await p.getByLabel('Nom du profil').fill('passage-test')
 await p.getByLabel('Phrase secrète locale').fill('secret-test-fictif')
 await p.getByText('Ouvrir le profil',{exact:true}).click()
 await expect(p.getByLabel('Texte de la publication',{exact:true}).first()).toHaveValue('texte-fictif <b>HTML</b>')
 assert.deepEqual(blocked,[])
 console.log('Isolated Pages-to-Sites encrypted handoff OK')
} finally { await browser.close();server.kill() }

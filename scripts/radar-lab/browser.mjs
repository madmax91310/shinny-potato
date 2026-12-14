import {chromium} from 'playwright'
import {createServer} from 'vite'
import {cases} from './scenario.mjs'
import {start,processPass,report} from './pipeline.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const replay=report(cases.reduce((run,input)=>processPass(run,input),start(cases[0].now)))
const payload=process.argv[4]?readFileSync(process.argv[4]):Buffer.from(JSON.stringify(replay))
assert.deepEqual(JSON.parse(payload),JSON.parse(JSON.stringify(replay)))
const server=await createServer({server:{host:'127.0.0.1',port:4418,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  const violations=[],errors=[],gallery=[]
  for(const width of [320,390,768,1366]){
    const page=await browser.newPage({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write']})
    await page.route('**/*',r=>{
      const url=new URL(r.request().url())
      if(url.hostname==='127.0.0.1' && r.request().method()==='GET')return r.continue()
      violations.push(url.pathname)
      return r.abort()
    })
    await page.addInitScript(()=>{window.Notification=class {constructor(){throw Error('Notification interdite')}}})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:4418/shinny-potato/radar-editorial?simulation=locale',{timeout:120000})
    const root=page.locator('.daily-preview')
    await root.waitFor({timeout:60000})
    const scenario=root.locator('select')
    const button=name=>root.getByRole('button',{name,exact:true}).first()
    async function capture(){
      await page.evaluate(()=>window.scrollTo(0,0))
      const box=await root.boundingBox()
      return page.screenshot({clip:box,fullPage:true,animations:'disabled'})
    }
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    for(const mode of ['complete','empty','partial','stale']){
      await scenario.selectOption(mode)
      await fit()
      assert.equal(await root.locator('article:visible').count(),['empty','stale'].includes(mode)?0:2)
      if(width===390)gallery.push('<figure><figcaption>'+await scenario.locator('option:checked').innerText()+'</figcaption><img alt="'+mode+'" src="data:image/png;base64,'+(await capture()).toString('base64')+'"></figure>')
    }
    await scenario.selectOption('complete')
    assert.equal(await root.locator('a').first().getAttribute('href'),'https://banque.example.invalid/pea')
    await button('Copier l’angle').click()
    await root.getByText('Angle copié').waitFor()
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/nouveau PEA/)
    await button('Conserver').click()
    await button('Écarté').click()
    await page.reload()
    await root.waitFor()
    assert.equal(await root.locator('article:visible').count(),1)
    await root.getByText(/Décisions locales/).click()
    await button('Rétablir').click()
    await button('Traité').click()
    assert.equal(await root.locator('article:visible').count(),1)
    await root.locator('input').setInputFiles({name:'mobile.json',mimeType:'application/json',buffer:payload})
    const frames=root.getByLabel('Passage')
    await frames.waitFor()
    assert.match(await root.locator('article:visible').innerText(),/PEA Jeunes/)
    await button('Écarté').click()
    await frames.selectOption('4')
    await root.getByText('Versions précédentes').click()
    assert.match(await root.locator('article:visible').innerText(),/attaque maîtrisée/)
    for(const i of [4,5,0]){
      await frames.selectOption(String(i))
      if(i===0){
        await root.getByText(/Décisions locales/).click()
        await button('Rétablir').click()
      }
      await fit()
      if(width===390){
        const shot=await capture()
        if(process.argv[3])writeFileSync(process.argv[3]+'/passage-'+i+'.png',shot)
        gallery.unshift('<figure><figcaption>Reconstitution · '+await frames.locator('option:checked').innerText()+'</figcaption><img alt="Rejeu" src="data:image/png;base64,'+shot.toString('base64')+'"></figure>')
      }
    }
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')}})
    await button('Traité').click()
    await root.getByText(/Stockage local indisponible/).waitFor()
    await root.locator('h2').first().evaluate(h=>{h.textContent='Épargnant'.repeat(35)})
    await fit()
    await page.close()
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(violations,[])
  if(process.argv[2])writeFileSync(process.argv[2],'<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Radar · démonstration</title><style>body{font:16px system-ui;color:#12383a;margin:16px}main{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;width:370px;max-width:100%}img{width:100%}figcaption{font-weight:bold;margin:10px}</style><h1>Radar · démonstration hors ligne</h1><p>Captures Chromium à 390 px. Reconstitutions avec horaires simulés puis exemples fictifs. Aucun envoi.</p><main>'+gallery.join('')+'</main>')
  console.log('Quatre largeurs et quatre états vérifiés')
}finally{await browser.close();await server.close()}

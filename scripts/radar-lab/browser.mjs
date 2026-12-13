import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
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
    await page.goto('http://127.0.0.1:4418/shinny-potato/radar-editorial?simulation=locale')
    const root=page.locator('.daily-preview')
    await root.waitFor({timeout:60000})
    const scenario=root.locator('select')
    const button=name=>root.getByRole('button',{name,exact:true}).first()
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    for(const mode of ['complete','empty','partial','stale']){
      await scenario.selectOption(mode)
      await fit()
      assert.equal(await root.locator('article:visible').count(),['empty','stale'].includes(mode)?0:2)
      if(width===390)gallery.push('<figure><figcaption>'+await scenario.locator('option:checked').innerText()+'</figcaption><img alt="'+mode+'" src="data:image/png;base64,'+(await root.screenshot()).toString('base64')+'"></figure>')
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
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')}})
    await button('Traité').click()
    await root.getByText(/Stockage local indisponible/).waitFor()
    await root.locator('h2').first().evaluate(h=>{h.textContent='Épargnant'.repeat(35)})
    await fit()
    await page.close()
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(violations,[])
  if(process.argv[2])writeFileSync(process.argv[2],'<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Radar · démonstration</title><style>body{font:16px system-ui;color:#12383a;margin:16px}main{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;width:370px;max-width:100%}img{width:100%}figcaption{font-weight:bold;margin:10px}</style><h1>Radar · démonstration hors ligne</h1><p>Captures Chromium à 390 px. Scénarios fictifs. Aucun envoi.</p><main>'+gallery.join('')+'</main>')
  console.log('Quatre largeurs et quatre états vérifiés')
}finally{await browser.close();await server.close()}

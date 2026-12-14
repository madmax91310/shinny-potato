import {chromium} from 'playwright'
import {createServer} from 'vite'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2])
const server=await createServer({server:{host:'127.0.0.1',port:4419,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try{
  const blocked=[]
  for(const width of [320,390]){
    const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'})
    p.on('pageerror',err=>blocked.push(err.message))
    await p.route('**/*',r=>{
      if(new URL(r.request().url()).origin==='http://127.0.0.1:4419'&&r.request().method()==='GET')return r.continue()
      blocked.push(r.request().url())
      return r.abort()
    })
    await p.addInitScript(()=>{window.Notification=class{constructor(){throw Error('Livraison')}}})
    await p.goto('http://127.0.0.1:4419/shinny-potato/radar-editorial?simulation=locale',{waitUntil:'domcontentloaded',timeout:90000})
    const root=p.locator('.daily-preview')
    await root.waitFor({timeout:90000})
    await root.locator('input').setInputFiles(dir+'/demo.json')
    for(const i of [0,1,2]){
      await root.getByLabel('Passage').selectOption(String(i))
      await root.getByText(i===0?/0,20 %/:/Rectification/).first().waitFor()
      if(i===1)await root.getByText('Versions précédentes').click()
      if(i===2){
        await root.getByText(/Couverture partielle/).first().waitFor()
        assert.doesNotMatch(await root.innerText(),/Aucune nouveauté/)
      }
      assert.equal(await root.locator('article:visible').count(),1)
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.evaluate(()=>window.scrollTo(0,0))
      await p.screenshot({path:dir+'/'+width+'-'+i+'.png',clip:await root.boundingBox(),fullPage:true,animations:'disabled'})
    }
    await p.close()
  }
  assert.deepEqual(blocked,[])
  console.log('320 et 390 px · 6 captures · 0 requête externe')
}finally{await browser.close();await server.close()}

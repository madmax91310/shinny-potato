import {chromium,expect} from 'playwright/test'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const service='http://127.0.0.1:4479'
const site='https://recette-banque-1546.vvairat.chatgpt.site'
const server=spawn(process.execPath,['scripts/preview.mjs','--port','4479'],{stdio:'ignore'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
let leak=false,code
async function open(width){
  const ctx=await browser.newContext({viewport:{width,height:900}})
  await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin!==site)return route.abort()
    const body=req.postData()
    if((req.url()+body).includes('Essai fictif')||(code&&(req.url()+body).includes(code)))leak=true
    const response=await fetch(service+url.pathname,{method:req.method(),headers:{origin:service,'content-type':'application/json'},body})
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})
  })
  const p=await ctx.newPage()
  await p.goto(site+'/vault?recette=1')
  return p
}
try{
  for(let i=0;;i++){
    try{if((await fetch(service+'/vault')).ok)break}catch{}
    assert(i<100)
    await new Promise(resolve=>setTimeout(resolve,150))
  }
  const phone=await open(360),pc=await open(1366)
  await phone.getByText('Démarrer sur le téléphone').click()
  code=(await phone.locator('.tb-sync b').first().innerText()).replaceAll(' ','')
  assert(/^[a-f0-9]{20}$/.test(code))
  await pc.locator('input[name=pair]').fill(code)
  await pc.getByText('Rejoindre sur ordinateur').click()
  for(const p of [phone,pc]){
    await p.getByText('Échanges terminés').waitFor({timeout:90000})
    const times=await p.getByText(/Allers-retours mesurés/).innerText()
    assert.equal(times.match(/\d+/g).length,3)
    console.log(p.viewportSize().width,times)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert(!JSON.stringify(await p.context().storageState()).includes(code))
    await p.getByRole('button',{name:'Verrouiller le profil'}).click()
    await expect(p.getByText('Démarrer sur le téléphone')).toBeVisible()
  }
  assert(!leak)
}finally{await browser.close();server.kill()}

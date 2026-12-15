import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { extname } from 'node:path'
import { TOOLS } from '../src/tools.js'

const base = '/shinny-potato'
const review = '/donnees-a-revoir'
const budget = '/le-budget-de'
const routes = ['/',review,budget,'/?vue=ensemble','/?vue=recherche','/tweet-midi',
  ...TOOLS.map(t=>t.to).filter(path=>![budget,review].includes(path))]
const cache = new Map()
const mime = {js:'text/javascript',css:'text/css',json:'application/json',html:'text/html',svg:'image/svg+xml',woff2:'font/woff2'}
function asset(path) {
  if (!cache.has(path)) {
    const raw = readFileSync('dist/'+path)
    const ext = extname(path).slice(1)
    const body = ['js','json','css','svg','html'].includes(ext) ? gzipSync(raw) : raw
    cache.set(path,{body,headers:{
      'Content-Type':mime[ext] || 'image/'+ext,
      'Cache-Control':'max-age=600',
      ETag:'"'+createHash('sha256').update(raw).digest('hex')+'"',
      ...(body===raw?{}:{'Content-Encoding':'gzip'})
    }})
  }
  return cache.get(path)
}
async function run(engine,width) {
  let requests = []
  const server = createServer((req,res)=>{
    let path = new URL(req.url,'http://localhost').pathname.slice(base.length+1)
    if (!extname(path)) path='index.html'
    if (!existsSync('dist/'+path)) return res.writeHead(404).end()
    const {body,headers}=asset(path)
    const hit = req.headers['if-none-match']===headers.ETag
    requests.push([path, hit?304:200, hit?0:body.length])
    res.writeHead(hit?304:200,headers).end(hit?undefined:body)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port+base
  const browser=await engine.launch()
  try {
    for(const route of routes.slice(0,Number(process.env.LIMIT)||routes.length)){
      for(let i=0;i<Number(process.env.SERIES||5);i++){
        const page=await browser.newPage({viewport:{width,height:width===390?844:900},locale:'fr-FR',timezoneId:'Europe/Paris'})
        page.setDefaultTimeout(15000)
        await page.addInitScript(()=>{
          const NativeDate = Date
          window.Date = class extends NativeDate {
            constructor(...args){ super(...(args.length?args:[Date.now()])) }
            static now(){return NativeDate.parse("2026-12-15T12:00:00Z")}
          }
          performance.setResourceTimingBufferSize(4000)
          const fetchLocal=window.fetch
          window.fetch=(url,options)=>new URL(url.url||url,location.href).origin===location.origin
            ? fetchLocal(url,options) : Promise.resolve(new Response('{}',{status:503}))
        })
        async function sample(mode,path,start){
          requests=[]
          await page.evaluate(()=>performance.clearResourceTimings())
          const before=await page.evaluate(()=>performance.now())
          await start()
          const selector=path===review?'.dr-inbox':path===budget?'.budget-profiles-scope':path==='/'?'.home-calendar':'#workspace-main > :not(.workspace-loading,.workspace-error)'
          await page.locator(selector).first().waitFor({state:'attached'})
          const offset=mode==='cold'||mode==='warm'?0:before
          const ready=await page.evaluate(()=>performance.now())-offset
          if(path===review) await page.locator('.dr-inbox > [role=status]:has-text("Bilan provisoire")').waitFor({state:'hidden'})
          await page.evaluate(()=>document.fonts.ready.then(()=>true))
          await page.waitForFunction(()=>performance.now()-Math.max(0,...performance.getEntriesByType('resource').map(e=>e.responseEnd))>180)
          const data=await page.evaluate(offset=>({
            stable:performance.now()-offset,
            resources:performance.getEntriesByType('resource').filter(e=>e.name.startsWith(location.origin+'/')).map(e=>[
              new URL(e.name).pathname.slice(15),e.initiatorType,Math.round(e.startTime-offset),e.decodedBodySize,e.encodedBodySize,e.transferSize
            ])
          }),offset)
          appendFileSync(process.argv[2],JSON.stringify({engine:engine.name(),version:browser.version(),width,route,path,i,mode,ready,...data,requests})+'\n')
        }
        try {
          await sample('cold',route,()=>page.goto(origin+route,{waitUntil:'commit'}))
          await sample('warm',route,()=>page.reload({waitUntil:'commit'}))
          if(route==='/'){
            for(const path of [budget,review,review,review]){
              await sample('open',path,()=>page.evaluate(path=>{
                history.pushState({},'',path)
                dispatchEvent(new PopStateEvent('popstate'))
              },base+path))
              await sample('back','/',()=>page.goBack())
            }
          }
        } catch(e){ console.error(engine.name(),width,route,i,e.message.slice(0,170)) }
        await page.close()
      }
      console.log(engine.name(),width,route)
    }
  } finally {await browser.close();server.close()}
}
await Promise.all([chromium,webkit].flatMap(engine=>[1440,390].map(width=>run(engine,width))))

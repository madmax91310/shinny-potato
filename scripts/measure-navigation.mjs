import { chromium, webkit } from 'playwright'
import { appendFileSync } from 'node:fs'
import { serveNavigation } from './navigation-server.mjs'
import { TOOLS } from '../src/tools.js'

const base = '/shinny-potato'
const review = '/donnees-a-revoir'
const budget = '/le-budget-de'
const routes = ['/',review,budget,'/?vue=ensemble','/?vue=recherche','/tweet-midi',
  ...TOOLS.map(t=>t.to).filter(path=>![budget,review].includes(path))]
async function run(engine,width) {
  const {origin, requests, server} = await serveNavigation()
  const persistent=process.env.PERSISTENT==='1'
  const browser=persistent?null:await engine.launch()
  try {
    for(const route of routes.slice(0,Number(process.env.LIMIT)||routes.length)){
      for(let i=0;i<Number(process.env.SERIES||5);i++){
        const options={viewport:{width,height:width===390?844:900},locale:'fr-FR',timezoneId:'Europe/Paris'}
        const context=persistent?await engine.launchPersistentContext('',options):await browser.newContext(options)
        const page=await context.newPage()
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
          requests.length=0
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
          appendFileSync(process.argv[2],JSON.stringify({engine:engine.name(),persistent,version:context.browser()?.version(),width,route,path,i,mode,ready,...data,requests})+'\n')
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
        await context.close()
      }
      console.log(engine.name(),width,route)
    }
  } finally {await browser?.close();server.close()}
}
await Promise.all((process.env.PERSISTENT==='1'?[webkit]:[chromium,webkit]).flatMap(engine=>[1440,390].map(width=>run(engine,width))))

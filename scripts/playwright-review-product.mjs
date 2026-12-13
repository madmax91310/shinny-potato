import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {choose} from './card-selection.mjs'
import registry from '../src/data/automation-workflows.json' with {type:'json'}
const folder='test-artifacts/review-product';fs.mkdirSync(folder,{recursive:true})
const external=process.env.REVIEW_BASE_URL,server=external?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4398','--strictPort'],{stdio:'ignore'})
const base=external??'http://127.0.0.1:4398/shinny-potato'
const fresh=()=>new Date().toISOString()
const workflows=Object.fromEntries(Object.entries(registry).map(([id,c])=>[id,{name:c.name,completedAt:fresh(),status:'success',collectionStatus:'success',validationStatus:'success',dataFailures:{}}]))
const incidents=Object.fromEntries(Array.from({length:181},(_,i)=>{const id='fixture:'+i;return[id,{id,workflow:'fixture.yml',runId:1,attempt:1,failedSteps:[{job:'collect',step:'Read shared response'}],name:'Source-'+String(i).padStart(3,'0'),kind:'collection',dataId:'test-'+i,field:'Champ de recette',cause:'Échec de recette isolée',tools:['Outil de recette'],asOf:'2026-09',lastSuccessAt:'2026-10-22T10:00:00Z',attemptedAt:'2026-10-24T08:00:00Z',runUrl:'https://github.com/test/repo/actions/runs/1',sourceUrls:['https://example.com/source'],observations:[{cause:'Panne précédente',asOf:'2026-09'}]}]}))
const proofScope='a'.repeat(64);incidents['fixture:180'].evidence={file:'fixture.json',sha256:'b'.repeat(64),scopeRef:proofScope,scopeSummary:{expectedIdsCount:1}}
let snapshot={schemaVersion:1,reportScopeSchemaVersion:1,reportScopes:{[proofScope]:{kind:'targeted',expectedIds:['test-180'],requestedIds:['test-180']}},workflows,monitoring:{schemaVersion:1,checkedAt:fresh(),active:incidents,resolved:[{id:'archive-fixture',name:'Archive sans preuve isolée',field:'Ancienne donnée',cause:'Ancien échec sans preuve de réparation',resolvedAt:'2026-10-24T07:00:00Z'}]}},unavailable=false,badCoverage=false,badProjection=false
let browser,monitorConclusion='success'
const monitorPages=[]
try{
 for(let n=0;n<100;n++){try{if((await fetch(base+'/',{signal:AbortSignal.timeout(1000)})).ok)break}catch{}if(n===99)throw Error('Preview unavailable');await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true})
 const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/automation-status/automation-status.json',r=>unavailable?r.fulfill({status:503,body:'unavailable'}):r.fulfill({json:snapshot}))
 await page.route('https://api.github.com/**/actions/workflows/automation-status.yml/runs?**',r=>{
  const url=new URL(r.request().url());monitorPages.push(url.searchParams.get('page')??'1')
  assert.equal(url.searchParams.get('per_page'),'100')
  return r.fulfill({json:{workflow_runs:url.searchParams.get('page')==='2'?[{id:1,head_branch:'master',event:'schedule',status:'completed',conclusion:monitorConclusion,html_url:'https://github.com/test/repo/actions/runs/1'}]:Array.from({length:100},(_,i)=>({id:200-i,head_branch:'master',event:'workflow_run',status:'completed',conclusion:'skipped'}))}})
 })
 await page.route('**/data/data-review-inbox.json',r=>badProjection?r.fulfill({json:{...JSON.parse(fs.readFileSync('dist/data/data-review-inbox.json')),inventoryBlobSha:'b'.repeat(40)}}):r.continue())
 await page.route('**/data/asset-field-coverage.json',r=>badCoverage?r.fulfill({json:{schemaVersion:99}}):r.continue())
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'})
  const inbox=page.getByRole('region',{name:'Tous les problèmes de données'}),search=inbox.getByRole('searchbox',{name:'Recherche globale des problèmes'})
  assert.equal(await inbox.getByRole('heading',{name:'Archive sans preuve isolée · Ancienne donnée',exact:true}).count(),0,'Archives are outside the initial queue')
  await search.fill('Archive sans preuve isolée');await inbox.getByRole('heading',{name:'Archive sans preuve isolée · Ancienne donnée',exact:true}).waitFor()
  const allDownload=page.waitForEvent('download');await inbox.getByRole('button',{name:/Exporter tous les/}).click();const allFile=await allDownload;await allFile.saveAs(folder+'/complete-'+width+'.json');const all=JSON.parse(fs.readFileSync(folder+'/complete-'+width+'.json'));assert.equal(all.rows.reduce((n,r)=>n+r.signals.length,0),all.summary.signals);assert.equal(all.rows.length,all.summary.points);assert(all.rows.some(r=>r.kind==='archive'&&r.name==='Archive sans preuve isolée'));assert.equal(all.filters.kind,'all')
  await inbox.getByRole('button',{name:/Archives et preuves historiques à qualifier/}).click();await inbox.getByRole('status').filter({hasText:'points correspondant'}).waitFor()
  await search.fill('Source-180');await inbox.getByRole('heading',{name:'Source-180 · Champ de recette'}).waitFor()
  assert.equal(await inbox.locator('article').count(),1,'An entry beyond the first page remains searchable')
  assert((await inbox.innerText()).includes('2026-09'))
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('clipboard denied')}}}))
  await inbox.getByRole('button',{name:'Copier le diagnostic complet',exact:true}).click()
  const fallback=inbox.getByRole('textbox',{name:'Diagnostic complet à copier'});await fallback.waitFor()
  assert((await fallback.inputValue()).includes('2026-10-22T10:00:00Z'));assert((await fallback.inputValue()).includes('Panne précédente'))
  await inbox.getByText('Filtrer par classe, outil ou étape',{exact:true}).click();await choose(inbox.getByRole('group',{name:'Étape du problème',exact:true}),'Donnée / collecte')
  await choose(inbox.getByRole('group',{name:'Classe du problème',exact:true}),'action');await search.fill('Champ de recette');await inbox.getByRole('navigation',{name:'Pages des problèmes de données'}).getByRole('button',{name:'Dernière page'}).click()
  await inbox.getByRole('heading',{name:'Source-180 · Champ de recette'}).waitFor();assert(await inbox.getByRole('navigation',{name:'Pages des problèmes de données'}).getByRole('button',{name:'Dernière page'}).isDisabled())
  const download=page.waitForEvent('download');await inbox.getByRole('button',{name:/Exporter les 181 diagnostics/}).click();const file=await download;await file.saveAs(folder+'/all-'+width+'.json');const payload=JSON.parse(fs.readFileSync(folder+'/all-'+width+'.json'));assert.equal(payload.rows.length,181);assert.deepEqual(payload.reportScopes,snapshot.reportScopes);assert.equal(payload.rows.at(-1).signals[0].evidence.scopeRef,proofScope)
  await inbox.getByRole('checkbox',{name:'Regrouper les interventions démontrées, avec tous les champs et preuves'}).check();const group=inbox.locator('details').filter({has:page.locator('summary').filter({hasText:'181 points'})}).first();await group.locator('summary').first().click();assert((await group.innerText()).includes('Champ de recette'))
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  await page.screenshot({path:folder+'/queue-'+width+'.png',fullPage:false})
 }
 // Stale, missing, malformed and transport failure are never reassuring states.
 for(const [name,value]of [['absent',{schemaVersion:1,workflows}],['invalid',{schemaVersion:1,workflows,monitoring:{schemaVersion:1,active:[],resolved:[]}}],['stale',{schemaVersion:1,workflows,monitoring:{schemaVersion:1,checkedAt:'2020-01-01',active:incidents,resolved:[]}}]]){
  snapshot=value;await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'});const inbox=page.getByRole('region',{name:'Tous les problèmes de données'});await inbox.getByRole('alert').first().waitFor();assert((await inbox.innerText()).includes('moniteur')||(await inbox.innerText()).includes('Moniteur'));await page.screenshot({path:folder+'/monitor-'+name+'.png',fullPage:false})
 }
 unavailable=true;badCoverage=true;await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'});const inbox=page.getByRole('region',{name:'Tous les problèmes de données'});await inbox.getByRole('alert').first().waitFor();await inbox.getByRole('searchbox').fill('asset-field-coverage.json');await inbox.locator('article').first().waitFor()
 await inbox.getByRole('alert').filter({hasText:'asset-field-coverage.json'}).waitFor()
 const monitorLoaded=()=>page.waitForResponse(r=>r.url().includes('automation-status.yml/runs?')&&new URL(r.url()).searchParams.get('page')==='2')
 const restored=monitorLoaded()
 unavailable=false;badCoverage=false;snapshot={schemaVersion:1,workflows,monitoring:{schemaVersion:1,checkedAt:fresh(),active:{},resolved:[]}};await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'});await page.getByRole('region',{name:'Écarts financiers à expliquer'}).waitFor();
 await restored
 // The financial review and the monitor load independently.
 await inbox.getByText(/Chargement des preuves/).waitFor({state:'detached'})
 await inbox.getByRole('alert').first().waitFor({state:'detached',timeout:10000})
 assert.equal(await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('alert').count(),0)
 badProjection=true;await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'});await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('alert').filter({hasText:'Projection des incidents différente'}).waitFor();await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('searchbox',{name:'Recherche globale des problèmes'}).fill('Projection des incidents différente');await page.getByRole('region',{name:'Tous les problèmes de données'}).locator('article').first().waitFor()
 badProjection=false;await page.goto(base+'/donnees-a-revoir',{waitUntil:'networkidle'});await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('searchbox',{name:'Recherche globale des problèmes'}).fill('Projection des incidents différente');assert.equal(await page.getByRole('region',{name:'Tous les problèmes de données'}).locator('article').count(),0)
 monitorConclusion='failure';await page.reload({waitUntil:'networkidle'})
 await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('alert').filter({hasText:'Dernière exécution de la surveillance en échec'}).waitFor()
 monitorConclusion='success';await Promise.all([monitorLoaded(),page.reload({waitUntil:'networkidle'})])
 // The financial review and the monitor load independently.
 await inbox.getByText(/Chargement des preuves/).waitFor({state:'detached'})
 await inbox.getByRole('alert').first().waitFor({state:'detached',timeout:10000})
 assert.equal(await page.getByRole('region',{name:'Tous les problèmes de données'}).getByRole('alert').count(),0)
 assert(monitorPages.includes('2'),'Read past a full page of skipped workflow events')
 assert.deepEqual(errors,[])
 fs.writeFileSync(folder+'/results.json',JSON.stringify({desktop:true,mobile:true,all181Accessible:true,diagnosticFallback:true,allFilteredExported:true,sharedProofScopesExported:true,monitorFaults:['absent','invalid','stale','network'],invalidCoverage:true,staleConsumerProjection:true,recovery:true,pageErrors:errors},null,2)+'\n')
 console.log('Review product: desktop/mobile, exhaustive pagination/search/export/copy, monitor faults, isolated report failure and recovery verified.')
}finally{await browser?.close();server?.kill()}

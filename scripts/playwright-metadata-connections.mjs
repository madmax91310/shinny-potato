import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {getPreferredInstrumentListing} from '../src/data/instrument-listings.js'
import {ETFS,ETF_PUBLICATION_DATA} from '../src/pages/etf-sheets/records.js'
import {DEFAULT_THEMES} from '../src/data/etf-themes.js'
import {getPublicationText} from '../src/pages/tweet-midi/formats/comparatif/model.js'
const records=JSON.parse(readFileSync('src/data/automated-instrument-metadata.json'))
const connectedPea=Object.entries(records).filter(([isin,r])=>/^https:\/\/(?:www\.quantalys\.com\/Fonds\/[1-9]\d*|extraetf\.com\/fr\/etf-profile\/[A-Z0-9]+|etf\.dws\.com\/api\/pdp\/fr-fr\/etf\/[A-Z0-9]+\/pdpMetaTagsTealium)$/.test(r.pea?.sourceUrl??'')&&DEFAULT_THEMES.some(t=>t.etfs.some(f=>f.isin===isin))).map(([isin])=>isin).slice(0,3)
const isins=[...new Set([...connectedPea,'IE00BP3QZ601','LU1681038672','LU1681040223','IE000DQLYVB9','IE000716YHJ7','IE0000QLH0G6','IE00B579F325','IE00BD6FTQ80','IE00B4K6B022','FR0011550185','FR0011550193','IE000L2SA8K5','IE00BK5BQT80','IE00BD4TXV59','IE000QDFFK00'])]
const server=spawn('node',['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4390'],{stdio:'ignore'})
const base='http://127.0.0.1:4390/shinny-potato'
let browser
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})})
 await mkdir('test-artifacts/metadata-connections',{recursive:true})
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  for(const isin of isins){
   const listing=getPreferredInstrumentListing(isin)
   assert(listing?.sourceUrl&&listing.checkedAt,isin+': qualified common listing')
   assert(records[isin]?.listings?.value.length,isin+': renewable registry listing')
   await page.goto(base+'/fiches-etf?isin='+isin,{waitUntil:'networkidle'})
   await page.locator('.workspace-view-switch').first().waitFor({state:'attached'})
   if(await page.getByRole('button',{name:'Aperçu',exact:true}).isVisible())await page.getByRole('button',{name:'Aperçu',exact:true}).click()
   await page.getByRole('tab',{name:'Texte',exact:true}).click()
   await page.locator('.es-details summary').click()
   const facts=page.locator('.es-details .es-facts')
   await facts.getByText('ISIN : '+isin,{exact:true}).waitFor()
   const text=await facts.innerText()
   assert(text.includes('Cotation : '+listing.exchange+' · '+listing.currency),isin+': exact preferred venue and currency reach the sheet')
   // Le détail ne qualifie le PEA que sur preuve émetteur. Le CTO
   // figure dans le texte copiable et ne découle pas du statut PEA.
   const proof=ETF_PUBLICATION_DATA[isin].pea
   const age=Date.parse(new Date().toISOString().slice(0,10))-Date.parse(proof?.checkedAt)
   const eligible=proof?.issuer && !proof.conflict && age>=0 && age<=93*86400000 &&
     typeof proof.eligible==='boolean' ? proof.eligible : null
   const label=eligible===null?'PEA à vérifier':eligible?'PEA éligible':'Hors PEA'
   const lines=await facts.locator('li').allTextContents()
   assert.deepEqual(lines.filter(line=>/^(PEA éligible|Hors PEA|PEA à vérifier)/.test(line))
     .map(line=>line.split(' · ')[0]),[label],isin+': qualification PEA')
   const source=page.getByRole('link',{name:'Source du statut PEA',exact:true})
   assert.equal(await source.count(),eligible===null?0:1,isin)
   if(eligible!==null)assert.equal(await source.getAttribute('href'),proof.source,isin)
   const account=(await page.locator('.es-post-text').innerText()).split('\n').filter(line=>line.startsWith('🏦 '))
   const cto=ETFS.find(e=>e.isin===isin).cto
   const prefix=eligible===null?'':eligible?'PEA : ✅ | ':'PEA : ❌ | '
   assert.deepEqual(account,['🏦 '+prefix+'CTO : '+(cto?'✅':'❌')],isin+': comptes dans le texte copiable')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false)
   if(['IE000DQLYVB9','IE000716YHJ7','IE00B4K6B022','FR0011550185','IE00BK5BQT80','IE00BD4TXV59','IE000QDFFK00'].includes(isin))await page.screenshot({path:'test-artifacts/metadata-connections/'+isin+'-'+width+'.png',fullPage:true})
  }
  const theme=DEFAULT_THEMES.find(t=>t.etfs.some(f=>connectedPea.includes(f.isin)))??DEFAULT_THEMES.find(t=>t.etfs.some(f=>f.isin==='IE00BK5BQT80'))
  assert(theme,'A real comparison contains the newly documented PEA share')
  await page.goto(base+'/comparatif-etf?subject='+encodeURIComponent(theme.id),{waitUntil:'networkidle'})
  await page.locator('.workspace-view-switch').first().waitFor({state:'attached'})
  if(await page.getByRole('button',{name:'Aperçu',exact:true}).isVisible())await page.getByRole('button',{name:'Aperçu',exact:true}).click()
  await page.getByRole('tab',{name:'Texte',exact:true}).click()
  await page.waitForFunction(isin=>document.querySelector('pre')?.textContent.includes(isin),theme.etfs[0].isin)
  assert.equal((await page.locator('pre').innerText()).trim(),getPublicationText(theme.id).trim())
  await page.screenshot({path:'test-artifacts/metadata-connections/comparison-'+width+'.png',fullPage:true})
  await page.getByRole('tab',{name:'Image',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.publication-image-stage img')?.naturalWidth>=1000)
  assert.deepEqual(errors,[]);await page.close()
 }
 console.log('Renewed exact listings and PEA statuses verified in real sheets and comparisons on desktop and mobile.')
}finally{await browser?.close();server.kill()}


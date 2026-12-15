import './test-report-reader.mjs'
import { ISSUE_KINDS } from '../src/pages/data-review/review-inbox.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { serveNavigation } from './navigation-server.mjs'

const sizes = JSON.parse(readFileSync('dist/.vite/data-bytes.json'))
const budget = path => sizes[path]?.budgetCatalog
const financial = 'data/financial-reconciliation.json'
const reports = [financial,'data/data-review-inbox.json','data/asset-field-coverage.json','data/publication-manifest.json']
let failBudget = true, change = ''
const { server, requests, origin } = await serveNavigation((path,req,res) => {
  if (budget(path) && failBudget) {
    failBudget = false
    res.writeHead(503).end()
    return true
  }
  if (path === financial && change) {
    if (change === 'failure') res.writeHead(503).end()
    else res.writeHead(200,{'Content-Type':'application/json',ETag:'"empty"'}).end(JSON.stringify({
      schemaVersion:1,rows:[],summary:{total:0,open:0,correctedWithResidual:0}
    }))
    return true
  }
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:390,height:844}})
  await page.addInitScript(() => {
    const original = window.fetch
    window.fetch = (url,options) => {
      const target = new URL(url.url || url,location.href)
      if (target.origin === location.origin) return original(url,options)
      const checkedAt = new Date(Date.now() - (localStorage.stale ? 86400000 : 60000)).toISOString()
      const run = {id:1,head_branch:'master',event:'schedule',status:'completed',conclusion:'success'}
      return Promise.resolve(Response.json(target.hostname === 'api.github.com' ? {workflow_runs:[run]} :
        {schemaVersion:1,workflows:{},monitoring:{schemaVersion:1,active:{},resolved:[],checkedAt}}))
    }
  })
  await page.goto(origin+'/')
  await page.locator('.home-calendar').waitFor()
  assert(failBudget && !requests.some(([path])=>budget(path)))
  await page.locator('.library-nav a[href*="vue=recherche"]:visible').first().click()
  await page.locator('.library-list a[href$="/le-budget-de"]').click()
  await page.locator('.workspace-error button').click()
  await page.locator('.budget-profiles-scope').waitFor()
  assert(!failBudget && requests.some(([path])=>budget(path)))
  await page.goBack()
  await page.locator('.library-list').waitFor()

  async function settled() {
    await page.locator('.dr-category-counts').waitFor()
    return page.locator('.dr-category-counts strong').allTextContents()
  }
  function check(status) {
    for (const name of reports) {
      assert.deepEqual(requests.filter(([path])=>path===name).map(row=>row[1]),[status],name)
    }
    requests.length=0
  }
  await page.goto(origin+'/donnees-a-revoir')
  const counts = await settled()
  await page.getByText('Bilan stabilisé',{exact:false}).first().waitFor()
  check(200)
  await page.reload()
  assert.deepEqual(await settled(),counts)
  check(304)
  change='empty'
  await page.reload()
  await settled()
  await page.getByText('0 écarts financiers encore inexpliqués',{exact:true}).waitFor()
  change='failure'
  await page.reload()
  await settled()
  await page.locator('.dr-health-error').filter({hasText:'HTTP 503'}).waitFor()
  const uncertain = await page.locator('.dr-category-counts strong').allTextContents()
  assert(!uncertain.includes('0'))
  const monitoring = Object.keys(ISSUE_KINDS).indexOf('monitoring')
  assert.equal(Number(uncertain[monitoring]), Number(counts[monitoring]) + 1)
  for (const [index, count] of counts.entries()) {
    if (count === '0' && index !== monitoring) assert.equal(uncertain[index], '—')
  }
  change=''
  await page.evaluate(()=>{localStorage.stale='true'})
  await page.reload()
  await settled()
  await page.locator('.dr-health-error').filter({hasText:'Moniteur périmé'}).waitFor()
  await page.evaluate(()=>localStorage.removeItem('stale'))
  await page.reload()
  assert.deepEqual(await settled(),counts)
  await page.getByText('Bilan stabilisé',{exact:false}).first().waitFor()
  console.log('Home, retry, history, single requests, revalidation, new version, outage, stale monitor and recovery verified.')
} finally {
  await browser.close()
  server.close()
}

// Run against the same immutable dist on loopback. No external publication.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {choose} from './card-selection.mjs'
import levels from '../src/data/anniversary-levels.json' with {type:'json'}

const base = process.env.AUDIT_BASE ?? 'http://127.0.0.1:4173/shinny-potato'
assert.equal(new URL(base).hostname, '127.0.0.1')
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  for (const id of ['etfLU1737652823Nav','etfCH0454664001Nav','nasdaq100','roche']) {
    const row = levels[id], limit = Date.parse(row.asOf) + row.maxAgeDays * 86400000
    const page = await browser.newPage({viewport:{width:1366,height:960}})
    const errors = []
    page.on('pageerror',err=>errors.push(err.message))
    await page.clock.setFixedTime(new Date(limit - 60000))

    async function select() {
      await page.goto(base+'/il-y-a-x-ans?asset='+id,{waitUntil:'networkidle'})
      await choose(page.locator('#subject-select'),id)
      await choose(page.locator('#secondary-select'),'1')
      await page.getByRole('button',{name:/Générer$/}).first().click()
      await page.locator('#niveau-actuel').waitFor()
    }
    const input=page.locator('#niveau-actuel')
    async function refused() {
      await page.waitForFunction(()=>document.querySelector('#niveau-actuel')?.value==='',null,{polling:50})
      assert.equal(await page.locator('.publication-image-stage img').count(),0)
      assert.equal(await page.getByText('Télécharger cet aperçu',{exact:true}).count(),0)
      await page.getByRole('tab',{name:'Texte',exact:true}).click()
      await page.locator('pre').filter({hasText:'indisponible'}).waitFor()
      for (const word of ['copier','télécharger']) assert(await page.getByRole('button',{name:new RegExp('Renseigne.*'+word)}).isDisabled())
    }
    await select()
    assert.equal(Number(await input.inputValue()),row.value)
    await page.getByRole('tab',{name:'Image',exact:true}).click()
    await page.locator('.publication-image-stage img').waitFor()
    await page.clock.setFixedTime(new Date(limit))
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")))
    assert.equal(Number(await input.inputValue()),row.value)
    await page.clock.setFixedTime(new Date(limit+1))
    await refused()
    await select()
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
    await refused()
    if (id === 'etfLU1737652823Nav' && Date.parse(levels.nasdaq100.asOf) > Date.parse(row.asOf)) {
      // The mixed tool must not allow a valid second leg to revive an expired first leg.
      await page.goto(base+'/tweet-midi',{waitUntil:'networkidle'})
      await page.getByRole('button',{name:'Il y a X ans',exact:true}).click()
      await page.getByRole('button',{name:'Comparatif (2 actifs)',exact:true}).click()
      await choose(page.locator('#subject-select-a'),id)
      await choose(page.locator('#subject-select-b'),'nasdaq100')
      await choose(page.locator('#secondary-select'),'1')
      await page.getByRole('button',{name:/Générer$/}).first().click()
      await page.locator('pre').filter({hasText:'indisponible'}).waitFor()
      // Pairs are canonicalized independently of picker order.
      assert.equal(await page.getByLabel(/Niveau actuel.*Amundi FTSE EPRA/).inputValue(),'')
      assert.equal(Number(await page.getByLabel(/Niveau actuel.*Nasdaq-100/).inputValue()),levels.nasdaq100.value)
      assert.equal(await page.getByRole('button',{name:/Renseigne.*(copier|télécharger)/,disabled:true}).count(),2)
      console.log('Mixed comparison suspended, valid Nasdaq retained')
    }
    assert.deepEqual(errors,[])
    console.log(id, 'closed interval, open tab, preview, same-context reload, text and downloads OK')
    await page.close()
  }
} finally { await browser.close() }

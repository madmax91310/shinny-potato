// Run after npm run build. Exercise the built route with the real controls,
// clipboard, both download actions, and a live image tab during transitions.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { choose } from './card-selection.mjs'
import { buildTweetText, derive, fmtEUR } from '../src/pages/investment-calculator/lib.js'
import { buildCrisisTweet, compareCrisis } from '../src/pages/investment-calculator/crisis.js'

const url = 'http://127.0.0.1:4336/shinny-potato/calculateur-investissement'
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4336', '--strictPort'], { stdio:'ignore' })
let browser
try {
  for (let i=0; i<100; i++) {
    try { if ((await fetch(url)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
  for (const width of [375,390,1440]) {
    const p = await browser.newPage({ viewport: {width, height:900}, permissions:['clipboard-read','clipboard-write'] })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    const button = name => p.getByRole('button', {name,exact:true})
    const group = name => p.getByRole('group', {name,exact:true})
    const currency = group('Devise de l’investissement')
    const view = async name => { if (width < 500) await button(name).click() }
    const tab = name => p.getByRole('tab', {name,exact:true}).click()
    const img = p.locator('.publication-image-stage img')
    await p.goto(url + '?asset=msciWorld')
    await currency.waitFor()
    assert.equal(await currency.getAttribute('data-value'),'EUR')
    await p.locator('.ic-amount-wrap input').fill('100')
    await button('Mensuel (DCA)').click()
    const state = {assetId:'msciWorld',startYear:2020,startMonth:1,mode:'dca',amountRaw:'100',currency:'EUR',overridePriceRaw:''}
    let previous
    async function check(crisis = false) {
      const expected = crisis ? compareCrisis({...state,amount:100,crisisId:'covid'}) : derive(state)
      const tweet = crisis ? buildCrisisTweet(expected) : buildTweetText(state,expected)
      await view('Aperçu')
      await tab('Texte')
      const screen = await p.locator('.ic-card').last().innerText()
      for (const {result} of crisis ? expected.entries : [expected]) {
        assert(screen.includes(fmtEUR(result.finalValue,state.currency)),screen.slice(0,200))
      }
      await p.getByText(/Copier le texte du post/).click()
      await p.waitForFunction(t => navigator.clipboard.readText().then(value => value === t), tweet)
      await tab('Image')
      await img.waitFor()
      const png = Buffer.from((await img.getAttribute('src')).split(',')[1],'base64')
      assert.equal(png.readUInt32BE(16),1080)
      assert.equal(png.readUInt32BE(20),1350)
      assert(!previous?.equals(png))
      previous=png
      for (const name of [/Télécharger cet aperçu/, /Télécharger une image/]) {
        const [download] = await Promise.all([p.waitForEvent('download'),p.getByText(name).click()])
        assert((await readFile(await download.path())).equals(png))
      }
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await view('Réglages')
    }
    await check()
    await button('Mauvais moment').click()
    assert.equal(await currency.getAttribute('data-value'),'EUR')
    await check(true)
    await choose(currency,'USD')
    state.currency='USD'
    await check(true)
    await button('Versement unique').click()
    state.mode='lump'
    await check(true)
    await button('Date libre').click()
    await choose(group('Choisir un actif'),'bitcoin')
    state.assetId='bitcoin'
    assert.equal(await currency.getAttribute('data-value'),'USD')
    await check()
    await p.locator('.ic-amount-wrap input').fill('')
    await view('Aperçu')
    await img.waitFor({state:'detached'})
    assert.equal(await p.getByText(/Télécharger cet aperçu|Télécharger une image/).count(),0)
    assert.deepEqual(errors,[])
    console.log(width,'px · transitions, screen, clipboard and identical PNGs verified')
    await p.close()
  }
} finally {
  await browser?.close()
  server.kill()
}

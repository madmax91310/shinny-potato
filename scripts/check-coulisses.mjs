import { chromium } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { SHEETS } from '../src/pages/factsheet-tweets/data.js'
import { factsheetVariants, factsheetInVariant, factsheetCurrencies, factsheetInCurrency } from '../src/pages/factsheet-tweets/performanceCurrency.js'
import { getIndexConcentration } from '../src/data/index-company-compositions.js'
import { buildFactsheetTweet } from '../src/pages/factsheet-tweets/lib.js'

const mobile = process.argv.includes('--mobile')
const directory = mobile ? 'test-artifacts/coulisses-mobile' : 'test-artifacts/coulisses'
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
const page = await browser.newPage({ permissions: ['clipboard-read','clipboard-write'], viewport: mobile ? {width: 375, height: 844} : {width: 1280, height: 900} })
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(10000)
const tab = name => page.getByRole('tab', { name, exact: true })
const button = name => page.getByRole('button', { name, exact: true })
async function select(sheet) {
  await page.getByRole('searchbox', { name: 'Rechercher : Choisir un indice' }).fill(sheet.title)
  await page.locator(`#factsheet-subject [data-option][data-value="${sheet.id}"]`).click()
  assert.equal(await page.locator('#factsheet-subject').getAttribute('data-value'), sheet.id)
}
async function choices(selector, expected) {
  const items = page.locator(selector + ' [data-option]')
  assert.deepEqual(await items.evaluateAll(nodes => nodes.map(n => n.dataset.value)), expected)
  return value => page.locator(`${selector} [data-option][data-value="${value}"]`).click()
}
async function verify(sheet, key) {
  const text = buildFactsheetTweet(sheet, getIndexConcentration(sheet.id))
  assert.equal(await page.locator('#factsheet-draft').inputValue(), text, key)
  await page.locator('.workspace-actions button').filter({ hasText: 'Copier le texte' }).click()
  await page.waitForFunction(async expected => await navigator.clipboard.readText() === expected, text)
  await tab('Image').click()
  const src = await page.locator('.publication-image-stage img').evaluate(async img => { await img.decode(); return img.src })
  const [download] = await Promise.all([page.waitForEvent('download'), button('Télécharger l’image').click()])
  const file = directory + '/' + key
  await download.saveAs(file + '.png')
  const bytes = await readFile(file + '.png')
  assert.ok(bytes.equals(Buffer.from(src.split(',')[1], 'base64')), key)
  assert.equal(bytes.readUInt32BE(16), 1080)
  assert.equal(bytes.readUInt32BE(20), 1350)
  await writeFile(file + '.txt', await page.evaluate(() => navigator.clipboard.readText()))
  await tab('Texte').click()
  console.log(key)
}
try {
  await page.goto(process.env.INDEX_TEST_BASE_URL ?? 'http://localhost:5173/shinny-potato/tweets-factsheets')
  for (const base of SHEETS.filter(s => !s.compositionOnly)) {
    await select(base)
    const variants = factsheetVariants(base)
    const chooseVariant = await choices('[aria-label="Dividendes réinvestis"]', variants.length ? ['native', ...variants] : [])
    for (const variant of ['native', ...variants]) {
      if (variants.length) await chooseVariant(variant)
      const version = factsheetInVariant(base, variant)
      const currencies = ['native', ...factsheetCurrencies(version)]
      const chooseCurrency = await choices('#factsheet-currency', currencies)
      for (const currency of currencies) {
        await chooseCurrency(currency)
        if (mobile) await button('Aperçu').click()
        await verify(factsheetInCurrency(version, currency), [base.id, variant, currency].join('_'))
        if (mobile) await button('Réglages').click()
      }
    }
  }
  if (mobile) await page.setViewportSize({width:1280,height:900})
  // Trigger overlapping requests while the preview is mounted.
  const world = SHEETS.find(s => s.id === 'world')
  await tab('Image').click()
  for (const id of ['world','nasdaq-pea','acwi','world']) await select(SHEETS.find(s => s.id === id))
  await page.evaluate(() => {
    for (const [variant, currency] of [['NETR','USD'],['GRTR','EUR'],['NETR','EUR']]) {
      document.querySelector(`[aria-label="Dividendes réinvestis"] [data-value="${variant}"]`).click()
      document.querySelector(`#factsheet-currency [data-value="${currency}"]`).click()
    }
  })
  const image = page.locator('.publication-image-stage img')
  const expected = (await readFile(directory + '/world_NETR_EUR.png')).toString('base64')
  await page.waitForFunction(value => document.querySelector('.publication-image-stage img')?.src.endsWith(value), expected)
  await page.setViewportSize({width:375,height:844})
  await button('Aperçu').click()
  await button('Agrandir l’image').click()
  assert.equal(await page.locator('dialog img').getAttribute('src'), await image.getAttribute('src'))
  await button('Fermer').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await tab('Texte').click()
  await verify(factsheetInCurrency(factsheetInVariant(world, 'NETR'), 'EUR'), 'world_NETR_EUR')
  assert.deepEqual(errors, [])
} finally { await browser.close() }

import assert from 'node:assert/strict'
import { staticBrowser, staticBase } from './static-browser.mjs'
import { reviews, bankToday } from '../src/pages/tweet-bank/validity.js'
import { getTweet } from '../src/pages/tweet-bank/data.js'
import { DRAFTS_KEY, LAST_PUBLICATION_KEY } from '../src/pages/tweet-bank/storage.js'

for (const width of [390, 1366]) {
  const { browser, context, page } = await staticBrowser(width)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(10000)
  try {
    await context.grantPermissions(['clipboard-read','clipboard-write'])
    await page.goto(staticBase + 'banque-tweets')
    await page.locator('.tb-tweet-text').first().waitFor()
    const card = id => page.locator(`[data-tweet-id="${id}"]`)
    const button = (c, name) => c.getByRole('button', { name, exact:true })
    const publish = c => button(c, 'Copier pour publication')
    const copy = async (c, expected, ready = false) => {
      const action = ready ? publish(c) : button(c, 'Copier le brouillon')
      await action.evaluate(b => b.click())
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected)
    }
    const records = () => page.evaluate(keys => keys.map(k => localStorage.getItem(k)), [DRAFTS_KEY, LAST_PUBLICATION_KEY])
    const initial = await records()
    let count = 0
    for (const [id, review] of reviews) {
      const c = card(id)
      if (!await c.count()) await page.locator(`.tb-variant-picker [data-option][data-value="${id}"]`).click()
      await c.waitFor()
      const original = getTweet(id).text
      assert.equal(await c.locator('.tb-tweet-text').inputValue(), original)
      await copy(c, original)
      if (review.proposal) {
        await button(c, 'Proposition').click()
        assert.equal(await c.locator('.tb-tweet-text').inputValue(), review.proposal)
        assert(await publish(c).isDisabled())
        await copy(c, review.proposal)
        await button(c, 'Original').click()
        count++
      }
      if (await publish(c).isEnabled()) await copy(c, original, true)
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(id))
    }
    assert.deepEqual(await records(), initial)
    console.log(width, reviews.size, 'originaux et', count, 'propositions, copie exacte sans écriture')
    const c = card(1), field = c.locator('.tb-tweet-text'), text = '  Essai fictif €\n\nÉté 🥹  '
    await field.fill(text)
    await c.getByLabel('Favori local').check()
    await c.getByLabel('Date de référence', {exact:true}).fill(bankToday())
    await c.getByLabel(/J’ai vérifié/).check()
    await copy(c, text, false)
    await copy(c, text+'\n\n📅 Bilan personnel arrêté au '+bankToday()+'.', true)
    const saved = await records()
    await button(c,'Proposition').click()
    assert(await publish(c).isDisabled())
    assert.deepEqual(await records(),saved)
    await page.reload()
    assert.equal(await field.inputValue(), text)
    await button(c,'Proposition').click()
    await c.getByRole('button',{name:/Reprendre pour modifier/}).click()
    assert(await publish(c).isDisabled())
    await page.reload()
    assert.equal(await field.inputValue(), reviews.get(1).proposal)
    assert(await c.getByLabel('Favori local').isChecked())
    await button(c,'Brouillon conservé 1').click()
    await copy(c,text)
    await button(c,'Mon brouillon').click()
    await field.fill('   ')
    assert(await button(c,'Copier le brouillon').isDisabled())
    await field.fill(text)
    await c.getByLabel('Date de dernière publication',{exact:true}).fill(bankToday())
    assert(await publish(c).isDisabled())
    await copy(c,text)
    await page.evaluate(() => {
      Object.defineProperty(navigator,'clipboard',{value:null})
      document.execCommand = () => false
    })
    await button(c,'Copier le brouillon').click()
    assert.equal(await c.getByLabel('Copie manuelle').inputValue(), text)
    assert.deepEqual(errors,[])
    console.log(width,'brouillon, validation, reprise, favori, repos et repli OK')
  } finally { await browser.close() }
}

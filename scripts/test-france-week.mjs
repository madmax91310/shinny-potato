import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { choose } from './card-selection.mjs'
import { catalog, edition } from '../src/pages/france-100-menages/edition.js'

const base = process.env.FRANCE_BASE ?? 'http://127.0.0.1:4173/shinny-potato'
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
})
try {
  for (const width of [390, 1366])
    for (const cycle of ['A', 'B'])
      for (const day of [0, 2]) {
        const page = await browser.newPage({
          viewport: { width, height: 844 },
          permissions: ['clipboard-read', 'clipboard-write'],
        })
        page.setDefaultTimeout(9000)
        const errors = []
        page.on('pageerror', (err) => errors.push(err.message))
        await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'))
        const btn = (name) => page.getByRole('button', { name, exact: true })
        const view = async (name) => {
          if (await btn(name).isVisible()) await btn(name).click()
        }
        const text = page.getByLabel('Texte modifiable')
        await page.goto(base + '/')
        await btn('Calendrier').click()
        if (cycle === 'B') await btn('Semaine suivante').click()
        assert((await page.locator('.home-week h2').innerText()).includes('Semaine ' + cycle))
        await page.locator('#home-tab-' + day).click()
        const link = page.locator(
          '[data-day="' + day + '"] [data-period="midday"] a[href$="/france-100-menages"]',
        )
        assert.match(await link.innerText(), /La France en chiffres/i)
        await link.click()
        await page.locator('.hh-scope').waitFor()
        assert.match(await page.locator('.hh-scope h1').innerText(), /La France en chiffres/i)
        await view('Réglages')
        const code = day === 0 ? 'P18' : 'P69'
        await choose(page.getByLabel('Sujet', { exact: true }), code)
        if (day === 0) await choose(page.getByLabel('Indicateur', { exact: true }), 'Brut')
        else {
          await page.getByText('Comparer deux années').click()
          await choose(page.getByRole('group', { name: 'Année de départ', exact: true }), '2022')
        }
        const expected = edition(
          catalog.find((x) => x.code === code),
          day ? 2022 : undefined,
          day ? 2023 : undefined,
          day ? { history: true } : { mode: 'Brut' },
        )
        await view('Aperçu')
        await page.getByRole('tab', { name: 'Texte', exact: true }).click()
        assert.equal(await text.inputValue(), expected.text)
        await btn('Copier le tweet').click()
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected.text)
        const [json] = await Promise.all([page.waitForEvent('download'), btn('Exporter le JSON').click()])
        const content = JSON.parse(await readFile(await json.path(), 'utf8'))
        assert.equal(content.tweet, expected.text)
        assert.deepEqual(content.edition.values, expected.values)
        await page.getByRole('tab', { name: 'Image', exact: true }).click()
        const [png] = await Promise.all([
          page.waitForEvent('download'),
          page.locator('.hh-scope a[download$=".png"]').click(),
        ])
        const bytes = await readFile(await png.path())
        assert.equal(
          bytes.toString('base64'),
          (await page.locator('.hh-scope .publication-image-stage img').getAttribute('src')).split(',')[1],
        )
        await page.getByRole('tab', { name: 'Texte', exact: true }).click()
        const draft = 'Ma version\n\nSelon l’Insee, à relire.'
        await text.fill(draft)
        assert(await btn('Copier le tweet').isDisabled())
        assert(await btn('Exporter le JSON').isDisabled())
        await page.reload()
        await page.locator('.hh-scope').waitFor()
        await view('Aperçu')
        assert.equal(await text.inputValue(), draft)
        await btn('Réinitialiser le texte').click()
        assert.equal(await text.inputValue(), expected.text)
        await btn('Reprendre le brouillon précédent').click()
        assert.equal(await text.inputValue(), draft)
        assert(await btn('Copier le tweet').isDisabled())
        assert.deepEqual(errors, [])
        console.log(width, cycle, day, code, 'OK')
        await page.close()
      }
} finally {
  await browser.close()
}

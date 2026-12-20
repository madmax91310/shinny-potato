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
  for (const width of [360, 390, 1366])
    for (const cycle of ['A', 'B'])
      for (const code of ['P18', 'P69']) {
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
        await page.locator('.home-calendar').waitFor()
        if (cycle === 'B') await btn('Semaine suivante').click()
        assert((await page.locator('.home-week h2').innerText()).includes('Semaine ' + cycle))
        await page.locator('#home-tab-0').click()
        const link = page.locator(
          '[data-day="0"] [data-period="midday"] a[href*="/france-100-menages"]',
        )
        assert.match(await link.innerText(), cycle === 'A' ? /Où te situes-tu/ : /Combien faut-il gagner/)
        const checkSlot = async () => {
          assert.equal(
            await link.locator('.workspace-publication-day').innerText(),
            '✓ Prévu',
          )
          assert.equal(
            await link.evaluate((a) => a.closest('.home-tool-entry').classList.contains('home-planned')),
            true,
          )
        }
        await checkSlot()
        assert.equal(await page.locator('[data-day="2"] a[href*="/france-100-menages"]').count(), 0)
        await link.click()
        await page.locator('.hh-scope').waitFor()
        assert.match(await page.locator('.hh-scope h1').innerText(), /La France en chiffres/i)
        if (cycle === 'A') {
          await page.locator('.el-position').waitFor()
          await btn('Retour aux sujets').click()
        } else {
          await page.getByRole('heading', { name: 'Combien faut-il gagner ?' }).waitFor()
          await btn('Revenir à la simulation classique').click()
        }
        await page.goto(base + '/france-100-menages')
        await page.locator('.hh-scope').waitFor()
        await view('Réglages')
        assert.equal(await text.inputValue(), edition(catalog.find((x) => x.code === 'N01')).text)
        await choose(page.getByLabel('Sujet', { exact: true }), code)
        if (code === 'P18') await choose(page.getByLabel('Indicateur', { exact: true }), 'Brut')
        else {
          await page.getByText('Comparer deux années').click()
          await choose(page.getByRole('group', { name: 'Année de départ', exact: true }), '2022')
        }
        const expected = edition(
          catalog.find((x) => x.code === code),
          code === 'P69' ? 2022 : undefined,
          code === 'P69' ? 2023 : undefined,
          code === 'P69' ? { history: true } : { mode: 'Brut' },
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
        const benign = 'Revenu après prélèvement à la source'
        await text.fill(benign)
        assert(await btn('Copier le tweet').isEnabled())
        assert(await btn('Exporter le JSON').isEnabled())
        await btn('Copier le tweet').click()
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), benign)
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
        assert(await text.isEditable())
        assert.equal(await page.locator('.hh-scope a[download]').count(), 0)
        // Chaque changement de sujet ou de période ajoute une entrée dans l’historique.
        for (let step = 0; step < 7 && new URL(page.url()).pathname.endsWith('/france-100-menages'); step++) {
          await page.goBack()
        }
        await page.locator('.home-week').waitFor()
        if (cycle === 'B' && !(await page.locator('.home-week h2').innerText()).includes('Semaine B'))
          await btn('Semaine suivante').click()
        await page.locator('#home-tab-0').click()
        assert((await page.locator('.home-week h2').innerText()).includes('Semaine ' + cycle))
        await checkSlot()
        assert.deepEqual(errors, [])
        console.log(width, cycle, code, 'OK')
        await page.close()
      }
} finally {
  await browser.close()
}

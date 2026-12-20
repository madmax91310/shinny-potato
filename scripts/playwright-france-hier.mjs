import { chromium } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { topics, compare, groups } from '../src/pages/france-hier/model.js'
const full = process.argv.includes('--full')
const base = (process.env.BASE_URL ?? 'http://127.0.0.1:4545/shinny-potato').replace(/\/$/, '')
const dir = process.argv[2] ?? 'test-artifacts/france-hier'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
try {
  const p = await browser.newPage({
    permissions: ['clipboard-read', 'clipboard-write'],
    viewport: { width: 1366, height: 900 },
  })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url().split('?')[0]])
  })
  p.on('requestfailed', (r) => errors.push([r.failure().errorText, r.url().split('?')[0]]))
  async function visit() {
    if (!full) return p.goto(base + '/pouvoir-achat')
    await p.goto(base + '/', { waitUntil: 'networkidle' })
    await p.locator('.home-calendar').waitFor()
    const days = p.getByRole('tab')
    assert.equal(await days.count(), 7)
    for (let i = 0; i < 7; i++) {
      await days.nth(i).click()
      assert.equal(await p.locator('.home-calendar a[href$="/pouvoir-achat"]').count(), 0)
    }
    await p.locator('.library-nav a:visible').filter({ hasText: 'Outils' }).click()
    await p.locator('.library-cards a').filter({ hasText: 'Budget et économie' }).click()
    const link = p.locator('.library-list a[href$="/pouvoir-achat"]')
    await link.waitFor()
    assert.equal(await link.count(), 1)
    await link.click()
    await p.getByRole('heading', { name: 'La France d’hier à aujourd’hui', exact: true }).waitFor()
    assert(p.url().endsWith('/pouvoir-achat'))
  }
  await visit()
  const subject = p.locator('[data-picker="Sujet"]')
  async function pick(id, field = subject) {
    await field.locator('summary').press('Enter')
    await field.locator('button[data-value="' + id + '"]').press('Enter')
    assert.equal(await field.getAttribute('data-value'), id)
    assert.equal(await p.locator('select').count(), 0)
  }
  const button = (name) => p.getByRole('button', { name, exact: true })
  await subject.waitFor()
  // Keep the gallery on its reviewed historical period as new releases arrive.
  await pick('2025', p.locator('[data-picker="Arrivée"]'))
  await button('20 ans').click()
  await p.screenshot({ path: dir + '/desktop.png' })
  const cards = []
  const examples = ['clock', 'auto', 'basket', 'summary', 'CP01', 'birth', 'bread', 'smic', 'mir']
  if (full)
    examples.push(
      ...Object.keys(topics).filter((id) => !examples.includes(id) && id !== 'saving'),
      'summary5',
      'saving',
    )
  for (const id of examples) {
    const mode = id === 'summary5' ? 'summary' : id
    await pick(mode)
    if (id === 'summary5') await p.getByRole('checkbox', { name: 'Restaurants et hébergement' }).check()
    if (id === 'saving') {
      await pick('2023', p.locator('[data-picker="Arrivée"]'))
      await pick('2014', p.locator('[data-picker="Départ"]'))
    }
    const expected = compare({
      mode,
      a: id === 'saving' ? 2014 : 2005,
      b: id === 'saving' ? 2023 : 2025,
      selection: id === 'summary5' ? [...groups.summary, 'CP11'] : undefined,
    })
    const text = await p.locator('[data-tweet]').innerText()
    assert.equal(text, expected.text)
    await button('Copier le texte').click()
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), text)
    const pending = p.waitForEvent('download')
    await button('Télécharger le PNG').click()
    await (await pending).saveAs(dir + '/' + id + '.png')
    const png = await readFile(dir + '/' + id + '.png')
    assert.equal(png.readUInt32BE(16), 1080)
    assert.equal(png.readUInt32BE(20), 1350)
    await writeFile(dir + '/' + id + '.txt', text)
    await p.getByRole('tab', { name: 'Texte', exact: true }).press('ArrowRight')
    const img = p.locator('.publication-image-stage img')
    await img.waitFor()
    assert.equal((await img.getAttribute('src')).split(',')[1], png.toString('base64'))
    const alt = await img.getAttribute('alt')
    assert.equal(alt, expected.alt)
    assert.equal(await p.locator('.tool-preview details').evaluate((el) => el.lastChild.textContent), alt)
    if (process.env.REFERENCE)
      assert.deepEqual(png, await readFile(process.env.REFERENCE + '/' + id + '.png'))
    cards.push(
      `<article><img src="${id}.png" alt="${alt}"><section><p>${text}</p><a href="${id}.png" download>PNG</a> · <a href="${id}.txt">Texte</a><details><summary>Alternative</summary>${alt}</details></section></article>`,
    )
    await p.getByRole('tab', { name: 'Image', exact: true }).press('ArrowLeft')
  }
  await writeFile(
    dir + '/index.html',
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>France • galerie</title><style>body{font:17px/1.5 system-ui;color:#102e44;background:#f8f6f0;margin:auto;max-width:950px}article{display:flex;flex-wrap:wrap;gap:24px;align-items:center;margin-bottom:32px;background:white}img{width:100%;max-width:var(--width,390px)}section{flex:1 1 270px;padding:20px}p{white-space:pre-line}button{padding:10px;margin-bottom:20px}</style><h1>La France d’hier à aujourd’hui</h1><button onclick="document.body.style.setProperty('--width','360px')">360 px</button> <button onclick="document.body.style.setProperty('--width','390px')">390 px</button>${cards.join('')}</html>`,
  )
  assert.equal(
    await p.evaluate(() => localStorage.getItem('epargnant-publication:v1:france-hier-history')),
    null,
  )
  await pick('birth')
  if (full) await pick('2025', p.locator('[data-picker="Arrivée"]'))
  for (const n of [5, 10, 15, 20, 25, 30]) {
    await button(n + ' ans').click()
    assert.equal(await p.locator('[data-picker="Départ"]').getAttribute('data-value'), String(2025 - n))
  }
  await button('5 ans').click()
  await pick('clock')
  assert.equal(await p.locator('[data-picker="Départ"]').getAttribute('data-value'), '2020')
  assert(await button('5 ans').isDisabled())
  assert(await button('Télécharger le PNG').isDisabled())
  assert.match(await p.locator('.tool-settings [role=alert]').innerText(), /2020/)
  await button('20 ans').click()
  await pick('2025', p.locator('[data-picker="Départ"]'))
  assert(await button('Copier le texte').isDisabled())
  await button('20 ans').click()
  if (full) await visit()
  else await p.reload({ waitUntil: 'networkidle' })
  for (const width of [360, 390]) {
    await p.setViewportSize({ width, height: 844 })
    if (full) {
      await visit()
      for (const id of ['auto', 'basket']) {
        await pick(id)
        await button('Aperçu').click()
        const expected = compare({ mode: id, a: 2005, b: 2025 })
        assert.equal(await p.locator('[data-tweet]').innerText(), expected.text)
        await button('Copier le texte').click()
        assert.equal(await p.evaluate(() => navigator.clipboard.readText()), expected.text)
        await p.getByRole('tab', { name: 'Image', exact: true }).click()
        const img = p.locator('.publication-image-stage img')
        await img.waitFor()
        assert.equal(await img.getAttribute('alt'), expected.alt)
        await img.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await p.screenshot({ path: dir + '/' + id + '-' + width + '.png' })
        const pending = p.waitForEvent('download')
        await button('Télécharger le PNG').click()
        const dl = await pending
        assert.deepEqual(await readFile(await dl.path()), await readFile(dir + '/' + id + '.png'))
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await p.getByRole('tab', { name: 'Texte', exact: true }).click()
        await button('Réglages').click()
      }
      await pick('clock')
    }
    await p.evaluate(() => scrollTo(0, 0))
    assert((await p.locator('h1').boundingBox()).height < 110)
    await p.screenshot({ path: dir + '/mobile-' + width + '.png' })
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await button('Aperçu').click()
    await p.getByRole('tab', { name: 'Image', exact: true }).click()
    await p.locator('.publication-image-stage img').waitFor()
    await p.locator('.publication-image-stage img').evaluate((img) => img.scrollIntoView({ block: 'center' }))
    await p.screenshot({ path: dir + '/image-' + width + '.png' })
    await button('Réglages').click()
  }
  await button('Autre suggestion').press('Enter')
  const next = await subject.getAttribute('data-value')
  assert.notEqual(next, 'clock')
  if (full) await visit()
  else await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await subject.getAttribute('data-value'), next)
  await p.getByText('Historique local · 1', { exact: true }).click()
  await p.locator('.tool-settings details[open] button').first().click()
  await button('Scénarios de pouvoir d’achat').click()
  await button('Budget alimentaire').click()
  await button('Aperçu').click()
  await p.locator('pre').waitFor()
  assert.match(await p.locator('pre').innerText(), /INSEE/)
  await button('Comparer deux années').click()
  await subject.waitFor()
  assert.deepEqual(errors, [])
  console.log('Exports et parcours validés')
} finally {
  await browser.close()
}

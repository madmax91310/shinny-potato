import { chromium } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { topics, prepare } from '../src/pages/france-100-menages/revenu/model.js'
const out = process.argv[2] || '/tmp/income-gallery'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({
    serviceWorkers: 'block',
    viewport: { width: Number(process.env.WIDTH || 1280), height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  const base = process.env.BASE_URL || 'http://127.0.0.1:4173/shinny-potato/'
  if (process.env.NAVIGATE) {
    await page.goto(base)
    await page.getByRole('link', { name: 'Outils', exact: true }).first().click()
    await page.locator('main').getByText('Budget et économie', { exact: true }).click()
    await page.locator('main a[href*="france-100-menages"]:visible').first().click()
    await page.locator('[aria-label="Sujet"] button').filter({ hasText: 'P64' }).click()
  } else await page.goto(base + 'france-100-menages?sujet=P64')
  await page.getByText('Modifier la simulation').waitFor()
  const open = page.getByRole('button', { name: 'Calculer par objectif' })
  await open.focus()
  await page.keyboard.press('Enter')
  const root = page.locator('.inc-grid')
  const choice = root.locator('select').first()
  const rows = []
  for (const [id, [title, p]] of Object.entries(topics)) {
    await choice.selectOption(id)
    const m = prepare(id, p)
    assert.equal(await root.locator('section:first-child > .inc-row').count(), 3)
    assert.equal(await root.locator('.inc-tweet').textContent(), m.tweet)
    const img = root.locator('img')
    assert.equal(await img.getAttribute('alt'), m.alt)
    assert.equal(
      await root
        .locator('details')
        .last()
        .evaluate((d) => d.lastChild.textContent),
      m.alt,
    )
    assert.equal(await root.locator('[role="alert"]').count(), 0)
    await root.getByText('Copier le tweet', { exact: true }).click()
    await root.getByText('Tweet copié.').waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), m.tweet)
    const save = async (name) => {
      const start = page.waitForEvent('download')
      await root.locator('a[download]').click()
      await (await start).saveAs(out + '/' + name + '.png')
      const bytes = await readFile(out + '/' + name + '.png')
      assert.equal(bytes.readUInt32BE(16), 1080)
      assert.equal(bytes.readUInt32BE(20), 1350)
      assert.equal((await root.locator('img').getAttribute('src')).split(',')[1], bytes.toString('base64'))
    }
    await page.locator('.publication-feedback').waitFor({ state: 'hidden' })
    await writeFile(out + '/' + id + '.txt', m.tweet)
    for (const width of [360, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      assert(await root.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), id + ' déborde')
      if (['home', 'car', 'save'].includes(id))
        await root.screenshot({
          style: '.workspace-skip:not(:focus){visibility:hidden}',
          path: out + '/' + id + '-' + width + '.png',
        })
    }
    await save(id)
    await page.setViewportSize({ width: Number(process.env.WIDTH || 1280), height: 900 })
    for (const variant of m.variants) {
      const changed = prepare(id, { ...p, [m.key]: variant.value })
      await root.getByRole('button', { name: 'Appliquer la variante ' + variant.label, exact: true }).click()
      assert.equal(await img.getAttribute('alt'), changed.alt)
      assert.equal(await root.locator('.inc-tweet').textContent(), changed.tweet)
      await root.getByText('Réinitialiser la fiche').click()
    }
    rows.push(
      `<article><h2>${title}</h2><a href="${id}.png"><img alt="${m.alt}" src="${id}.png"></a><p>${m.tweet}</p>${['home', 'car', 'save'].includes(id) ? [360, 390, 1280].map((w) => '<a href="' + id + '-' + w + '.png">' + w + ' px</a>').join(' · ') : ''}</article>`,
    )
    if (id === 'home') {
      const price = root.getByLabel('Prix d’achat')
      await price.fill('')
      assert.equal(await root.locator('a[download]').count(), 0)
      await price.fill('999999999.99')
      await save('extreme')
      await price.fill('300000')
      await root.getByLabel('Durée (ans)').fill('20')
      assert.equal(await img.getAttribute('alt'), prepare(id, { ...p, years: 20 }).alt)
      await root.getByText('Réinitialiser la fiche').click()
    }
    console.log(id, 'OK')
  }
  for (const key of ['home', 'car', 'family', 'save']) await choice.selectOption(key)
  await root.getByLabel('Épargne mensuelle').fill('650')
  const updated = prepare('save', { ...topics.save[1], saving: 650 })
  assert.equal(await root.locator('img').getAttribute('alt'), updated.alt)
  assert.equal(await root.locator('.inc-tweet').textContent(), updated.tweet)
  assert.deepEqual(errors, [])
  assert.equal(await page.evaluate(() => localStorage.getItem('el-p64-suggestions-v1')), null)
  await root.getByText('Suggérer un objectif').click()
  assert.notEqual(await choice.inputValue(), 'retire')
  await page.getByText('Revenir à la simulation classique').click()
  await page.getByText('Modifier la simulation').waitFor()
  assert.deepEqual(errors, [])
  if (!process.env.NAVIGATE) {
    await page.route('**/revenu/home.webp', (route) => route.abort())
    await open.click()
    await root.getByText(/rendu de secours/).waitFor()
    await root.locator('a[download]').waitFor()
    await page.clock.setFixedTime(new Date('2099-12-20T12:00:00Z'))
    await choice.selectOption('car')
    await choice.selectOption('home')
    await root.getByText(/Repères historiques/).waitFor()
    assert.equal(await root.locator('a[download]').count(), 0)
    assert.equal(await root.getByText('Copier le tweet').count(), 0)
  }
  await writeFile(
    out + '/index.html',
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Épargnant Libre • Relecture</title><style>body{background:#02091c;color:#fff;font:17px/1.5 system-ui;margin:3vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:2vw}article{background:#101b36;padding:16px;border-radius:20px}img{width:100%}p{white-space:pre-wrap}a{color:#ffd45a}</style><h1>Combien faut-il gagner ?</h1><p>Simulations fictives · Cliquer pour le PNG original · <a href="extreme.png">Test des grands montants</a></p><main>${rows.join('')}</main></html>`,
  )
} finally {
  await browser.close()
}

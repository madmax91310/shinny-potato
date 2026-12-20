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
  const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(
    (process.env.BASE_URL || 'http://127.0.0.1:4173/shinny-potato/') + 'france-100-menages?sujet=P64',
  )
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
    }
    console.log(id, 'OK')
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('el-p64-suggestions-v1')), null)
  await root.getByText('Suggérer un objectif').click()
  assert.notEqual(await choice.inputValue(), 'retire')
  await page.getByText('Revenir à la simulation classique').click()
  await page.getByText('Modifier la simulation').waitFor()
  await writeFile(
    out + '/index.html',
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Épargnant Libre • Relecture</title><style>body{background:#f7f5eb;color:#073e34;font:17px/1.5 system-ui;margin:3vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:2vw}article{background:white;padding:16px;border-radius:20px}img{width:100%}p{white-space:pre-wrap}</style><h1>Combien faut-il gagner ?</h1><p>Simulations fictives · Cliquer pour le PNG original · <a href="extreme.png">Test des grands montants</a></p><main>${rows.join('')}</main></html>`,
  )
} finally {
  await browser.close()
}

import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.GALLERY || '/tmp/position'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.setDefaultTimeout(60000)
  await page.goto(
    (process.env.BASE || 'http://127.0.0.1:5173/shinny-potato') + '/france-100-menages?sujet=N01',
  )
  const mode = page.getByRole('button', { name: 'Où te situes-tu ?' })
  await mode.press('Enter')
  const root = page.locator('.el-position')
  const example = root.locator('select').first()
  const indicator = root.locator('select').nth(1)
  for (const name of ['salaire', 'couple', 'age', 'niveau']) {
    await page.setViewportSize({ width: 1366, height: 900 })
    if (name === 'niveau') {
      await indicator.selectOption('living')
      const inputs = root.locator('input')
      await inputs.nth(0).fill('2')
      await inputs.nth(1).fill('2')
      await inputs.nth(2).fill('56 154')
      assert.match(await root.locator('.pos-result').innerText(), /2,1 UC.*26\s740/)
    } else await example.selectOption(name)
    const tweet = await root.locator('textarea').inputValue()
    const img = root.locator('img')
    const alt = await img.getAttribute('alt')
    assert.match(alt, /en or.*bleu grisé/)
    assert.equal(
      alt,
      await root
        .locator('details')
        .last()
        .evaluate((d) => d.lastChild.textContent),
    )
    writeFileSync(dir + '/' + name + '-alt.txt', alt)
    await root.getByText('Copier le tweet').click()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), tweet)
    const download = page.waitForEvent('download')
    await root.locator('a[download]').click()
    await (await download).saveAs(dir + '/' + name + '.png')
    const png = readFileSync(dir + '/' + name + '.png')
    assert.equal('data:image/png;base64,' + png.toString('base64'), await img.getAttribute('src'))
    // Sample the centre of each roof or head on the exported canvas.
    const cells = await img.evaluate(
      async (img, homes) => {
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 1080
        canvas.height = 1350
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        return Array.from({ length: 100 }, (_, i) => {
          const col = Math.floor(i / 5)
          const [red, green, blue] = ctx.getImageData(
            97 + col * 46.6 + (col >= 10 ? 10 : 0),
            490 + (i % 5) * 82 + (homes ? 26 : 8),
            1,
            1,
          ).data
          return red > 220 && green > 155 && blue < 180
            ? 'or'
            : red === 62 && green === 83 && blue === 110
              ? 'bleu'
              : 'autre'
        })
      },
      name === 'age' || name === 'couple',
    )
    assert.deepEqual(
      cells,
      Array.from({ length: 100 }, (_, i) => (i < (name === 'salaire' ? 60 : 50) ? 'or' : 'bleu')),
    )
    writeFileSync(dir + '/' + name + '.txt', tweet)
    assert.deepEqual(
      await root.locator('img').evaluate((i) => [i.naturalWidth, i.naturalHeight]),
      [1080, 1350],
    )
    await page.getByLabel('Fermer la confirmation').click()
    await root.locator('textarea').evaluate((t) => t.blur())
    for (const width of [1366, 360, 390]) {
      await page.setViewportSize({ width, height: 830 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ fullPage: true, path: dir + '/' + name + '-' + width + '.png' })
    }
  }
  await root.locator('select').nth(1).selectOption('gross')
  await root.locator('select').last().selectOption({ index: 14 })
  const requests = []
  const record = () => requests.push(true)
  page.on('request', record)
  await root.locator('input').fill('999 999 999 999,99')
  await root.locator('img').screenshot({ path: dir + '/extreme.png' })
  assert(
    !(await page.evaluate(
      () => JSON.stringify(localStorage).includes('999 999') || location.href.includes('999'),
    )),
  )
  page.off('request', record)
  assert.equal(requests.length, 0)
  await root.locator('select').last().selectOption({ index: 0 })
  assert.equal(await root.locator('img').count(), 0)
  assert.equal(await root.locator('textarea,a[download]').count(), 0)
  await indicator.selectOption('salary')
  await root.locator('input').fill('2500')
  await root.locator('select').nth(2).selectOption('2024')
  assert.equal(await root.locator('img,textarea,a[download]').count(), 0)
  await root.locator('input').fill('2,,50')
  assert.equal(await root.locator('img,textarea,a[download]').count(), 0)
  await indicator.selectOption('living')
  await root.locator('input').last().fill('26 740')
  await root
    .locator('strong')
    .filter({ hasText: /Au seuil/ })
    .waitFor()
  await page.getByText('Retour aux sujets').click()
  await page.locator('.hh-scope a[download]').first().waitFor({ state: 'attached' })
  assert.deepEqual(errors, [])
  console.log('Chromium OK')
} finally {
  await browser.close()
}

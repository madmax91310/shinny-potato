import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.GALLERY || '/tmp/position'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
  page.on('pageerror', console.error)
  page.setDefaultTimeout(60000)
  await page.goto(
    (process.env.BASE || 'http://127.0.0.1:5173/shinny-potato') + '/france-100-menages?sujet=N01',
  )
  const mode = page.getByRole('button', { name: 'Où te situes-tu ?' })
  await mode.press('Enter')
  const root = page.locator('.el-position')
  const example = root.locator('select').first()
  for (const name of ['salaire', 'couple', 'age']) {
    await example.selectOption(name)
    const tweet = await root.locator('textarea').inputValue()
    writeFileSync(dir + "/" + name + "-alt.txt", await root.locator("img").getAttribute("alt"))
    await root.getByText('Copier le tweet').click()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), tweet)
    const download = page.waitForEvent('download')
    await root.locator('a[download]').click()
    await (await download).saveAs(dir + '/' + name + '.png')
    writeFileSync(dir + '/' + name + '.txt', tweet)
    assert.deepEqual(
      await root.locator('img').evaluate((i) => [i.naturalWidth, i.naturalHeight]),
      [1080, 1350],
    )
    await page.getByLabel('Fermer la confirmation').click()
    await root.locator('textarea').evaluate(t => t.blur())
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 830 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.evaluate(() => window.scrollTo(0,0))
      await root.screenshot({ path: dir + '/' + name + '-' + width + '.png' })
    }
  }
  await root.locator('select').nth(1).selectOption('gross')
  await root.locator('select').last().selectOption({ index: 14 })
  await root.locator('input').fill('999 999 999 999,99')
  await root.locator('img').screenshot({ path: dir + '/extreme.png' })
  assert(
    !(await page.evaluate(
      () => JSON.stringify(localStorage).includes('999 999') || location.href.includes('999'),
    )),
  )
  await root.locator('select').last().selectOption({ index: 0 })
  assert.equal(await root.locator('img').count(), 0)
  await root.locator('select').nth(1).selectOption('living')
  await root.locator('input').last().fill('26 740')
  await root
    .locator('strong')
    .filter({ hasText: /Au seuil/ })
    .waitFor()
  await page.getByText('Retour aux sujets').click()
  await page.locator('.hh-scope a[download]').first().waitFor({ state: 'attached' })
  console.log('Chromium OK')
} finally {
  await browser.close()
}

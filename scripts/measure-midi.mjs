import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const base = process.env.BASE || 'http://localhost:4173/shinny-potato/'
const [label, widthArg, run, mode] = process.argv.slice(2),
  width = Number(widthArg)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height: 950 } })
const session = await page.context().newCDPSession(page)
const send = (name, args) => session.send(name, args)
const heap = async () => (await send('Runtime.getHeapUsage')).usedSize
const rows = []
await page.addInitScript(() => {
  Math.random = () => 0.81
  window.live = new Set()
  const create = URL.createObjectURL.bind(URL),
    revoke = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = (b) => {
    const u = create(b)
    live.add(u)
    return u
  }
  URL.revokeObjectURL = (u) => {
    live.delete(u)
    revoke(u)
  }
})
const navigate = (path) =>
  page.evaluate((url) => {
    history.pushState({}, '', url)
    dispatchEvent(new PopStateEvent('popstate'))
  }, base + path)
const button = (name) => page.getByRole('button', { name, exact: true })
async function snapshot(cycle, peak) {
  const used = await heap()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  const stable = await heap()
  if (mode === 'gc') await send('HeapProfiler.collectGarbage')
  const row = {
    cycle,
    peak: Math.max(peak, used, stable),
    used,
    stable,
    urls: await page.evaluate(() => window.live.size),
    ...(await send('Memory.getDOMCounters')),
  }
  if (mode === 'gc') {
    row.retained = await heap()
    await send('DOM.enable')
    row.detached = (await send('DOM.getDetachedDomNodes')).detachedNodes.length
    for (const type of ['HTMLCanvasElement', 'HTMLImageElement', 'Blob', 'Map']) {
      const { result } = await send('Runtime.evaluate', {
        expression: type + '.prototype',
        objectGroup: 'objects',
      })
      const { objects } = await send('Runtime.queryObjects', {
        prototypeObjectId: result.objectId,
        objectGroup: 'objects',
      })
      row[type] = (
        await send('Runtime.callFunctionOn', {
          objectId: objects.objectId,
          functionDeclaration: 'function(){return this.length}',
        })
      ).result.value
      await send('Runtime.releaseObjectGroup', { objectGroup: 'objects' })
    }
  }
  console.log(row)
  rows.push(row)
  writeFileSync(`${label}-${width}-${run}-${mode}.json`, JSON.stringify(rows, null, 2))
}
try {
  await page.goto(base + 'fiche-lexique')
  const home = () => page.locator('#subject-select').first().waitFor({ state: 'attached' })
  await home()
  await snapshot(0, 0)
  let peak = 0
  for (let cycle = 1; cycle <= 20; cycle++) {
    await navigate('tweet-midi')
    await button(/Générer$/).click()
    peak = Math.max(peak, await heap())
    if (width === 390) await button('Aperçu').click()
    await page.getByRole('tab', { name: 'Image', exact: true }).click()
    await page.locator('.publication-image-stage img').evaluate((img) => img.decode())
    peak = Math.max(peak, await heap())
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      button('Télécharger l’image PNG').click(),
    ])
    assert.equal(await file.failure(), null)
    await file.delete()
    peak = Math.max(peak, await heap())
    await navigate('fiche-lexique')
    await home()
    if ([1, 5, 10, 20].includes(cycle)) {
      await snapshot(cycle, peak)
      peak = 0
    }
  }
  if (mode === 'gc') {
    await page.waitForFunction(() => window.live.size === 0, null, { timeout: 65000 })
    await snapshot('released', 0)
    const last = rows.at(-1)
    assert.equal(last.urls, 0)
    for (const key of ['HTMLCanvasElement', 'HTMLImageElement', 'Blob', 'detached'])
      assert.equal(last[key], rows[0][key], key)
    assert.equal(last.jsEventListeners, rows[2].jsEventListeners)
  }
} finally {
  await browser.close()
}

import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { topics, years } from '../src/pages/purchasing-power/annual.js'
const port = 4338, base = `http://127.0.0.1:${port}/shinny-potato/`
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' })
let browser
try {
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base)).ok) break } catch {} await new Promise(r => setTimeout(r, 200)) }
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) })
  const page = await browser.newPage()
  await page.goto(base)
  const result = await page.evaluate(async () => {
    const { renderPurchasingPowerImage, downloadPurchasingPowerImage } = await import('/shinny-potato/src/pages/tweet-midi/purchasingPowerImage.js')
    const { ALL_ITEMS, FORMATS, buildTweetText } = await import('/shinny-potato/src/pages/tweet-midi/lib.js')
    const { annualItem, euro, pct } = await import('/shinny-potato/src/pages/purchasing-power/annual.js')
    const original = CanvasRenderingContext2D.prototype.fillText
    let boxes, labels
    CanvasRenderingContext2D.prototype.fillText = function(value, x, y, ...rest) {
      const m = this.measureText(value)
      const box = { text: value, l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent }
      if (box.l < 0 || box.r > this.canvas.width || box.t < 0 || box.b > this.canvas.height) throw new Error(`Clipped: ${value}`)
      for (const prior of boxes) if (Math.min(box.r, prior.r) - Math.max(box.l, prior.l) > 1 && Math.min(box.b, prior.b) - Math.max(box.t, prior.t) > 1) throw new Error(`Overlap: ${prior.text} / ${value}`)
      boxes.push(box); labels.push(String(value)); return original.call(this, value, x, y, ...rest)
    }
    const samples = [], items = ALL_ITEMS.filter(i => i.format === FORMATS.POUVOIR_ACHAT)
    items.push(annualItem({ mode: 'passe', amount: 999999999.99 }), annualItem({mode:'epargne', amount:999999999.99}))
    try {
      for (const item of items) {
        boxes = []; labels = []
        const canvas = await renderPurchasingPowerImage(item), story = item.result, text = buildTweetText(item)
        if (!labels.includes(story.note) || !labels.includes('FRANCE     /     '+story.period)) throw new Error('Missing annual reference')
        for(const row of story.rows) {
          const value=story.mode==='prix'?pct(row.value):euro(row.value)
          if(story.mode==='epargne' && row.label!==story.a && row.label!==story.b) continue
          if(!labels.includes(value) || !text.includes(value.replaceAll('\u202f','\xa0'))) throw new Error('PNG and tweet disagree '+value)
        }
        if(labels.filter(t=>t==='Épargnant Libre').length!==1 || !labels.includes('Source INSEE · IPC')) throw new Error('Missing signature')
        if (canvas.width !== 1080 || canvas.height !== 1350) throw new Error('Wrong export dimensions')
        if (!samples.some(s=>s.name===item.mode)) samples.push({ name:item.mode, png:canvas.toDataURL(), labels })
      }
    } finally { CanvasRenderingContext2D.prototype.fillText = original }
    // Exercise the same public download function as the UI; no external artwork fetches.
    await downloadPurchasingPowerImage(items[0])
    return { samples, count: items.length }
  })
  await mkdir('test-artifacts/purchasing-power', { recursive: true })
  for (const sample of result.samples) {
    await writeFile(`test-artifacts/purchasing-power/${sample.name}.png`, Buffer.from(sample.png.split(',')[1], 'base64'))
    await writeFile(`test-artifacts/purchasing-power/${sample.name}.txt`, sample.labels.join('\n'))
  }
  await page.goto(`${base}tweet-midi`)
  await page.getByRole('button', { name: "Pouvoir d'achat", exact: true }).click()
  for (const {title} of Object.values(topics)) {
    await page.getByRole('button',{name:title,exact:true}).click()
    assert.ok((await page.locator('pre').textContent()).includes(String(years.at(-1))))
  }
  await page.getByRole('button',{name:'Autre suggestion'}).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click()
  await page.getByRole('tab', { name: 'Image', exact: true }).click()
  await page.getByAltText('Visuel Tweet Midi').waitFor()
  await page.screenshot({ path: 'test-artifacts/purchasing-power/mobile.png', fullPage: true })
  console.log(`${result.count} PNG: dates, montants, inverse inflation, signature, absence de coupure/chevauchement; export et contrôles UI desktop/mobile validés.`)
} finally { await browser?.close(); server.kill('SIGTERM') }

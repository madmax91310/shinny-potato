import {mockRadarChrome,isRadarChromeRequest} from './lib/browser-radar-chrome.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { ETFS } from '../src/data/etf-cards.js'
import angles from '../src/pages/etf-sheets/angles.json' with {type:'json'}
assert.deepEqual(Object.keys(angles).sort(),ETFS.map(e=>e.isin).sort())
for(const family of new Set(Object.values(angles).map(x=>x.family))) await readFile('public/asset-art/etf-ivoire/'+family+'.webp')
assert.equal(angles.FR001400U5Q4.family,'world')
const port = 4315, base = `http://127.0.0.1:${port}/shinny-potato/`
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' })
let browser
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) })
  const page = await browser.newPage()
  await mockRadarChrome(page)
  const requests = []; page.on('request', r => {if(!isRadarChromeRequest(r))requests.push(r.url())})
  await page.goto(base)
  await mkdir('test-artifacts/etf-ivoire', { recursive: true })
  const samples = new Set()
  for (const etf of ETFS) {
    const keep = etf.id === 'sp500' || !samples.has(angles[etf.isin].family); samples.add(angles[etf.isin].family)
    const result = await page.evaluate(async ({ id, keep }) => {
      const { loadSheetRecord } = await import('/shinny-potato/src/pages/etf-sheets/records.js')
      const { publication } = await import('/shinny-potato/src/pages/etf-sheets/publication.js')
      const { renderETFImage } = await import('/shinny-potato/src/pages/etf-sheets/canvasImage.js')
      const { getPresentationCopy } = await import('/shinny-potato/src/pages/etf-sheets/editorial.js')
      const record = await loadSheetRecord(id)
      const etf = getPresentationCopy(record.etf)
      const model = publication(etf)
      const labels = [], bounds = [], performanceText = []
      const original = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function(value, x, y, ...rest) {
        const m = this.measureText(value)
        const box = { text: String(value), l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent }
        if (box.l < 0 || box.r > this.canvas.width || box.t < 0 || box.b > this.canvas.height) throw new Error(`Clipped ${id}: ${value}`)
        for (const p of bounds) if (Math.min(box.r, p.r) - Math.max(box.l, p.l) > 1 && Math.min(box.b, p.b) - Math.max(box.t, p.t) > 1) throw new Error(`Overlap ${id}: ${p.text} / ${value}`)
        bounds.push(box); labels.push(String(value));
        if (y >= 1044 && y < 1224) performanceText.push({ text: String(value), font: this.font, color: this.fillStyle })
        return original.call(this, value, x, y, ...rest)
      }
      try {
        const canvas = await renderETFImage(model)
        if(canvas.width!==1080 || canvas.height!==1350) throw new Error('Dimensions')
        const text=labels.join(' ').replace(/\s/g,'')
        for(const v of [etf.name.replace(' ('+model.title+')',''),model.title,etf.isin,model.fee,etf.listing.ticker,model.issuer.toUpperCase()])
          if (!text.includes(v.replace(/\s/g,''))) throw new Error('Identité '+id+' '+v)
        const cutoff='Au '+model.period.asOf.split('-').reverse().join('/')
        if (!labels.includes(cutoff)) throw new Error('Arrêté des performances '+id)
        if (/\d\d\/\d\d\/\d{4}|\d{4}-\d\d-\d\d|Encours/.test(text.replace(cutoff.replace(/\s/g,''),''))) throw new Error('Date ou encours '+id)
        if (labels.filter(s=>s==='Épargnant Libre').length!==1) throw new Error('Signature')
        if (!document.fonts.check('700 48px SheetOutfit') || !document.fonts.check('500 57px ExportEditorial')) throw new Error('Police')
        for(const [k,v] of model.period.values.entries()) {
          const label=['1 mois','3 mois','1 an'][k]
          if(!Number.isFinite(v)) {
            if(labels.includes(label)) throw new Error('Durée inventée')
            continue
          }
          const n=Number(v.toFixed(2))
          const t=performanceText[performanceText.findIndex(r=>r.text===label)+1]
          if(t?.text!==(n>0?'+':n<0?'−':'')+Math.abs(n).toLocaleString('fr-FR',{minimumFractionDigits:2})+'\u00a0%' ||
            t.color!==(n>0?'#005443':n<0?'#be202b':'#041831')) throw new Error('Valeur ou couleur '+id)
        }
        return { labels, png: keep ? canvas.toDataURL() : null }
      } finally { CanvasRenderingContext2D.prototype.fillText = original }
    }, { id: etf.id, keep })
    await writeFile(`test-artifacts/etf-ivoire/${etf.id}.txt`, result.labels.join('\n'))
    if (result.png) await writeFile(`test-artifacts/etf-ivoire/${etf.id}.png`, Buffer.from(result.png.split(',')[1], 'base64'))
  }
  assert.ok(requests.every(url => url.startsWith(`http://127.0.0.1:${port}`)), 'Exports must use local resources')
  // Retry after a failed local asset fetch, then exercise the actual download controls.
  for (const asset of ['**/asset-art/etf-ivoire/*.webp','**/asset-art/editorial.woff2']) {
  const retry = await browser.newPage(); await retry.goto(base)
  await retry.route(asset, route => route.abort())
  await retry.locator('a[href$="/fiches-etf"]:visible').first().click()
  await retry.getByRole('button', { name: 'Télécharger l’image', exact: true }).click()
  await retry.getByRole('alert').waitFor()
  await retry.unroute(asset)
  const download = retry.waitForEvent('download')
  await retry.getByRole('button', { name: 'Télécharger l’image', exact: true }).click()
  const file = await download
  assert.equal(file.suggestedFilename(), 'sp500-fiche-etf.png')
  await retry.getByRole('tab', { name: 'Image', exact: true }).click()
  await retry.getByRole('tabpanel').locator('img').waitFor()
  assert.equal(await retry.getByRole('tabpanel').locator('img').evaluate(img => img.naturalWidth), 1080)
  await retry.close()
  }
  console.log(`${ETFS.length} portrait ETF exports: identities, complete facts, no overlaps, X dimensions, local assets and download/retry verified.`)
} finally { await browser?.close(); server.kill('SIGTERM') }

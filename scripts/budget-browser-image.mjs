import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expect } from 'playwright/test'
import { budgetImageModel } from '../src/pages/budget-profiles/visual/model.js'
import { display } from '../src/pages/budget-profiles/visual/labels.js'

export function captureBudgetCanvas() {
  const rectangle = CanvasRenderingContext2D.prototype.fillRect
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
    if (this.canvas.width === 1080) {
      if (!x && !y && w === 1080 && h === 1350) {
        window.budgetCanvasText = []
        window.budgetSegments = []
      }
      if (h === 16) window.budgetSegments.push([x, w, this.fillStyle])
    }
    return rectangle.call(this, x, y, w, h)
  }
  const fill = CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
    if (this.canvas.width === 1080 && window.budgetCanvasText) {
      const size = Number(this.font.match(/([\d.]+)px/)?.[1] || 0)
      const m = this.measureText(text)
      window.budgetCanvasText.push({
        text,
        x,
        y,
        size,
        color: this.fillStyle,
        left: x - m.actualBoundingBoxLeft,
        right: x + m.actualBoundingBoxRight,
        top: y - m.actualBoundingBoxAscent,
        bottom: y + m.actualBoundingBoxDescent,
      })
    }
    return fill.call(this, text, x, y, ...args)
  }
}
function assertBudgetCanvas(drawn, segments, profile) {
  const p = budgetImageModel(profile),
    [income, expenses, transfers, available, balance] = p.totals
  const clean = (s) => s.replace(/\s/g, '').replace('−', '-')
  const texts = drawn.map((a) => a.text)
  const currency = { EUR: '€', USD: '$' }[p.c] || p.c
  const money = (n) => (n / 100).toFixed(n % 100 ? 2 : 0).replace('.', ',') + currency
  assert(texts.join(' ').includes(p.n))
  assert(texts.includes('Épargnant Libre'))
  assert.equal(texts.includes('Cas adapté'), p.adapted)
  assert(!texts.some((t) => /NaN|Infinity|undefined|…/.test(t)))
  assert(!texts.some((t) => /budget (?:fictif|reconstitué)|exemple de budget|profil adapté/i.test(t)))
  const values = texts.map((t) => clean(t).replace('≈', ''))
  for (const n of [income, expenses, balance, ...(transfers ? [available, transfers] : [])])
    assert(values.includes(money(n)), profile.id + ' total ' + n)
  const rendered = clean(texts.join(' '))
  for (const row of p.inc) {
    const label = (p.catalogue ? display(row.label) : row.label) + (row.inKind ? ' (hors total)' : '')
    const suffix = p.inc.length > 1 || row.inKind ? ':' + money(Math.round(row.amount * 100)) : ''
    assert(rendered.includes(clean(label) + suffix), profile.id + ' revenu ' + row.sourceIndex)
  }
  for (const group of p.cols) {
    if (group.rows.length) assert(values.includes(money(Math.round(group.amount * 100))))
  }
  const result = drawn.find((a) => a.x === 1034 && a.y < 480 && clean(a.text) === money(balance))
  assert.equal(result?.color, balance < 0 ? '#ffb6a2' : balance ? '#b8f5a5' : '#ffffff')
  if (balance < 0) assert(texts.some((t) => t.startsWith('Déficit')))
  if (available < 0 && transfers) assert(texts.includes('Déficit avant versements'))
  if (p.avg) assert(texts.includes('Solde avant placements'))
  if (p.plan.mixed && p.plan.rows.some(row => row.status === 'paid')) assert(texts.includes('Versés et prévus'))
  const expected = income > 0 && balance >= 0 && !p.avg ? [expenses, transfers, balance] : []
  let x = 46,
    i = 0
  expected.forEach((value, k) => {
    if (!value) return
    const [start, w, color] = segments[i++]
    assert.equal(color, ['#234e60', '#008767', '#e2ab47'][k])
    assert(Math.abs(start - x) < 1e-6 && Math.abs(w - (988 * value) / income) < 1e-6)
    x += w
  })
  assert.equal(i, segments.length)
  const ledger = drawn.filter((a) => a.y > 450 && a.y < 1250)
  let cursor = 0
  for (const row of [...p.cols.flatMap((c) => c.rows), ...p.plan.rows]) {
    const label = clean(p.catalogue ? display(row.label) : row.label).replace(
      p.plan.distinct ? /prévu(e|s)?$/ : /$/,
      '',
    )
    let line = ''
    while (cursor < ledger.length && !line.endsWith(label)) line += clean(ledger[cursor++].text)
    assert(line.endsWith(label), profile.id + ' ligne ' + row.sourceIndex)
    const amount = ledger[cursor++]
    assert.equal(clean(amount.text), money(Math.round(row.amount * 100)))
    assert(amount.size >= 34 && ledger[cursor - 2].size >= 34)
  }
  for (const [index, a] of drawn.entries()) {
    assert(a.left >= 23 && a.right <= 1057 && a.top >= 0 && a.bottom <= 1350 && a.size >= 25)
    for (const b of drawn.slice(index + 1))
      assert(
        Math.min(a.right, b.right) - Math.max(a.left, b.left) <= 1 ||
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) <= 1,
      )
  }
}

export async function verifyBudgetZip(page, pngs, text) {
  const summary = page.getByText('Vérifier et télécharger la publication', { exact: true })
  if (!(await summary.evaluate((s) => s.parentElement.open))) await summary.click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Télécharger texte \+/ }).click(),
  ])
  assert.equal(download.suggestedFilename(), 'budget-publication.zip')
  const zip = readFileSync(await download.path())
  let offset = 0
  for (const [index, bytes] of [Buffer.from(text), ...pngs].entries()) {
    assert.equal(zip.readUInt32LE(offset), 0x04034b50)
    const size = zip.readUInt32LE(offset + 18),
      length = zip.readUInt16LE(offset + 26)
    assert.equal(
      zip.toString('utf8', offset + 30, offset + 30 + length),
      index ? 'image-' + String(index).padStart(2, '0') + '.png' : 'publication.txt',
    )
    offset += 30 + length + zip.readUInt16LE(offset + 28)
    assert(zip.subarray(offset, offset + size).equals(bytes))
    offset += size
  }
  assert.equal(zip.readUInt32LE(offset), 0x02014b50)
  await summary.click()
}

export async function verifyBudgetPng(page, profile) {
  const region = page.getByRole('region', { name: 'Image du budget', exact: true })
  await expect(region).toHaveAttribute('aria-busy', 'false', { timeout: 30000 })
  await expect(region.locator('img').first()).toBeVisible()
  const images = await region.locator('img').all(),
    pngs = []
  if (profile.kind !== 'participant') assert.equal(images.length, 1, profile.id)
  await expect(region).toContainText(images.length + ' image' + (images.length > 1 ? 's' : '') + ' · 1 080 × 1 350 px')
  for (const [i, image] of images.entries()) {
    await image.evaluate((img) => img.decode())
    await expect(region.getByRole('link', { name: /Ouvrir l’image/ }).nth(i)).toHaveAttribute(
      'href',
      await image.getAttribute('src'),
    )
    const preview = await image.evaluate(async (img) => {
      const blob = await (await fetch(img.src)).blob()
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    })
    // Chromium limite les rafales à dix téléchargements par seconde.
    // Espacer les clics sur les très longs budgets sans sauter de page.
    if (i > 0 && i % 10 === 0) await page.waitForTimeout(1100)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      region
        .getByRole('button', { name: /Télécharger le PNG/ })
        .nth(i)
        .click(),
    ])
    const suffix = images.length > 1 ? '-' + String(i + 1).padStart(2, '0') : ''
    assert.equal(download.suggestedFilename(), 'budget-' + profile.id + suffix + '.png')
    const bytes = readFileSync(await download.path())
    assert(bytes.equals(Buffer.from(preview, 'base64')))
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1080, 1350])
    pngs.push(bytes)
  }
  const { drawn, segments } = await page.evaluate(() => ({
    drawn: window.budgetCanvasText,
    segments: window.budgetSegments,
  }))
  if (!drawn.some((a) => a.text.startsWith('Page '))) assertBudgetCanvas(drawn, segments, profile)
  else {
    assert.equal(profile.kind, 'participant')
    assert(drawn.some((a) => a.text === 'Page ' + images.length + ' / ' + images.length))
    if (images.length % 10 === 0) await page.waitForTimeout(1100)
    await verifyBudgetZip(page, pngs, await page.getByLabel('Texte prêt à publier').inputValue())
  }
  return pngs[0]
}

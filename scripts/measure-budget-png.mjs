import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createHash } from 'node:crypto'
import { writeFileSync, readFileSync } from 'node:fs'
import { captureBudgetCanvas, verifyBudgetPng } from './budget-browser-image.mjs'
import { blankBudget, buildBudgetText } from '../src/pages/budget-profiles/lib.js'
import { WORKSPACE_KEY } from '../src/pages/budget-profiles/storage.js'
const profile = {
  ...blankBudget(),
  id: 'participation-demo',
  name: 'Élodie Test',
  currency: 'EUR',
  question: 'Quelle priorité choisiriez-vous ?',
  income: [{ label: 'Salaire', amount: 2400, category: 'other' }],
  expenses: [
    { label: 'Loyer', amount: 810, category: 'other' },
    { label: 'Électricité', amount: 93.25, category: 'other' },
  ],
  savings: [{ label: 'Livret', amount: 200, category: 'other', transferStatus: 'planned' }],
}
if (process.env.DENSE)
  profile.expenses = Array.from({ length: 24 }, (_, i) => ({
    label: 'Électricité et entretien mensuel ' + (i + 1),
    amount: 30 + i,
    category: 'other',
  }))
const workspace = {
  version: 4,
  drafts: [{ profile, text: buildBudgetText(profile), edited: false }],
  activeId: profile.id,
  used: [],
  queued: [],
  published: [],
  publicationDates: {},
}
const base = process.env.BASE || 'http://localhost:4173/shinny-potato/'
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ executablePath: engine.executablePath() })
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 950 } })
      await page.addInitScript(captureBudgetCanvas)
      await page.addInitScript(
        ([k, w]) => localStorage.setItem(k, JSON.stringify(w)),
        [WORKSPACE_KEY, workspace],
      )
      if (width === 390)
        await page.route(/\.(woff2|ttf)$/, async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 450))
          await route.continue()
        })
      const name = process.argv[2] + '-' + engine.name() + '-' + width
      const results = { version: browser.version(), files: [] }
      if (process.env.RETRY)
        await page.route(/Roboto-.*\.(woff2|ttf)$/, (route) => route.fulfill({ status: 503, body: '' }), {
          times: 1,
        })
      await page.goto(base + 'le-budget-de', { waitUntil: 'domcontentloaded' })
      if (process.env.RETRY) {
        await page.getByRole('button', { name: 'Réessayer l’image' }).click()
        results.retry = true
      }
      const [first] = await Promise.all([
        page.waitForEvent('download'),
        page
          .getByRole('button', { name: /Télécharger le PNG/ })
          .first()
          .click(),
      ])
      const immediate = createHash('sha256')
        .update(readFileSync(await first.path()))
        .digest('hex')
      // Count the immediate click in Chromium's ten-download burst limit.
      // Its bytes must match the decoded and layout-checked preview below.
      results.files.push(immediate)
      const count = process.env.DENSE || process.env.RETRY ? 2 : 10
      for (let i = 1; i < count; i++) {
        const bytes = await verifyBudgetPng(page, profile)
        const hash = createHash('sha256').update(bytes).digest('hex')
        assert.equal(hash, immediate)
        results.files.push(hash)
        if (i === 1) writeFileSync(name + '.png', bytes)
      }
      results.fonts = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .filter((r) => /\.(woff2|ttf)$/.test(r.name))
          .map((r) => [r.name.split('/').pop(), r.encodedBodySize, r.transferSize]),
      )
      console.log(name, results.fonts, new Set(results.files))
      writeFileSync(name + '.json', JSON.stringify(results, null, 2))
      await page.context().close()
    }
  } finally {
    await browser.close()
  }
}

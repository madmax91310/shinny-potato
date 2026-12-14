import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, expect } from 'playwright/test'
import { BUDGET_PROFILES } from '../src/pages/budget-profiles/data.js'
import { buildBudgetText } from '../src/pages/budget-profiles/lib.js'
import { isDetailedCase } from '../src/pages/budget-profiles/publicationFormat.js'
import { captureBudgetCanvas, verifyBudgetPng, verifyBudgetZip } from './budget-browser-image.mjs'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const base = process.env.BUDGET_PUBLIC_BASE || 'http://localhost:4173/shinny-potato'
try {
  for (const width of [375, 390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 950 }, permissions: ['clipboard-read', 'clipboard-write'] })
    await page.addInitScript(captureBudgetCanvas)
    await page.goto(base + '/le-budget-de')
    const picker = page.getByRole('group', { name: 'Choisir un profil' })
    const button = name => page.getByRole('button', { name, exact: true })
    const copy = button('Copier le texte')
    const draft = page.locator('#budget-draft')
    await expect(picker.locator('[data-value]')).toHaveCount(BUDGET_PROFILES.length, { timeout: 60000 })
    for (const [index, profile] of BUDGET_PROFILES.entries()) {
      if (!isDetailedCase(profile)) continue
      await picker.locator('[data-value="' + profile.id + '"]').click()
      const text = buildBudgetText(profile)
      await expect(draft).toHaveValue(text)
      await expect(page.getByText('Cas adapté', { exact: true }).first()).toBeVisible()
      await copy.click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text)
      const png = await verifyBudgetPng(page, profile)
      if (process.env.BUDGET_BASELINE) {
        assert(png.equals(readFileSync(process.env.BUDGET_BASELINE + '/' + (index + 1) + '.png')), profile.id)
      }
      await verifyBudgetZip(page, [png], text)
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      console.log(width, profile.name)
    }
    const noemie = BUDGET_PROFILES.find(p => p.name === 'Noémie')
    await picker.locator('[data-value="' + noemie.id + '"]').click()
    await expect(draft).toHaveValue(buildBudgetText(noemie))
    await button('Adapter ce budget').click()
    await page.getByLabel('Prénom ou pseudonyme', { exact: true }).waitFor()
    await page.getByText('Épargne et projets', { exact: true }).click()
    await page.getByText('Vérifier et télécharger la publication', { exact: true }).click()
    const zip = button('Télécharger texte + 1 PNG (ZIP)')
    const initial = await draft.inputValue()
    for (const [group, amount] of [['Revenus', '3400'], ['Dépenses', '1100'], ['Versements', '500']]) {
      const field = page.getByLabel(group + ' · montant 1', { exact: true })
      const before = await field.inputValue()
      await field.fill(amount)
      await expect(page.getByText(/Le solde change de signe/)).toBeVisible()
      await expect(copy).toBeDisabled()
      await expect(zip).toBeDisabled()
      await expect(draft).toHaveValue(initial)
      await field.fill(before)
      await expect(copy).toBeEnabled()
    }
    await draft.fill(initial + '\nRelecture personnelle')
    await page.reload()
    await expect(draft).toHaveValue(initial + '\nRelecture personnelle')
    await page.getByText('Brouillons et transfert entre appareils', { exact: true }).click()
    const download = page.waitForEvent('download')
    await button('Exporter les brouillons et statuts').click()
    const { workspace } = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
    assert.equal(workspace.drafts.find(d => d.profile.id === workspace.activeId).text, await draft.inputValue())
    assert.deepEqual(workspace.published, [])
    await page.close()
  }
} finally { await browser.close() }

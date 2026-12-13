import assert from 'node:assert/strict'
import { chromium, expect } from 'playwright/test'
import { BUDGET_PROFILES } from '../src/pages/budget-profiles/data.js'
import { WORKSPACE_KEY } from '../src/pages/budget-profiles/workspace.js'
import { buildBudgetText } from '../src/pages/budget-profiles/lib.js'
import { captureBudgetCanvas, verifyBudgetPng } from './budget-browser-image.mjs'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  for (const name of ['Mathieu', 'Hugo', 'Quentin']) {
    const model = BUDGET_PROFILES.find(p => p.name === name)
    const page = await browser.newPage({ viewport: { width: 390, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
    await page.addInitScript(captureBudgetCanvas)
    await page.goto((process.env.BUDGET_PUBLIC_BASE || 'http://127.0.0.1:4173/shinny-potato') + '/le-budget-de')
    const field = label => page.getByLabel(label, { exact: true })
    const button = name => page.getByRole('button', { name, exact: true })
    const text = page.locator('#budget-draft'), copy = button('Copier le texte')
    const review = button('J’ai relu le récit et la question')
    await page.locator('[data-value="' + model.id + '"]').first().click()
    await button('Adapter ce budget').click()
    await field('Prénom ou pseudonyme').waitFor()
    await expect(text).toHaveValue(buildBudgetText(model))
    await expect(copy).toBeEnabled()
    if (name === 'Hugo') {
      const rent = field('Dépenses · montant 1')
      await rent.fill('620')
      await expect(copy).toBeDisabled()
      await expect(page.getByRole('alert')).toContainText('Loyer')
      await rent.fill('600')
      await expect(copy).toBeEnabled()
    } else if (name === 'Quentin') {
      await field('Revenus · montant 1').fill('1500')
      await expect(page.getByRole('alert')).toContainText('50 %')
      await expect(copy).toBeDisabled()
    } else {
      await page.getByText('Présentation du profil', { exact: true }).click()
      await page.getByText('Épargne et projets', { exact: true }).click()
      await page.getByText('Vérifier et télécharger la publication', { exact: true }).click()
      const zip = button('Télécharger texte + 1 PNG (ZIP)')
      for (const [label, value] of [
        ['Activité', 'Médecin'], ['Âge, facultatif', '39'], ['Prénom ou pseudonyme', 'Julien'],
        ['Situation familiale / logement', 'En couple'], ['Contexte', 'Réserve de 3 000 €'],
        ['Contexte', 'Objectif de 5 000 €'], ['Dépenses · montant 1', '800'], ['Versements · montant 1', '460'],
      ]) {
        const input = label === 'Contexte' ? page.locator('label').filter({ hasText: /^Contexte/ }).locator('textarea') : field(label), original = await input.inputValue()
        await input.fill(value)
        await expect(copy).toBeDisabled()
        await expect(zip).toBeDisabled()
        await expect(text).toHaveValue(buildBudgetText(model))
        await input.fill(original)
        await expect(copy).toBeEnabled()
      }
      await field('Revenus · montant 1').fill('3200')
      await expect(page.getByText(/Le solde change de signe/)).toBeVisible()
      await field('Dépenses · montant 1').fill('800')
      await field('Versements · montant 1').fill('460')
      const personal = 'Mon budget adapté. Il me reste 38 €.'
      await text.fill(personal)
      await page.reload()
      await expect(text).toHaveValue(personal)
      await expect(copy).toBeDisabled()
      const profile = await page.evaluate(key => {
        const state = JSON.parse(localStorage.getItem(key))
        return state.drafts.find(d => d.profile.id === state.activeId).profile
      }, WORKSPACE_KEY)
      await verifyBudgetPng(page, profile)
      await review.click()
      await copy.click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), personal)
      await page.reload()
      await expect(copy).toBeEnabled()
      await expect(text).toHaveValue(personal)
      await page.getByText('Vérifier et télécharger la publication', { exact: true }).click()
      await expect(zip).toBeEnabled({ timeout: 30000 })
      const download = page.waitForEvent('download')
      await zip.click()
      const archive = await download
      assert.equal(await archive.failure(), null)
      assert.equal(archive.suggestedFilename(), 'budget-publication.zip')
      await field('Revenus · montant 1').fill('3050')
      await expect(review).toBeVisible()
      await expect(text).toHaveValue(personal)
      await expect(copy).toBeDisabled()
      await expect(zip).toBeDisabled()
      await field('Revenus · montant 1').fill('3200')
      await expect(copy).toBeEnabled()
      await expect(review).toHaveCount(0)
    }
    await page.close()
  }
} finally { await browser.close() }
console.log('Adaptations · identité, loyer, crédit, revenu, taux, projet, réserve, solde, PNG, brouillon, copie et ZIP')

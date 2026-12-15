import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {expect} from 'playwright/test'

// Run against a local build. The monitor and its independent control are isolated.
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH})
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({viewport: {width, height: 900}})
    const region = page.locator('.dr-inbox')
    let state = 'slow'
    let release
    const barrier = new Promise(resolve => { release = resolve })
    await page.route(/^https:/, async route => {
      const url = route.request().url()
      if (state === 'offline') return route.abort()
      if (url.includes('automation-status.yml/runs')) {
        if (state === 'slow') await barrier
        if (state === 'partial') return route.abort()
        return route.fulfill({json: {workflow_runs: [{
          id: 1, head_branch: 'master', event: 'schedule', status: 'completed', conclusion: 'success',
        }]}})
      }
      if (!url.endsWith('automation-status.json')) return route.abort()
      const checkedAt = new Date(state === 'expired' ? 0 : Date.now()).toISOString()
      return route.fulfill({json: {schemaVersion: 1, workflows: {},
        monitoring: {schemaVersion: 1, active: {}, resolved: [], checkedAt}}})
    })
    await page.goto('http://127.0.0.1:4173/shinny-potato/donnees-a-revoir')
    await expect(region).toContainText('Bilan provisoire')
    await expect(region.locator('button')).toHaveCount(0)
    release()
    await expect(region).toContainText('Bilan stabilisé', {timeout: 15000})
    for (state of ['partial', 'offline', 'expired', 'healthy']) {
      await page.reload()
      await expect(region).toContainText(state === 'healthy' ? 'Bilan stabilisé' : 'Bilan incertain', {timeout: 15000})
      if (state === 'expired') assert.match(await region.innerText(), /périmé/)
    }
    await page.close()
  }
} finally {
  await browser.close()
}

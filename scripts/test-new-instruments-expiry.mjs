import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mock } from 'node:test'
import RECORDS from '../src/data/automated-etf.json' with { type: 'json' }
import POLICY from '../src/data/freshness-policy.json' with { type: 'json' }

const isin = 'IE00BZ048462'
const annualId = `annual-${isin}`
const { performance } = RECORDS[isin]
const scenarios = ['fresh', 'expired']
const scenario = process.argv[2]

if (!scenario) {
  // Start each scenario with a clean module cache. These projections read Date
  // on import, so the clock must be set before the application modules load.
  for (const phase of scenarios) {
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), phase], { stdio: 'inherit' })
  }
} else {
  assert(scenarios.includes(scenario))
  const fresh = scenario === 'fresh'
  const now = new Date(`${performance.checkedAt}T12:00:00Z`)
  now.setUTCDate(now.getUTCDate() + POLICY.fields['etf.performance'].checkDays + (fresh ? 0 : 1))
  mock.timers.enable({ apis: ['Date'], now })

  const { QUALIFIED_FUND_CALENDARS } = await import('../src/data/qualified-annual-calendars.js')
  const { ANNUAL_PORTFOLIO_FUNDS } = await import('../src/data/annual-portfolio-funds.js')
  const { ASSETS: portfolios } = await import('../src/data/portfolio-assets.js')
  const { CATALOG: duels } = await import('../src/data/duel-assets.js')
  const {
    ASSETS: performanceAssets, PERFORMANCE_FUND_CALENDARS, getAnnualReturns,
  } = await import('../src/pages/tweet-midi/data/performanceHistory.js')
  const { ANNUAL_ASSETS } = await import('../src/pages/performance-rankings/data.js')

  const qualified = QUALIFIED_FUND_CALENDARS[isin]
  const manual = ANNUAL_PORTFOLIO_FUNDS.find(asset => asset.isin === isin)
  if (fresh) {
    assert.equal(qualified?.basis, 'fund-nav')
    assert.equal(qualified.currency, 'USD')
    assert.deepEqual(qualified.years, performance.years)
    assert.deepEqual(PERFORMANCE_FUND_CALENDARS[isin], qualified)
    assert.deepEqual(manual?.calendarReturns, qualified.years)
  } else {
    assert.equal(qualified, undefined)
    assert.equal(PERFORMANCE_FUND_CALENDARS[isin], undefined)
    assert.equal(manual, undefined)
    assert.equal(performanceAssets[annualId], undefined)
    assert(!portfolios.some(asset => asset.isin === isin && asset.annualManual))
    assert(!duels.some(asset => asset.isin === isin && asset.basis === 'fund-nav'))
  }

  // The actual tools can still use their independently qualified monthly data.
  assert(getAnnualReturns(`etf${isin}Nav`, 2025).length)
  assert(duels.some(asset => asset.isin === isin && asset.basis === 'market-price'))
  assert.deepEqual(ANNUAL_ASSETS[annualId].years, performance.years)

  // This is the shared prebuild gate called by data publication workflows.
  await import('./test-new-instruments.mjs')
  if (!fresh) await import('./test-economic-consumers.mjs')
  console.log(`${isin}: ${scenario} annual evidence checked at ${now.toISOString()}`)
  mock.timers.reset()
}

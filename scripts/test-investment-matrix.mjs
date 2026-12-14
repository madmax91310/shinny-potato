import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { ASSETS, ASSET_ORDER, LATEST_YM, MONTHS_FULL, getAssetMinDate } from '../src/data/calculator-history.js'
import FX from '../src/data/monthly-fx.json' with { type: 'json' }
import { qualifyHistoryWindow } from '../src/data/history-window-quality.js'
import { derive, buildTweetText, fmtEUR, monthsBetween } from '../src/pages/investment-calculator/lib.js'
import { CRISES, compareCrisis, buildCrisisTweet } from '../src/pages/investment-calculator/crisis.js'
import { investmentHistory } from '../src/pages/investment-calculator/currency.js'

const base = { assetId: 'msciWorld', mode: 'dca', currency: 'EUR', startYear: 2020, startMonth: 1, amountRaw: '100', overridePriceRaw: '' }
const counts = {}
const output = ['actif;origine;fin;scénario;mode;devise;admis;refusés']
const exhaustive = process.argv.includes('--all-months')
const close = (x, y) => assert(Math.abs(x - y) < 1e-8 * Math.max(1, y), x + ' ≠ ' + y)
function rate(ym, currency) {
  const rates = FX.months[ym]?.rates
  return currency === 'EUR' ? 1 : currency === 'GBp' ? rates?.GBP * 100 : rates?.[currency]
}
const split = Number(process.env.SHARDS || 1)
const shard = Number(process.env.SHARD || 0)
for (const [index, assetId] of ASSET_ORDER.entries()) {
  if (index % split !== shard) continue
  const asset = ASSETS[assetId]
  const end = asset.points.at(-1).date
  const start = getAssetMinDate(assetId)
  const dates = monthsBetween(start, end)
  const points = new Map(asset.points.map(p => [p.date, p.price]))
  for (const currency of ['native', 'EUR', 'USD']) {
    const target = currency === 'native' ? asset.currency : currency
    const prices = new Map(dates.map(ym => [ym, points.get(ym) *
      (target === asset.currency ? 1 : rate(ym, target) / rate(ym, asset.currency))]))
    for (const mode of ['lump', 'dca']) for (const scenario of [null, ...CRISES]) {
      const key = scenario?.id ?? 'standard'
      const counter = counts[key] ??= { accepted: 0, blocked: 0 }
      let accepted = 0, blocked = 0
      const starts = scenario ? [scenario.dates[0]] : exhaustive ? dates : [...new Set([start, end, dates.find(d => d >= '2020-01') ?? end])]
      for (const ym of starts) {
        const input = { ...base, assetId, mode, currency, startYear: +ym.slice(0,4), startMonth: +ym.slice(5) }
        const eligible = ym >= start && (!scenario || scenario.dates.at(-1) <= end)
          && qualifyHistoryWindow(asset, ym, end).qualified
          && dates.every(d => d < ym || prices.get(d) > 0)
        let rows, text
        if (scenario) {
          const c = compareCrisis({ ...input, crisisId: key, amount: 100 })
          assert.equal(c.available, eligible, [assetId, key, ym, target, c.message].join(' '))
          text = buildCrisisTweet(c)
          if (!eligible) { assert.equal(text, ''); blocked++; continue }
          assert.equal(c.asset.currency, target)
          rows = c.entries.map(e => e.result)
        } else {
          if (!eligible) { assert.throws(() => derive(input), Error, assetId + ' ' + ym); blocked++; continue }
          const d = derive(input)
          assert.equal(d.currency, target)
          if (target !== 'EUR') assert(!d.livretA && !d.inflation)
          rows = [d.result]
          text = buildTweetText(input, d)
        }
        assert.doesNotMatch(text, /NaN|undefined|Infinity|sur Indice |\nBCE\n/)
        assert.doesNotMatch(text, /Voilà ce que|La leçon|ma lecture|meilleur rendement|point bas|sommet|\b(?<![\d\u202f])1 versements\b|\.\.\.$/iu)
        assert(text.includes(MONTHS_FULL[Number(end.slice(5))-1] + ' ' + end.slice(0,4)), assetId + ' ' + text)
        assert(text.includes('Capital non garanti.'))
        if (target !== asset.currency) assert(text.includes('BCE'), assetId)
        if (scenario && mode === 'dca') {
          const [a,b] = rows
          assert(text.includes(fmtEUR(a.totalInvested - b.totalInvested, target)))
          if (Math.abs(a.finalValue - b.finalValue) >= 1)
            assert(text.includes(a.finalValue > b.finalValue ? 'de plus sur votre compte' : 'de moins sur votre compte'), text)
        }
        for (const r of rows) {
          assert(text.includes(fmtEUR(r.totalInvested, target)), assetId + ' ' + text)
          assert.equal(r.months.at(-1), end)
          assert(text.includes(fmtEUR(r.finalValue, target)), assetId + ' ' + text)
          let units = 0
          r.months.forEach((date, i) => {
            const price = prices.get(date)
            if (!i || mode === 'dca') units += 100 / price
            close(r.series[i], units * price)
            assert.equal(r.invested[i], mode === 'dca' ? 100 * (i + 1) : 100)
          })
        }
        accepted++
      }
      counter.accepted += accepted
      counter.blocked += blocked
      output.push([assetId, asset.currency, end, key, mode, currency, accepted, blocked].join(';'))
    }
  }
}
console.log(ASSET_ORDER.length, LATEST_YM, counts)
if (process.env.INVENTORY) writeFileSync(process.env.INVENTORY, output.join('\n'))

// Pin November by truncating only the in-memory test fixtures. Future updates
// still exercise the actual latest complete window in the catalogue loop above.
const originals = [ASSETS.bitcoin, ASSETS.msciWorld].map(asset => [asset, asset.points])
try {
  for (const [asset, points] of originals) asset.points = points.filter(p => p.date <= '2026-11')
  const d = derive(base)
  const r = d.result
  assert.deepEqual([r.months.length, r.totalInvested, r.finalValue, d.livretA.finalValue, r.finalValue - d.livretA.finalValue, r.series[2], r.invested[2]].map(Math.round),
    [83,8300,13766,8910,4856,267,300])
  const btc = { ...base, assetId: 'bitcoin', mode: 'lump' }
  assert.equal(Math.round(derive({...btc, currency:'USD', amountRaw:'1000'}).result.finalValue), 6367)
  assert.equal(Math.round(derive({...btc, startYear:2026}).result.finalValue), 83)
  for (const [currency, mode, expected] of [['USD','lump',[228,288,241]], ['USD','dca',[13676,12969,12173]],
    ['EUR','lump',[235,290,248]], ['EUR','dca',[14001,13281,12479]]]) {
    const c = compareCrisis({...base, amount:100, currency, mode, crisisId:'covid'})
    assert.deepEqual(c.entries.map(e => Math.round(e.result.finalValue)), expected)
    if (mode === 'dca') assert.deepEqual(c.entries.map(e => e.result.totalInvested), [8400,8100,7800])
  }
  const asset = ASSETS.msciWorld
  asset.points = asset.points.slice(0,-1)
  const previous = derive(base)
  asset.points = [...asset.points, originals[1][1].find(p => p.date === '2026-11')]
  assert.equal(previous.endYm, '2026-10')
  assert.notEqual(buildTweetText(base, previous), buildTweetText(base, derive(base)))
  assert.equal(previous.result.months.length + 1, r.months.length)
  assert(!derive({...base, amountRaw:'275'}).livretA) // credited interest reaches the cap
  assert(derive({...base, mode:'lump', amountRaw:'22950'}).livretA)
  assert(!derive({...base, mode:'lump', amountRaw:'22951'}).livretA)
  for (const amountRaw of ['-1','0','Infinity','1e309','1e308','abc']) assert.throws(() => derive({...base, amountRaw}))
  for (const amountRaw of ['0.01','999999999999']) assert(Number.isFinite(derive({...base, amountRaw}).result.finalValue))
  for (const missing of ['2020-01','2024-06','2026-11']) {
    const months = {...FX.months}
    delete months[missing]
    assert.throws(() => investmentHistory(asset, 'EUR', '2020-01', '2026-11', {months}))
  }
} finally {
  for (const [asset, points] of originals) asset.points = points
}

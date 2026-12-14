import {qualifyHistoryWindow} from '../src/data/history-window-quality.js'
import assert from 'node:assert/strict'
import { buildTweetText, derive, fmtEUR } from '../src/pages/investment-calculator/lib.js'
import { ASSETS, INCONSISTENT_MONTHLY_DATA_IDS } from '../src/data/market-history.js'
import { monthlyHistoryMethod } from '../src/lib/performance-conventions.js'

const state = { assetId: 'bitcoin', amountRaw: '1000', mode: 'lump', startYear: 2020, startMonth: 1, overridePriceRaw: '' }
const monthly = { ...derive(state), effectiveMode: 'dca', result: { totalInvested: 2000, finalValue: 2500 } }
assert.match(buildTweetText(state, monthly), /2\s500/)
assert.match(buildTweetText(state, { ...monthly, result: { totalInvested: 2000, finalValue: 1500 } }), /25,0 % des versements cumulés/)
assert.match(buildTweetText({ ...state, overridePriceRaw: '100' }, monthly), /Au prix final saisi/)
const custom = { ...derive(state), isCustom: true, result: { totalInvested: 1000, finalValue: 1090 }, livretA: { finalValue: 1120 } }
assert.match(buildTweetText({ ...state, assetId: 'custom', customLabel: 'Mon placement' }, custom), /Avec les deux prix saisis/)

// Exercise actual asset coverage, forced lump modes, currencies and historical endpoints.
let count = 0
for (const assetId of Object.keys(ASSETS)) for (const mode of ['lump','dca']) {
  const asset = ASSETS[assetId]
  const [year, month] = asset.points[0].date.split('-').map(Number)
  const s = {...state, assetId, mode, startYear:Math.max(year,2020), startMonth:year>=2020?month:1}
  const start=`${s.startYear}-${String(s.startMonth).padStart(2,'0')}`
  const qualification=qualifyHistoryWindow(asset,start,asset.points.at(-1).date,{contiguous:false})
  if(!qualification.qualified){assert.throws(()=>derive(s),{message:qualification.reason});continue}
  const d = derive(s)
  const text = buildTweetText(s,d)
  assert.doesNotMatch(text,/undefined|NaN|Tu as commencé avec|Tu as du Bitcoin en portefeuille/)
  assert(text.includes(fmtEUR(d.result.finalValue,asset.currency)))
  assert(text.includes(fmtEUR(d.result.totalInvested,asset.currency)))
  assert.doesNotMatch(text, /\b[Tt]u\b|Gain sur les sommes versées|annualisé|\nBCE\n/)
  assert(text.includes(monthlyHistoryMethod(asset)))
  if (asset.sourceCredit) assert(text.includes(asset.sourceCredit))
  if (asset.currency !== 'EUR') assert(!text.includes('Livret A'))
  if (d.effectiveMode === 'dca') {
    assert(text.includes('par mois'))
    assert(text.includes(d.result.months.length + ' versement'))
  } else assert(text.includes('Un seul versement'))
  if (asset.historyConvention === 'index-gross') assert.match(text, /dividendes bruts/)
  if (asset.historyConvention === 'index-net') assert.match(text, /dividendes nets/)
  if (INCONSISTENT_MONTHLY_DATA_IDS.has(assetId)) assert.equal(d.effectiveMode,'lump')
  count++
}
console.log(`Conclusions : ${count} scénarios réels, gains/pertes, DCA, prix saisi, devises, indices et Livret A vérifiés.`)

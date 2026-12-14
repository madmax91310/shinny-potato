import assert from 'node:assert/strict'
import { currentAum, sheetClock } from '../src/pages/etf-sheets/sheetClock.js'
import policy from '../src/data/freshness-policy.json' with { type: 'json' }
import { AUTOMATED_ETF } from '../src/data/automated-etf.js'

const day = 86400000
const rule = policy.fields['etf.default']
const aum = AUTOMATED_ETF.IE00BKLF1R75.aum
const end = Math.min(Date.parse(aum.checkedAt) + day * (rule.checkDays + 1),
  Date.parse(aum.asOf) + day * (rule.dataDays + 1))
assert(Number.isFinite(end))
for (const offset of [-1, 0, 1]) {
  const now = new Date(end + offset)
  assert.equal(currentAum(aum, now), offset < 0)
  assert.equal(sheetClock({aumProof:aum}, null, now).aumExpired, offset >= 0)
  assert.equal(sheetClock({}, null, now).aumExpired, true)
  assert(!currentAum({...aum, checkedAt:undefined}, now))
}
// Independent positive control on a real, later proof, never redate Battery.
const later = AUTOMATED_ETF.IE00BZ048462.aum
const checked = new Date(later.checkedAt)
assert(currentAum(later, checked))
assert(!sheetClock({aumProof:later}, null, checked).aumExpired)
assert(!currentAum(later, new Date(+checked - day)))

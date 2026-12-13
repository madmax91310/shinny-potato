import { issuerImages } from './investor-art.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { INVESTORS, normalizePortfolio } from '../src/pages/investor-portfolio/data.js'
import { MODEL_INVESTORS } from '../src/data/investor-models.js'
import { modelPortfolio } from '../src/pages/investor-portfolio/models.js'
import { publicationIssue } from '../src/pages/investor-portfolio/eligibility.js'
import { adapt, pagination, alphabetPair, descending } from '../src/pages/investor-portfolio/d4/adapter.js'
import { stats } from '../src/pages/investor-portfolio/d4/header.js'
import { pc } from '../src/pages/investor-portfolio/d4/canvas.js'
import marks from '../src/pages/investor-portfolio/d4/brands.json' with { type: 'json' }
const load = (k) => JSON.parse(readFileSync('public/data/investors/' + k + '.json'))
const issuerFiles = issuerImages()
for (const mark of Object.values(marks)) {
  const path = 'asset-art/investor-d4/' + mark.sha256.slice(0, 16) + '.png'
  const bytes = issuerFiles.get(path) ?? readFileSync('public/' + path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), mark.sha256)
  assert(mark.source && mark.w > 0 && mark.h > 0)
}
let ok = 0,
  groups = 0,
  blocked = []
for (const [k] of INVESTORS) {
  const p = normalizePortfolio(load(k))
  if (publicationIssue(p)) {
    assert.throws(() => adapt(p))
    blocked.push(k)
    continue
  }
  ok++
  for (const byTitle of [false, true]) {
    const d = adapt(p, byTitle)
    assert.equal(
      d.t,
      p.snapshot.declaredTotal - p.snapshot.holdings.reduce((v, r) => v + (r.putCall ? r.value : 0), 0),
    )
    assert.equal(
      d.rows.reduce((v, r) => v + r.value, 0),
      d.t,
    )
    const values = new Map(p.holdings.map((h) => [h.cusip, h.value]))
    for (const [i, r] of d.rows.entries()) {
      assert(i === 0 || descending(d.rows[i - 1], r) < 0)
      assert.equal(r.w, r.value / d.t)
      assert.equal(
        r.value,
        r.ids.reduce((v, id) => v + values.get(id), 0),
      )
    }
    if (d.grouped) {
      groups++
      assert(!byTitle)
      assert.deepEqual(
        d.rows
          .find((r) => r.group)
          .ids.slice()
          .sort(),
        ['02079K107', '02079K305'],
      )
    }
    const [count, w, caption] = stats(d)
    assert(!/groupe|ligne/i.test(caption))
    if (d.period === '2026-09-30' && d.grouped && ['cathie-wood', 'berkshire'].includes(k))
      assert.equal(caption, '5 premières entreprises')
    if (d.grouped && k === 'gayner') assert.match(caption, /expositions/)
    if (d.period === '2026-09-30' && k === 'pabrai') assert.equal(caption, 'sur seulement 2 positions')
    assert.equal(w, d.rows.slice(0, count).reduce((a, r) => a + r.value, 0) / d.t)
    assert(count < d.rows.length || count === 1)
    for (const n of [1, Math.ceil(d.rows.length / 2), d.rows.length]) {
      const pages = pagination(d, n)
      assert(pages.every((a) => a.length > 0 && a.length <= 16 && Math.abs(a.length - pages[0].length) <= 1))
      assert.deepEqual(
        [...d.rows.slice(0, n).flatMap((r) => r.ids), ...pages.flat().map((h) => h.cusip)].sort(),
        [...values.keys()].sort(),
      )
    }
  }
}
for (const [slug] of MODEL_INVESTORS) {
  const d = adapt(modelPortfolio(slug))
  assert(d.model && !d.grouped && d.rows.reduce((a, r) => a + r.value, 0) === d.t)
  assert(!d.sources.some((u) => u.includes('sec.gov/Archives/edgar/')))
}
const pair = ['02079K107', '02079K305'].map((cusip) => ({
  issuerName: 'Alphabet Inc',
  shareClass: 'Common Stock',
  cusip,
}))
const date = '2026-09-30'
assert.equal(alphabetPair(pair, date).length, 2)
for (const patch of [
  { shareClass: 'ADR' },
  { issuerName: 'Alphabet Holdings' },
  { putCall: 'CALL' },
  { cusip: pair[0].cusip },
  { shareClass: 'Preferred' },
])
  assert.deepEqual(alphabetPair([pair[0], { ...pair[1], ...patch }], date), [])
assert.deepEqual(alphabetPair(pair, '2026-12-31'), [])
assert.equal(pc(0.00001), '<0,01 %')
assert.equal(pc(0.0048), '0,48 %')
assert(descending({ value: 1, cusip: 'A' }, { value: 1, cusip: 'B' }) < 0)
for (const s of [{ total: 0 }, { total: NaN }, { holdings: [] }]) {
  assert.throws(() => adapt({ ...normalizePortfolio(load('ackman')), ...s }))
}
const bad = load('ackman')
bad.data.snapshot.periodEnd = '2099-12-31'
assert.throws(() => normalizePortfolio(bad))
const amended = load('ackman'),
  s = amended.data.snapshot
const old = adapt(normalizePortfolio(amended))
for (const row of s.holdings) {
  if (row === s.holdings[0]) {
    row.value += 100
    s.declaredTotal += 100
    s.reportedCoverTotal += 100
    row.sourceRows[0].value += 100
    row.issuerName = 'Autre titre'
  }
  row.weight = row.value / s.declaredTotal
}
const updated = adapt(normalizePortfolio(amended))
assert.equal(updated.t, old.t + 100)
assert(!updated.original.find((r) => r.cusip === s.holdings[0].cusip).tk)
s.holdings[0].sourceRows = []
assert.throws(() => adapt(normalizePortfolio(amended)))
console.log({ ok, groups, blocked, models: MODEL_INVESTORS.length })

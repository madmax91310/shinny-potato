import assert from 'node:assert/strict'
import { createFormatEngine } from '../src/pages/tweet-midi/engine.js'

const assets = ['A', 'B', 'C', 'D'].map((id) => ({ id, label: id }))
const dates = { A: [1, 3], B: [3, 2, 1], C: [2, 1], D: [1] }
const engine = createFormatEngine({
  MARKET_ASSETS: assets,
  ANNIVERSAIRE_ELIGIBLE_ASSETS: assets,
  historyOptionLabel: (id) => id,
  getAnnualReturnStartYears: (id) => dates[id].map((y) => 2000 + y),
  getValidYearsBackOptions: (id) => dates[id],
})
const original = Math.random
try {
  for (const format of ['anniversaire', 'performance-depuis']) {
    const mode = 'comparatif'
    const pool = engine.poolForFormat(format, mode)
    const field = format === 'anniversaire' ? 'yearsBack' : 'year'
    assert.deepEqual(
      pool.map((it) => [it.assetIdA + it.assetIdB, it[field] % 100]),
      [
        ['AB', 3],
        ['AB', 1],
        ['AC', 1],
        ['AD', 1],
        ['BC', 2],
        ['BC', 1],
        ['BD', 1],
        ['CD', 1],
      ],
    )
    for (const history of [[], [pool[0].id, pool[0].id, 'unrelated'], pool.map((it) => it.id)]) {
      const expected = pool.filter((it) => !history.slice(1 - pool.length).includes(it.id))
      expected.forEach((it, i) => {
        Math.random = () => (i + 0.5) / expected.length
        assert.deepEqual(engine.pickNext(format, history, mode), it)
      })
    }
    for (const subjectId of ['A', 'B', 'C', 'D']) {
      const options = pool.filter((it) => [it.assetIdA, it.assetIdB].includes(subjectId))
      assert.deepEqual(
        engine.getSecondaryOptionsForFormat(format, mode, subjectId),
        [...new Set(options.map((it) => it[field]))].sort(),
      )
      for (const it of options) {
        const subjectIdB = it.assetIdA === subjectId ? it.assetIdB : it.assetIdA
        const result = engine.pickForSelection({
          format,
          mode,
          subjectId,
          subjectIdB,
          secondaryId: String(it[field]),
          history: [it.id],
        })
        assert.equal(result.addToHistory, false)
        assert.deepEqual(
          result.item,
          field === 'year' ? it : { ...it, assetIdA: subjectId, assetIdB: subjectIdB },
        )
      }
    }
  }
} finally {
  Math.random = original
}

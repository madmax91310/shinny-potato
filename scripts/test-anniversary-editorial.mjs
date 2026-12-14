import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { anniversaryResult } from '../src/pages/tweet-midi/anniversaryEditorial.js'

// Cas synthétiques : le facteur vient des niveaux, jamais du pourcentage affiché.
for (const [gain, ratio, expected] of [
  [100, 2, '📈 +100,0 % (× 2)'],
  [200, 3, '📈 +200,0 % (× 3)'],
  [300.001, 4.00001, '📈 +300,0 % (environ × 4)'],
  [99.999, 1.99999, '📈 +100,0 %'],
  [-20, 0.8, '📉 −20,0 %'],
  ...[-0.001, 0, 0.001].map(value => [value, 1 + value / 100, 'Stable à 0,1 % près']),
]) assert.equal(anniversaryResult(gain, ratio), expected)

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-14T12:00:00Z') })
const { poolForFormat, buildTweetText, getMarketAsset, FORMATS, MODES } = await import('../src/pages/tweet-midi/engines/anniversaire.js')
const { resolveAnniversaryLevel } = await import('../src/data/anniversary-levels.js')
const singles = poolForFormat(FORMATS.ANNIVERSAIRE)
const sample = new Set(['bitcoin','cac40','sp500','lvmh','or','msciWorld','ethereum','nasdaq100','apple'])
const pairs = poolForFormat(FORMATS.ANNIVERSAIRE, MODES.COMPARATIF)
const selected = pairs.filter(i => sample.has(i.assetIdA) && sample.has(i.assetIdB))
const stats = { assets: new Set(singles.map(i => i.assetId)).size, singles: singles.length, pairs: pairs.length, selected: selected.length, warnings: 0, gaps: 0, incomplete: 0 }
for (const item of [...singles, ...selected]) {
  const text = buildTweetText(item)
  assert.doesNotMatch(text, /NaN|undefined|Infinity|💬|👇|[?]|[−+]0,0 %|📈 −|📉 \+/)
  const ids = item.assetId ? [item.assetId] : [item.assetIdA, item.assetIdB]
  const observations = ids.map(id => resolveAnniversaryLevel(id, ''))
  for (const id of ids) {
    const { anniversaryVariant, sourceCredit } = getMarketAsset(id)
    for (const detail of [anniversaryVariant, sourceCredit].filter(Boolean)) assert.ok(text.includes(detail), item.id)
  }
  if (observations.includes(null)) {
    assert.match(text, /à saisir/)
    stats.incomplete++
    continue
  }
  for (const observation of observations) assert.ok(text.includes(observation.label), item.id)
  assert.equal(text.match(/📈|📉|Stable/g)?.length, ids.length, item.id)
  if (item.assetId) {
    assert.ok(text.includes(item.yearsBack === 1 ? 'Il y a un an,' : `Il y a ${item.yearsBack} ans,`))
  } else {
    for (const id of ids) assert.ok(text.split('\n')[0].includes(getMarketAsset(id).label))
    assert.notEqual(text.includes('📌'), text.includes('Écart :'), item.id)
    if (text.includes('📌')) stats.warnings++
    else stats.gaps++
  }
}

// Saisies synthétiques sur les historiques figés.
const pair = selected.find(i => i.assetIdA === 'bitcoin' && i.assetIdB === 'ethereum')
const manual = buildTweetText(pair, { niveauActuel: '1', niveauActuelB: '5000' })
assert.match(manual, /Saisie manuelle/)
assert.ok(manual.indexOf('Ξ Ethereum') < manual.indexOf('₿ Bitcoin'))
assert.match(manual, /points de pourcentage/)
const incomplete = buildTweetText(pair, { niveauActuel: '-1' })
assert.match(incomplete, /à saisir/)
assert.doesNotMatch(incomplete, /Écart/)
assert.match(buildTweetText(singles[0], { niveauActuel: '0' }), /à saisir/)
console.log(stats)

// Ordre de sélection, égalité et deux baisses synthétiques sur les vrais niveaux de départ.
const { default: engine } = await import('../src/pages/tweet-midi/engines/anniversaire.js')
const choose = (subjectId, subjectIdB) => engine.pickForSelection({
  format: FORMATS.ANNIVERSAIRE, mode: MODES.COMPARATIF, subjectId, subjectIdB, secondaryId: 1, history: [],
}).item
const reversed = choose('ethereum', 'bitcoin')
assert.equal(reversed.assetIdA, 'ethereum')
assert.equal(pair.assetIdA, 'bitcoin')
const byId = Object.fromEntries(engine.buildAnniversaryPublication(reversed).rows.map(row => [row.asset.id, row]))
const { ethereum: eth, bitcoin: btc } = byId
for (const [left, right, first] of [[1, 1, 'ethereum'], [.5, .75, 'bitcoin'], [.75, .5, 'ethereum']]) {
  const anniversary = engine.buildAnniversaryPublication(reversed, String(eth.hist * left), String(btc.hist * right))
  const text = buildTweetText({ ...reversed, anniversary })
  const [a, b] = anniversary.rows
  assert.equal(a.asset.id, first)
  assert.ok(text.startsWith(`⚖️ ${a.asset.label} et ${b.asset.label} sur un an`))
  assert.ok(text.indexOf(a.asset.icon) < text.indexOf(b.asset.icon))
  assert.doesNotMatch(text, /Aujourd’hui/)
  assert.equal(text.match(/Saisie manuelle/g).length, 1)
  if (left === right) assert.equal(text.match(/Stable/g).length, 2)
  else assert.equal(text.match(/📉/g).length, 2)
}
const gold = choose('or', 'bitcoin')
const mixed = engine.buildAnniversaryPublication(gold, '', '100')
assert.deepEqual(mixed.rows.map(row => row.asset.id), ['or', 'bitcoin'])
const mixedText = buildTweetText({ ...gold, anniversary: mixed })
assert.match(mixedText, /Saisie manuelle/)
assert.doesNotMatch(mixedText, /Aujourd’hui|Écart :/)
if (mixed.rows[0].observation) {
  assert.match(mixedText, /Moyenne de/)
  assert.match(mixedText, /Dates de valorisation différentes/)
}

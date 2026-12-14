import assert from 'node:assert/strict'
import { annualColumns, buildRanking, buildTweet, commonCoverage, rankRows } from '../src/pages/performance-rankings/engine.js'
import { annualImagePercent, annualRankingColumns, annualRankingError, annualRankingLayout, annualRankingPanels, contrastText } from '../src/pages/performance-rankings/annualRanking.js'
import { COLORS } from '../src/pages/performance-rankings/palette.js'

// Synthetic calendars only: financial refreshes must never change these expectations.
const make = (id, years, shortLabel = id) => ({ id, label: id, shortLabel, frequency: 'annual', currency: 'EUR', basis: 'fund-nav', years })
const assets = [make('a', { 2018: 10.001, 2019: -4 }), make('b', { 2018: 10.002, 2019: -4 }), make('c', { 2018: 10.001, 2019: 2 })]
const result = buildRanking(assets, { mode: 'years', startYear: 2018, endYear: 2019 })
const columns = annualRankingColumns(result)
assert.deepEqual(columns[0].rows.map(r => r.id), ['b', 'a', 'c'])
assert.deepEqual(columns[0].rows.map(r => r.rank), [1, 2, 2])
assert.deepEqual(columns[0].rows.map(r => r.tied), [false, true, true])
assert.deepEqual(columns[1].rows.map(r => r.id), ['c', 'a', 'b'])
assert.deepEqual(columns[1].rows.map(r => r.rank), [1, 2, 2])
assert.equal(annualImagePercent(10.001), annualImagePercent(10.002))
assert.deepEqual(rankRows([{ value: 1, order: 0 }, { value: 1 + 1e-10, order: 1 }]).map(r => r.rank), [1, 2])
for (const column of columns) for (const row of column.rows) {
  assert.equal(row.value, annualColumns(result).find(c => c.label === column.label).rows.find(r => r.id === row.id).value)
  assert.equal(row.color, COLORS[assets.findIndex(a => a.id === row.id)])
  assert.equal(contrastText(row.color), '#101c29')
}
assert.match(annualImagePercent(0), /^\+/)
assert.match(annualImagePercent(-2), /^−/)
assert.equal(contrastText('#000000'), '#ffffff')
assert.equal(contrastText('#ffffff'), '#101c29')
const before = JSON.stringify(result)
annualRankingColumns(result)
assert.equal(JSON.stringify(result), before)
assert.match(buildTweet(result, 'Ma sélection'), /%\/an/)
const missing = [assets[0], make('gap', { 2019: 1 })]
assert.deepEqual(commonCoverage(missing).years, [2019])
assert.throws(() => buildRanking(missing, { mode: 'years', startYear: 2018, endYear: 2019 }), /couvertes/)
assert.throws(() => commonCoverage([assets[0], { ...assets[1], currency: 'USD' }]), /même devise/)
assert.throws(() => annualRankingColumns({ ...result, columns: [{ ...result.columns[0], rows: result.columns[0].rows.slice(1) }, result.columns[1]] }), /absente/)
assert.equal(annualRankingColumns({ ...result, columns: [{ ...result.columns[0], partial: true }] })[0].partial, true)
const manyYears = { ...result, columns: Array.from({ length: 8 }, (_, i) => ({ ...result.columns[0], label: String(2010 + i) })) }
assert.match(annualRankingError(manyYears), /maximum 7/)
const longColumns = annualRankingColumns(manyYears)
assert.deepEqual(annualRankingPanels(longColumns).map(panel => panel.length), [4, 4])
assert.deepEqual(annualRankingPanels(longColumns).flat(), longColumns)
const duplicates = buildRanking([make('one', { 2018: 1, 2019: 1 }, 'Même nom'), make('two', { 2018: 2, 2019: 2 }, 'Même nom')], { mode: 'years', startYear: 2018, endYear: 2019 })
assert.deepEqual(annualRankingColumns(duplicates)[0].rows.map(r => r.label), ['two', 'one'])
for (let count = 2; count <= 6; count++) for (let years = 2; years <= 7; years++) {
  const l = annualRankingLayout(count, years)
  assert(l.cellWidth - l.gap >= 226)
  assert(l.height < 1300)
  assert(l.height - (l.tableY + l.headerHeight + count * l.rowHeight) <= 52)
}
assert.throws(() => annualRankingLayout(7, 2))
assert.throws(() => annualRankingLayout(2, 8))
console.log('Annual ranking: exact stable ties, precision, shared values, colours, missing data, currency, full years, names and 30 layouts passed.')


// A working selection never changes its source or reassigns surviving colours.
const { publicationDraft, selectionFilename, workingColors } = await import('../src/pages/performance-rankings/workingSelection.js')
const profile = Object.freeze({ ids: Object.freeze(['a', 'b', 'c']) })
const initialColors = workingColors(profile.ids)
const adjustedColors = workingColors(['b', 'c', 'd'], initialColors)
assert.deepEqual(profile.ids, ['a', 'b', 'c'])
assert.equal(adjustedColors.b, initialColors.b)
assert.equal(adjustedColors.c, initialColors.c)
assert.equal(new Set(Object.values(adjustedColors)).size, 3)
const coloured = { ...result, assets: result.assets.map(a => ({ ...a, rankingColor: adjustedColors[a.id] ?? initialColors[a.id] })) }
for (const column of annualRankingColumns(coloured)) for (const row of column.rows) assert.equal(row.color, coloured.assets.find(a => a.id === row.id).rankingColor)
const handEdited = 'Mes retouches\navec des espaces  et une fin\n'
assert.deepEqual(publicationDraft('nouveau', 'selection-2', { owner: 'selection-1', value: handEdited }), { text: handEdited, stale: true })
assert.deepEqual(publicationDraft('nouveau', 'selection-2', null), { text: 'nouveau', stale: false })
assert.equal(publicationDraft('identique', 'EUR', { owner: 'USD', value: handEdited }).stale, true)
assert.match(selectionFilename({ ...result, assets: [assets[1], assets[2]] }, 'annual'), /^classement-annual-b-c-EUR-/)
assert(!selectionFilename({ ...result, assets: [assets[1], assets[2]] }, 'annual').includes('annual-a-'))
assert.equal(annualRankingColumns({ ...result, columns: [result.columns[0]] }).length, 1)
assert.equal(annualRankingLayout(2, 1).width, 1000)
const reference = { ...assets[0], benchmark: true, shortLabel: 'ETF Référence' }
assert.match(buildTweet({ ...result, assets: [reference, { ...assets[1], instrumentType: 'EQUITY' }, { ...assets[2], instrumentType: 'EQUITY' }] }, 'Ma sélection'), /ces deux actions/)
assert.match(buildTweet(result, 'Ma sélection'), /en EUR/)
assert(!buildTweet({ ...result, assets: [assets[1], assets[2]] }, 'Ma sélection').includes('ETF Référence'))
console.log('Temporary selections: source immutability, stable colours, exact drafts, stale snapshots, selected filenames, dynamic hooks and currency passed.')

// Distinct returns can share a rounded figure even beside a genuine tie.
assert.deepEqual(columns[0].rows.map(r => r.percent), Array(3).fill('≈ +10,00 %'))
assert.deepEqual(columns[1].rows.map(r => r.percent), ['+2,0 %', '−4,0 %', '−4,0 %'])
const single = members => buildRanking(members, { mode: 'year', startYear: 2018 })
const losses = single([-3.21, -3.24, -4, .001, -.001].map((rate, i) => make(String(i), { 2018: rate })))
assert.deepEqual(annualRankingColumns(losses)[0].rows.map(r => r.percent),
  ['+< 0,01 %', '−< 0,01 %', '−3,21 %', '−3,24 %', '−4,0 %'])
const closeText = buildTweet(single(assets), 'Duel')
assert.equal(closeText.match(/≈ \+10,0 %/g).length, 3)
assert.match(closeText, /valeurs liquidatives officielles · revenus réinvestis/)
assert.doesNotMatch(closeText, /Calendriers NAV/)
const longName = 'Un fonds au libellé complet particulièrement long'
const twins = assets.slice(0, 2).map(asset => ({ ...asset, label: longName, shortLabel: 'Court' }))
const duel = single([...twins, reference].map((asset, i) => ({ ...asset, id: String(i) })))
const duelText = buildTweet(duel, 'Duel')
for (const row of annualRankingColumns(duel)[0].rows) assert(duelText.includes(row.label + ' : '))
assert(duelText.includes(longName + ' (0)'))
assert(duelText.includes('ETF Référence : '))

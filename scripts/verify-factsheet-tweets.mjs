import { SHEETS } from '../src/data/index-factsheets.js'
import { buildFactsheetTweet } from '../src/pages/factsheet-tweets/lib.js'
import assert from 'node:assert/strict'
import { indexObservation } from '../src/pages/factsheet-tweets/editorial.js'
import { completeAutomatedRecord } from '../src/data/automated-index-sheets.js'
import AUTOMATED_INDEX_RECORDS from '../src/data/automated-indices.json' with { type: 'json' }
import { lastCompleteYear } from '../src/data/annual-window.js'

// Every complete automated index has a sheet; the count follows the registry instead of a frozen figure.
assert.ok(SHEETS.length >= 40, 'au moins les quarante sujets historiques')
for (const [id, record] of Object.entries(AUTOMATED_INDEX_RECORDS)) if (completeAutomatedRecord(record)) assert.ok(SHEETS.some(sheet => sheet.id === id), `${id} : indice complet sans fiche`)
for (const id of ['msci-world-consumer-discretionary', 'msci-world-communication-services']) assert.ok(SHEETS.some(sheet => sheet.id === id), id)
assert.equal(new Set(SHEETS.map(sheet => sheet.id)).size, SHEETS.length, 'Identifiants de fiches uniques')
assert(SHEETS.some(sheet => sheet.id === 'world-islamic'), 'Indice World Islamic raccordé')
for (const sheet of SHEETS) {
  const text = buildFactsheetTweet(sheet)
  assert.match(text, /^🔎 Dans les coulisses /)
  assert.doesNotMatch(text, /(?<!\p{L})(tu|ton|tes|ta|toi)(?!\p{L})/iu)
  assert.match(text, /👇[\s\S]*🏆[\s\S]*💡[\s\S]*📊[\s\S]*💬 .+[.?]$/)
  assert.doesNotMatch(text, /Ce qui m’intéresse|Je regarderais|Son univers :|Ajouter des marchés ou des entreprises ne leur/)
  const countries = sheet.countries.reduce((sum, [, weight]) => sum + weight, 0)
  const sectors = sheet.sectors.reduce((sum, [, weight]) => sum + weight, 0)
  if (countries > 100.15 || countries < 79) throw new Error(`${sheet.id}: pays incohérents : ${countries}`)
  if (sectors > 100.15 || sectors < 50 && !sheet.methodologyPanels) throw new Error(`${sheet.id}: secteurs incohérents : ${sectors}`)
  if (!sheet.source.every((source) => source.url.startsWith('https://'))) throw new Error(`${sheet.id}: source absente`)
  if (!sheet.snapshot || !sheet.performance.date || !sheet.performance.detail) throw new Error(`${sheet.id}: dates ou méthode absentes`)
  if (!sheet.returns?.length || sheet.returns.some(([year, value]) => year < 2021 || year > lastCompleteYear() || !Number.isFinite(value))) throw new Error(`${sheet.id}: rendements incomplets`)
  if (sheet.performance.kind === 'ETF' && (!sheet.isin || !text.includes(`performances de l’ETF ${sheet.isin}`))) throw new Error(`${sheet.id}: confusion indice/ETF`)
  if (sheet.performance.kind === 'indice' && text.includes('performances de l’ETF')) throw new Error(`${sheet.id}: fausse attribution des rendements`)
  if (/undefined|NaN/.test(text)) throw new Error(`${sheet.id}: texte invalide`)
  // Une remarque naturelle n’a pas besoin de commencer systématiquement par « je ».
  assert(indexObservation(sheet).trim() && text.includes(indexObservation(sheet)), `${sheet.id}: remarque absente`)
  for (const [year, value] of sheet.returns) {
    const display = `${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
    assert(text.includes(`${year} : ${display}`), `${sheet.id}: rendement altéré`)
  }
  for (const [, method] of sheet.methodologyPanels ?? []) assert(text.includes(method), `${sheet.id}: méthode perdue`)
  if (sheet.performance.historyNote) assert(text.includes(sheet.performance.historyNote.replace('Les poids sont ceux de l’indice au 31 août 2026 ; les rendements', 'Les rendements')), `${sheet.id}: changement d’indice masqué`)
  console.log(`${sheet.id}: pays ${countries.toFixed(2)} %, secteurs ${sectors.toFixed(2)} %, ${text.length} caractères`)
}

// Les chiffres, le tri et le commentaire doivent suivre une nouvelle composition.
const world = SHEETS.find(sheet => sheet.id === 'world')
const refreshed = buildFactsheetTweet({ ...world, constituents: 800,
  countries: [['🇯🇵 Japon', 65], ['🇺🇸 États-Unis', 35]],
  sectors: [['🏥 Santé', 60], ['💻 Technologie', 40]],
  holdings: [['ALPHABET C', 8], ['APPLE', 3], ['ALPHABET A', 12], ['NVIDIA', 1]],
})
assert.match(refreshed, /800 titres/)
assert.match(refreshed, /Japon : 65 %/)
assert.doesNotMatch(refreshed, /73 €|72,94|plus d’un millier|27,85|17,89/)
assert.match(refreshed, /Santé : 60 %[\s\S]*Technologie : 40 %/)
assert.match(refreshed, /4 lignes représentent 24 %/)
assert.match(buildFactsheetTweet({ ...world, holdings: [['APPLE', 1]] }), /Cette première ligne représente 1 %/)
assert.doesNotMatch(buildFactsheetTweet({ ...world, holdings: [], sectors: [], countries: [] }), /undefined|NaN|premières lignes :|quelques grandes entreprises/)
assert.doesNotMatch(buildFactsheetTweet({ ...SHEETS.find(s => s.id === 'acwi'), countries: [['🇯🇵 Japon', 60], ['🇺🇸 États-Unis', 40]] }), /majorité américaine/)
assert.doesNotMatch(buildFactsheetTweet({ ...SHEETS.find(s => s.id === 'em-standard'), countries: [['🇮🇳 Inde', 100]] }), /place cumulée de Taïwan/)
console.log('Mises à jour : poids, classement, catégories d’actions et absence de positions vérifiés.')

const acwi = SHEETS.find(s => s.id === 'acwi')
assert.doesNotMatch(buildFactsheetTweet({ ...acwi, countries: [['Japon', 60], ['États-Unis', 40]] }), /près des deux tiers|majorité américaine/)
assert.match(buildFactsheetTweet({ ...acwi, countries: [['États-Unis', 55], ['Japon', 45]] }), /États-Unis : 55 %/)
const euro = SHEETS.find(s => s.id === 'eurostoxx50')
const changedEuro = buildFactsheetTweet({ ...euro, holdings: [['SIEMENS AG-REG', 12], ['ASML', 3]] })
assert.match(changedEuro, /Siemens : 12 %/)
assert.doesNotMatch(changedEuro, /ASML représente à elle seule|poids de ASML/)
assert.doesNotMatch(buildFactsheetTweet({ ...euro, holdings: [['ASML', 9]] }), /plus de 10 %/)

// La fiche et les prochaines collectes suivent la même version nette réinvestie.
const stoxx = SHEETS.find(s => s.id === 'stoxx600')
assert.match(stoxx.performance.detail, /EUR, dividendes nets réinvestis/)
assert.doesNotMatch(buildFactsheetTweet(stoxx), /hors dividendes|Price Return|Les dividendes ne sont pas comptés/)
assert.equal(new Map(stoxx.returns).get(2025), 19.8)

// EUR must match Performance depuis's official ACWI series, without changing composition.
const { factsheetInCurrency, canUseEuros } = await import('../src/pages/factsheet-tweets/performanceCurrency.js')
const officialCurrencies = (await import('../src/data/official-performance-currencies.json', { with: { type: 'json' } })).default
const euroAcwi = factsheetInCurrency(acwi, 'EUR')
assert.equal(canUseEuros(acwi), true)
for (const [year, value] of euroAcwi.returns) assert.equal(value, officialCurrencies.msciAcwi.EUR.annualReturns[year])
assert.strictEqual(euroAcwi.countries, acwi.countries)
assert.strictEqual(euroAcwi.holdings, acwi.holdings)
assert.strictEqual(factsheetInCurrency(acwi), acwi)
assert.equal(euroAcwi.performance.tenYear, undefined)
assert.match(buildFactsheetTweet(euroAcwi), /EUR, dividendes bruts réinvestis/)
assert.doesNotMatch(buildFactsheetTweet(euroAcwi), /en dollars|rendements nets|Sur dix ans/)
const unknownCurrency = { ...acwi, id: 'unknown', performance: { ...acwi.performance, detail: 'Devise inconnue' } }
assert.equal(canUseEuros(unknownCurrency), false)
assert.throws(() => factsheetInCurrency(unknownCurrency, 'EUR'))
const { convertCalendarReturn } = await import('../src/data/calendar-fx.js')
const nasdaq = SHEETS.find(s => s.id === 'nasdaq-pea')
assert.equal(nasdaq.source.find(source => source.url === 'https://indexes.nasdaq.com/docs/FS_XNDX.pdf')?.label,
  'Nasdaq-100 Total Return (XNDX)')
assert.match(nasdaq.source[0].label, /Composition.*Amundi/)
for (const [year, value] of factsheetInCurrency(nasdaq, 'EUR').returns) {
  assert.equal(value, convertCalendarReturn(new Map(nasdaq.returns).get(year), year, 'USD', 'EUR'))
}
const converted = factsheetInCurrency({ ...acwi, id: 'conversion-test' }, 'EUR')
for (const [year, value] of converted.returns) assert.equal(value, convertCalendarReturn(new Map(acwi.returns).get(year), year, 'USD', 'EUR'))
assert.equal(converted.performance.detail, acwi.performance.detail.replace(/USD|dollars/g, 'EUR'))
assert.match(converted.performance.currencyNote, /BCE/)
console.log('EUR : ACWI officiel identique à Performance depuis, composition conservée, conversion BCE et historique incomplet vérifiés.')

const { yearGrid } = await import('../src/pages/factsheet-tweets/canvasImage.js')
const { angles } = await import('../src/pages/factsheet-tweets/angles.js')
const { companyLogoIdentity } = await import('../src/pages/factsheet-tweets/companyLogos.js')
const { sortedRows } = await import('../src/pages/factsheet-tweets/editorial.js')
const { checkFactsheetLogos } = await import('./check-factsheet-logos.mjs')
console.log(SHEETS.length, 'fiches,', checkFactsheetLogos(SHEETS), 'positions vérifiées')
const russell = { id: 'russell-2000' }
// Amundi LU1681038672, INDEX_TOP10 on 2026-12-16 (index, not swap basket).
const alkermes = 'ALKERMES PLC'
const rotated = { ...russell, holdings: [
  [alkermes, 0.419832], ['CARETRUST REIT INC', 0.339051],
  ['TG THERAPEUTICS INC', 0.337625], ['PRAXIS PRECISION MEDICINES I', 0.329263],
] }
const original = structuredClone(rotated.holdings)
assert.equal(checkFactsheetLogos([rotated]), 4)
assert.deepEqual(rotated.holdings, original)
assert.equal(companyLogoIdentity(russell, alkermes)?.id, 'alkermes')
assert.equal(companyLogoIdentity(russell, '', ['IE00B56GVS15'])?.id, 'alkermes')
assert.equal(companyLogoIdentity(russell, alkermes, ['IE00B56GVS15', 'US74006W2070']), null)
assert.equal(companyLogoIdentity(russell, 'ALKERMES PLC RIGHTS'), null)
assert.equal(companyLogoIdentity(euro, alkermes), null)
// Amundi LU1681038672, INDEX_TOP10 on 2026-12-17.
const protagonist = 'PROTAGONIST THERAPEUTICS INC'
assert.equal(checkFactsheetLogos([{ ...russell, holdings: [
  [alkermes, 0.416863], ['TG THERAPEUTICS INC', 0.343738],
  [protagonist, 0.339004], ['KRYSTAL BIOTECH INC', 0.336311],
] }]), 4)
assert.equal(companyLogoIdentity(russell, protagonist)?.id, 'protagonist')
assert.equal(companyLogoIdentity(russell, '', ['US74366E1029'])?.id, 'protagonist')
assert.equal(companyLogoIdentity(russell, protagonist, ['US74366E1029', 'IE00B56GVS15']), null)
assert.equal(companyLogoIdentity(russell, protagonist + ' RIGHTS'), null)
assert.equal(companyLogoIdentity(euro, protagonist), null)
const praxis = 'PRAXIS PRECISION MEDICINES I'
for (const name of [praxis, 'PRAXIS PRECISION MEDICINES INC', 'Praxis Precision Medicines Inc.', 'PRAXIS PRECISION MEDICINES ORD'])
  assert.equal(companyLogoIdentity(russell, name)?.id, 'praxis', name)
assert.equal(companyLogoIdentity(euro, 'ALLIANZ SE-REG')?.file, 'official-logos/allianz.svg')
assert.equal(companyLogoIdentity(euro, '', ['DE0008404005'])?.id, 'allianz')
assert.equal(companyLogoIdentity(russell, '', ['US74006W2070'])?.id, 'praxis')
assert.equal(companyLogoIdentity(russell, praxis, ['US74006W2070', 'DE0008404005']), null)
assert.equal(companyLogoIdentity(russell, 'PRAXIS PRECISION MEDICINES II'), null)
assert.equal(companyLogoIdentity(euro, 'ALLIANZ SE-REG RIGHTS'), null)
assert.equal(companyLogoIdentity(euro, praxis), null)
assert.throws(() => checkFactsheetLogos([{ ...russell, holdings: [[praxis, 2], ['PRAXIS OTHER', 1]] }], 'absent-fixture'),
  /russell-2000 · rang 1 · PRAXIS PRECISION MEDICINES I · ENOENT .*praxis.jpg\nrussell-2000 · rang 2 · PRAXIS OTHER · identité inconnue/)
for (const sheet of SHEETS) {
  assert.ok(angles[sheet.id]?.closing, sheet.id)
  for (const [name] of sortedRows(sheet.holdings).slice(0, 4)) assert.ok(companyLogoIdentity(sheet, name)?.file, name)
}
const sparse = [[2025, 0], [2021, 150.25], [2023, -9.1]]
assert.deepEqual(yearGrid(sparse), [[[2021, 150.25], [2023, -9.1], [2025, 0]]])
assert.deepEqual(yearGrid([...sparse, ...sparse]).map(row => row.length), [3, 3])
assert.deepEqual(yearGrid([]), [])
const partial = { ...world, constituents: undefined, indexFacts: {targetConstituents: 500}, returns: sparse,
  holdings: [['SAMSUNG ELECTRONICS CO', 3], ['SAMSUNG ELECTRONICS PREF', .001]],
  performance: {kind: 'ETF', detail: 'Rendements en EUR après frais', date: '2025-12-31', annualizedFiveYear: 5, tenYear: 7, historyNote: 'Historique simulé.'}, isin: 'TEST' }
const example = buildFactsheetTweet(partial)
assert.match(example, /500 sociétés visées[\s\S]*2 premières lignes[\s\S]*préférentielles[\s\S]*< 0,01 %/)
assert.match(example, /ETF TEST[\s\S]*2021 : \+150,25 %[\s\S]*2025 : 0,00 %[\s\S]*5 ans[\s\S]*10 ans[\s\S]*Historique simulé/)
for (const id of ['msci-world-minimum-volatility-usd', 'stoxx600']) {
  const base = SHEETS.find(s => s.id === id)
  assert.ok(factsheetInCurrency(base, id === 'stoxx600' ? 'USD' : 'EUR').performance.detail.includes(base.index))
}

// Retain the reviewed Russell identities even when the four leading holdings rotate.
const { readFileSync } = await import('node:fs')
const { createHash } = await import('node:crypto')
const indexSources = JSON.parse(readFileSync(new URL('../public/asset-art/index-logos/sources.json', import.meta.url)))
for (const [name, id] of Object.entries({
  'CARETRUST REIT INC': 'caretrust',
  'TG THERAPEUTICS INC': 'tg-therapeutics',
  'KRYSTAL BIOTECH INC': 'krystal-bio',
  'RYMAN HOSPITALITY PROP': 'ryman',
})) {
  const logo = companyLogoIdentity({ id: 'russell-2000' }, name)
  assert.equal(logo?.id, id, name)
  const bytes = readFileSync(new URL('../public/asset-art/' + logo.file, import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), logo.sha256 ?? indexSources[id].sha256, name)
}

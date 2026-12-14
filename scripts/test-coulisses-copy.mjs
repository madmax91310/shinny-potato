import assert from 'node:assert/strict'
import { SHEETS } from '../src/pages/factsheet-tweets/data.js'
import { getIndexConcentration } from '../src/data/index-company-compositions.js'
import { buildFactsheetTweet } from '../src/pages/factsheet-tweets/lib.js'
import { factsheetVariants, factsheetInVariant, factsheetCurrencies, factsheetInCurrency } from '../src/pages/factsheet-tweets/performanceCurrency.js'

const hooks = new Set()
const questions = new Set()
const pct = n => n.toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' %'
let versions = 0
for (const sheet of SHEETS.filter(s => !s.compositionOnly)) {
  const concentration = getIndexConcentration(sheet.id)
  const original = buildFactsheetTweet(sheet, concentration)
  const hook = original.split('\n')[2]
  const question = original.split('\n').at(-1)
  assert(!hooks.has(hook) && !questions.has(question), sheet.id)
  hooks.add(hook)
  questions.add(question)
  for (const variant of ['native', ...factsheetVariants(sheet)]) {
    const base = factsheetInVariant(sheet, variant)
    for (const currency of ['native', ...factsheetCurrencies(base)]) {
      const current = factsheetInCurrency(base, currency)
      const text = buildFactsheetTweet(current, concentration)
      assert.equal(text.split('📊')[0], original.split('📊')[0])
      assert(text.endsWith(question))
      assert.equal(text.normalize('NFC'), text)
      assert.doesNotMatch(text, /\r|\n{3}|[ \t]$|\*\*|`|^#|�|undefined|\bNaN\b|autres pays publiés|regardons les poids|ma lecture|il convient de noter/imu)
      assert.match(text, /^🔎.*\n\n.+👇.*🌍.*🏢.*🏆.*💡.*📊.*💬 .+[.?]$/su)
      assert(text.includes(current.performance.detail.replace(/\.$/, '')))
      if (current.performance.currencyNote) assert(text.includes(current.performance.currencyNote))
      for (const [year, value] of current.returns) {
        const color = value > 0 ? '🟢' : value < 0 ? '🔴' : '⚪'
        assert(text.includes(`${color} ${year} : ${value > 0 ? '+' : ''}${pct(value)}`))
      }
      versions++
    }
  }
  // Incomplete snapshots must not recover prior observations from indexFacts.
  const empty = buildFactsheetTweet({ ...sheet, countries: [], sectors: [], holdings: [], constituents: null }, concentration)
  assert.doesNotMatch(empty, /🏆|🌍|🏢|NaN|undefined|Par entreprise au|Sur 1 000 €|première ligne,/u)
}

const render = (id, patch) => buildFactsheetTweet({ ...SHEETS.find(s => s.id === id), ...patch })
const taiwan = 'TAIWAN SEMICONDUCTOR MFG'
const countries = [['Taïwan', 30], ['Inde', 14], ['Brésil', 29], ['Chine', 27]]
const holdings = [['SAMSUNG ELECTRONICS CO', 4], [taiwan, 17]]
const reference = SHEETS.find(s => s.id === 'em-esg')
function simulate(patch) {
  const snapshot = { countries, holdings, ...patch }
  return render('em-esg', { ...snapshot, indexFacts: { ...reference.indexFacts, ...snapshot } })
}
const example = simulate({})
assert.match(example, /Saviez-vous que TSMC.*indiennes/)
assert.match(example, /ensemble ce qu’il contient 👇/)
assert.doesNotMatch(render('em-esg', { holdings, countries }), /Saviez-vous que TSMC/)
assert.doesNotMatch(render('em-esg', { snapshot: 'Autre date' }), /Saviez-vous que TSMC/)
const regional = SHEETS.find(s => s.id === 'msci-em-emea-esg')
assert.equal(regional.index, 'MSCI EM EMEA Ex-Egypt ESG Broad CTB Select')
assert.equal(regional.index, regional.title)
assert(regional.source.some(s => s.url.includes('/753537/')))
assert.doesNotMatch(buildFactsheetTweet(regional), /ESG Transition|753835|Saviez-vous que TSMC/)
assert.doesNotMatch(simulate({ returns: [[2025, 1]] }), /rétrospectives/)
assert.match(example, /170 €.*140 €/)
assert.match(example, /plus de la moitié/)
assert.doesNotMatch(example, /Samsung deux fois/)
for (const patch of [
  { countries: [['Taïwan', 30], ['Inde', 14]] },
  { countries: [['Taïwan', 30], ['Inde', 14], ['Inde', 14], ['Autres', 42]] },
  { holdings: [['TAIWAN SEMICONDUCTOR OTHER', 17], ['Autre', 12]] },
  { holdings: [[taiwan, 14], ['Autre', 12]] },
  { holdings: [[taiwan, 14.004], ['Autre', 12]] },
  { holdings: [[taiwan, 14.01], ['Autre', 12]] },
  { holdings: [[taiwan, 12], ['Autre', 11]] },
  { holdings: [[taiwan, 17], ['Autre', 17.01]] },
  { holdings: [[taiwan, 17], ['Autre', 19]] },
  { holdings: [[taiwan, null], ['Autre', 4]] },
  { countries: [['Taïwan', 40]] }, { countries: [['Inde', 14]] }, { holdings: [] },
]) {
  const fallback = simulate(patch)
  assert.match(fallback, /Quand vous lisez « ex-Egypt »/)
  assert.doesNotMatch(fallback, /Saviez-vous que TSMC|1 000 €|à elle seule|plus de la moitié/)
}
const japan = [['Japon', 6], ['États-Unis', 94]]
const worldLead = render('world', { holdings: [['APPLE', 7], ['B', 1]], countries: japan })
assert.match(worldLead, /Apple pèse plus que toutes les valeurs japonaises réunies/)
assert.doesNotMatch(worldLead, /de Apple/)
for (const rows of [[['APPLE', 6.01], ['B', 1]], [['APPLE', 4], ['B', 8]], [['APPLE', 5], ['B', 1]]])
  assert.doesNotMatch(render('world', { holdings: rows, countries: japan }), /toutes les valeurs japonaises|une seule ligne pèse davantage/)
const communication = 'msci-world-communication-services'
assert.match(render(communication, { holdings: [['ALPHABET A', 9.2], ['ALPHABET C', 5.3]] }), /14,50 %/)
assert.doesNotMatch(render(communication, { holdings: [['ALPHABET C', 5.3]] }), /additionné/)
assert.doesNotMatch(render('sp500-equal-weight', { holdings: [['A', .2], ['B', .2], ['C', .2]] }), /au-dessus/)
assert.doesNotMatch(render('world-ex-usa', { countries: [['Japon', 50], ['France', 30], ['Suisse', 20]] }), /en additionnant|autant que les deux/i)
console.log(`${hooks.size} sujets, ${versions} combinaisons et scénarios de changement vérifiés.`)

const sectors = [['Finance', 48.5], ['Technologie', 49.75]]
assert.match(render('msci-em-emea-esg', { sectors }), /1,5 point pour/)
assert.match(render('msci-china-a', { sectors }), /1,25 point\./)
assert.match(render('nasdaq-pea', { sectors }), /50,25 % du Nasdaq/)
assert.doesNotMatch(render('msci-china-a', { sectors: [['Finance', 49.8], ['Technologie', 49.9]] }), /devance/)
assert.doesNotMatch(render('msci-em-asia-screened', { sectors: [['Autres', 50]] }), /presque autant/)
assert.doesNotMatch(render('nikkei225', { holdings: [['A', 10], ['B', 10], ['C', 9]] }), /cinquième/)
assert.doesNotMatch(render('msci-world-consumer-discretionary', { holdings: [['A', 20], ['B', 10], ['C', 9]] }), /double/)

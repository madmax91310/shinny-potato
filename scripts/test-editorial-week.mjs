import assert from 'node:assert/strict'
import { editorialWeek, parisDay } from '../src/data/editorial-calendar.js'

import { tools as archiveTools } from '../src/pages/tweet-bank/selection.js'
assert(!Object.values(archiveTools).some(([, route]) => ['flux-etf', 'portefeuilles-publics'].includes(route)), 'Aucun lien actif vers une publication retirée')
assert.equal(archiveTools.investor[1], 'portefeuilles-investisseurs')
assert.equal(archiveTools.dca[1], 'le-dca-de')

const civil = iso => parisDay(new Date(iso))
const start = civil('2026-12-14')
const key = e => e.href ?? e.path ?? e.title
const rotation = ['/fiches-pratiques', '/faits-marquants-marches', '/il-y-a-x-ans']
for (let n = -1; n < 6; n++) {
  const b = n % 2 !== 0
  const sunday = rotation[(n + 3) % 3]
  const expected = [
    [['/france-100-menages'], [b ? '/generateur-portefeuilles' : '/tweets-factsheets']],
    [['/fiche-lexique'], [b ? '/le-budget-de' : '/le-dca-de?mode=dca']],
    [['/idees-classements'], b ? ['/fiches-etf'] : ['/comparatif-courtiers']],
    [[b ? '/performance-depuis' : '/classements-performances'], ['/banque-tweets?category=Guide%20ETF']],
    [[b ? '/classements-performances' : '/fiches-etf'], ['Histoire personnelle inspirante']],
    [['Bilan de la semaine'], []],
    [['/portefeuilles-investisseurs'], [sunday]],
  ]
  for (const [i, slots] of expected.entries()) {
    const date = start + n * 7 + i
    const { cycle, days, monday } = editorialWeek(date)
    assert.equal(cycle, b ? 'B' : 'A')
    assert.equal(monday, date - i)
    const day = days[i]
    const optional = [...day.midmorning, ...day.afternoon]
    assert.equal(day.midmorning.length, Number(i < 6 && !(i === 2 && b)))
    assert.equal(day.afternoon.length, Number(i < 5 && !(i === 2 && !b)))
    assert(optional.every(e => e.optional && !e.planned && ['weekly', cycle].includes(e.schedule)))
    assert.equal(new Set(optional.map(key)).size, optional.length)
    if (i === 3) assert.equal(day.afternoon[0].path, b ? '/calculateur-investissement' : '/presentations')
    assert.equal(parisDay(day.date), date)
    assert.equal(day.morningNote, i === 6 ? undefined : 'Récap marché · hors application')
    assert.deepEqual(day.morning.filter(e => e.planned).map(key), i === 6 ? ['/banque-tweets?category=Question%20dimanche'] : [])
    if (i === 5) assert(day.evening.some(e => e.title === 'Citation du bilan' && e.optional && !e.planned))
    assert(![...optional, ...day.midday, ...day.evening].some(e => ['/hey-grok', '/duels-portefeuilles'].includes(e.path)))
    assert.deepEqual([day.midday, day.evening].map(entries => entries.filter(e => e.planned).map(key)), slots)
    for (const entries of [day.midday, day.evening]) {
      assert.equal(new Set(entries.map(key)).size, entries.length)
      assert(!entries.some(e => ['/comparatif-etf', '/portefeuilles-publics', '/comparateur-indices'].includes(e.path)))
    }
    if (i === 6) assert.equal(day.midday.some(e => e.path === rotation[2]), sunday !== rotation[2])
  }
}
for (const midnight of ['2026-12-20T23:00Z', '2027-01-03T23:00Z', '2027-03-28T22:00Z', '2027-10-31T23:00Z']) {
  const monday = civil(midnight)
  const sunday = parisDay(new Date(Date.parse(midnight) - 60000))
  assert.equal(monday - sunday, 1)
  assert.equal(editorialWeek(monday).monday, monday)
  assert.notEqual(editorialWeek(monday).cycle, editorialWeek(sunday).cycle)
}
assert.equal(civil('2027-03-28T22:00Z') - civil('2027-03-21T23:00Z'), 7)
assert.equal(civil('2027-10-31T23:00Z') - civil('2027-10-24T22:00Z'), 7)
console.log('Semainier : 49 jours, rotations, minuit à Paris, ISO 53/1 et changements d’heure vérifiés.')

for (const [declarations, available] of [
  [[], true], [[null], true], [['2026-12-22'], true], [['2026-12-15'], false],
]) {
  const friday = editorialWeek(start, declarations).days[4]
  assert.equal(friday.evening.some(e => e.path === '/le-budget-de'), available)
  assert.equal(Boolean(friday.eveningNote), available)
}

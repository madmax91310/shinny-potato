import assert from 'node:assert/strict'
import { editorialWeek, parisDay, periods, toolPath, EDITORIAL_WEEK } from '../src/data/editorial-calendar.js'
import { HOME_TOOLS, TOOLS, WEEKLY_ORDER, TOOL_GROUPS, LIBRARY } from '../src/tools.js'
import workflows from '../src/data/automation-workflows.json' with { type: 'json' }
import summaries from '../src/data/tool-summaries.json' with { type: 'json' }
import { tools as bankTools } from '../src/pages/tweet-bank/selection.js'
import { FORMATS } from '../src/pages/tweet-midi/constants.js'
import { reference, times } from './editorial-reference.mjs'

const civil = iso => parisDay(new Date(iso))
const start = civil('2026-12-14')
assert.equal(EDITORIAL_WEEK.length, 14)
const frequencies = {
  'Récap marchés': [6, 6],
  'Performance depuis': [1, 1],
  'Où te situes-tu ?': [1, 1],
  'Investisseur connu': [1, 1],
  'Coulisses des indices': [1, 1],
  'Il y a X ans': [1, 1],
  'Fiche lexique': [1, 1],
  'Actus finance': [2, 2],
  'Les 4 quadrants de Max': [1, 1],
  'Portefeuille & DCA': [1, 0],
  'La France en cartes': [1, 1],
  'Classement en thread': [1, 1],
  'Duel bancaire': [1, 1],
  'Présentation ETF': [2, 1],
  'Guides pratiques': [1, 1],
  'Classement de performances': [1, 1],
  'Générateur de portefeuilles': [1, 1],
  'Patrimoine des personnalités': [2, 2],
  'La France d’hier à aujourd’hui': [1, 1],
  'La France en chiffres': [1, 2],
  'Tweet du vendredi soir': [1, 1],
  'Et si tu avais investi ?': [1, 1],
  'Bilan de la semaine': [1, 1],
  'Humour boursier': [1, 1],
  'Question du dimanche': [1, 1],
  'Combien faut-il gagner ?': [1, 1],
  'Comparatif courtiers': [1, 1],
  'Le budget de…': [0, 1],
}
const exclusive = new Set(['Performance depuis', 'Il y a X ans', 'Et si tu avais investi ?', 'Classement de performances'])
const titles = new Set()
const paths = new Set()
assert.deepEqual(periods.map(([key]) => key), ['morning', 'midmorning', 'midday', 'afternoon', 'evening'])
assert.deepEqual(periods.map(([, time]) => time), times)
for (let n = -3; n <= 6; n++) {
  const monday = start + 7 * n
  const cycle = n % 2 ? 'B' : 'A'
  const expected = reference(cycle)
  for (let i = 0; i < 7; i++) {
    const week = editorialWeek(monday + i)
    assert.equal(week.cycle, cycle)
    assert.equal(week.monday, monday)
    assert.deepEqual(week.days.map(day => ({
      day: day.day, slots: periods.map(([key]) => day[key]),
    })), expected)
    assert.equal(parisDay(week.days[i].date), monday + i)
  }
  const { days } = editorialWeek(monday)
  for (const day of days) {
    assert(periods.filter(([key]) => exclusive.has(day[key].title)).length <= 1, cycle + ' ' + day.day)
  }
  const slots = days.flatMap(day => periods.map(([key]) => day[key]))
  const tools = slots.filter(slot => slot?.path)
  assert.equal(slots.length, 35)
  assert.equal(tools.length, 21)
  assert.equal(slots.filter(slot => slot && !slot.path).length, 14)
  assert.equal(slots.filter(slot => slot === null).length, 0)
  for (const slot of slots) titles.add(slot.title)
  for (const [title, counts] of Object.entries(frequencies)) {
    assert.equal(slots.filter(slot => slot.title === title).length, counts[cycle === 'A' ? 0 : 1], title)
  }
  assert.equal(days[1].evening.path, cycle === 'A' ? '/le-dca-de' : '/le-budget-de')
  assert.equal(days[2].midmorning.path, '/france-en-cartes')
  assert.equal(days[3].midmorning.path, '/banque-tweets?category=Guide%20ETF')
  assert.equal(days[6].evening.path, '/comparatif-courtiers')
  if (cycle === 'A') {
    assert.equal(days[5].midmorning.title, 'Et si tu avais investi ?')
    assert.equal(days[6].midday.title, 'Duel bancaire')
  }
  for (const slot of tools) {
    const path = toolPath(slot.path)
    assert(HOME_TOOLS.some(tool => tool.to === path), path)
    paths.add(path)
  }
}
assert.equal(titles.size, 28)
assert.equal(paths.size, 18)
assert(!paths.has('/dilemme'))
for (const path of ['/idees-classements', '/presentations', '/fiches-pratiques', '/flux-etf', '/radar-editorial']) {
  assert(!paths.has(path))
  assert(HOME_TOOLS.some(tool => tool.to === path), path)
}
const registries = JSON.stringify([TOOLS, HOME_TOOLS, WEEKLY_ORDER, TOOL_GROUPS, LIBRARY,
  workflows, summaries, bankTools, FORMATS])
for (const slug of ['comparatif-etf', 'comparateur-indices', 'duels-portefeuilles',
  'faits-marquants-marches', 'portefeuilles-publics', 'hey-grok']) {
  assert(!paths.has('/' + slug), slug)
  assert(!registries.includes(slug), slug)
}
for (const instant of ['2026-12-13T23:00Z', '2026-12-20T23:00Z', '2026-12-27T23:00Z',
  '2027-01-03T23:00Z', '2027-03-28T22:00Z', '2027-10-31T23:00Z']) {
  const sunday = parisDay(new Date(Date.parse(instant) - 1))
  const monday = civil(instant)
  assert.equal(monday - sunday, 1)
  assert.equal(editorialWeek(monday).monday, monday)
  assert.notEqual(editorialWeek(monday).cycle, editorialWeek(sunday).cycle)
}
assert.equal(civil('2027-03-28T22:00Z') - civil('2027-03-21T23:00Z'), 7)
assert.equal(civil('2027-10-31T23:00Z') - civil('2027-10-24T22:00Z'), 7)
console.log('Grille A/B, 70 cases, 18 outils, 10 semaines, minuit à Paris, nouvel an et changements d’heure vérifiés.')

import assert from 'node:assert/strict'
import { editorialWeek, parisDay, periods } from '../src/data/editorial-calendar.js'
import { HOME_TOOLS, TOOLS, WEEKLY_ORDER, TOOL_GROUPS, LIBRARY } from '../src/tools.js'
import workflows from '../src/data/automation-workflows.json' with { type: 'json' }
import summaries from '../src/data/tool-summaries.json' with { type: 'json' }
import { tools as bankTools } from '../src/pages/tweet-bank/selection.js'
import { FORMATS } from '../src/pages/tweet-midi/constants.js'
import { reference, times } from './editorial-reference.mjs'

const civil = iso => parisDay(new Date(iso))
const start = civil('2026-12-14')
const paths = new Set()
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
  const slots = editorialWeek(monday).days.flatMap(day => periods.map(([key]) => day[key]))
  const tools = slots.filter(slot => slot?.path)
  assert.equal(slots.length, 35)
  assert.equal(tools.length, 20)
  assert.equal(slots.filter(slot => slot && !slot.path).length, 9)
  assert.equal(slots.filter(slot => slot === null).length, 6)
  for (const { path } of tools) {
    assert(HOME_TOOLS.some(tool => tool.to === path), path)
    paths.add(path)
  }
  for (const path of ['/le-budget-de', '/le-dca-de']) {
    assert.equal(tools.filter(slot => slot.path === path).length, 1)
  }
}
assert.equal(paths.size, 16)
for (const path of ['/pouvoir-achat', '/banque-tweets',
  '/radar-editorial', '/comparatif-courtiers']) {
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
console.log('Grille A/B, 70 cases, 16 outils, 10 semaines, minuit à Paris, nouvel an et changements d’heure vérifiés.')

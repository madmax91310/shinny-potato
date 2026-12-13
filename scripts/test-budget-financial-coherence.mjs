import assert from 'node:assert/strict'
import { BUDGET_PROFILES } from '../src/pages/budget-profiles/data.js'
import { analyzeBudget, budgetPublicPresentation, buildBudgetLedger, euro, matchesBudgetFilters, refreshBudgetDraft } from '../src/pages/budget-profiles/lib.js'
import { duplicateBudget } from '../src/pages/budget-profiles/manual.js'
import { planSocialBudget } from '../src/pages/budget-profiles/socialImage.js'

const cents = value => Math.round(value * 100)
const sum = rows => rows.reduce((total, row) => total + (row.inKind ? 0 : cents(row.amount)), 0)
const spaces = text => text.replace(/[\u00a0\u202f]/g, ' ')
const amounts = text => [...spaces(text).matchAll(/\d+(?: \d{3})*(?:,\d+)? (?:€|CHF)/g)].map(match => match[0])
const find = id => {
  const profile = BUDGET_PROFILES.find(p => p.id === id)
  assert(profile, id)
  return profile
}

// A question may refer to a stock, a future goal or a difference, not just
// a monthly line. Require a traceable reference and check specific roles below.
function checkReferences(profile, text) {
  const [body, ...questions] = text.split('💬 ')
  const references = new Set(amounts(body))
  for (const entry of profile.editorialCreation?.finance ?? []) {
    if (entry.type === 'project' && Number.isFinite(entry.targetAmount))
      references.add(spaces(euro(entry.targetAmount, profile.currency)))
  }
  if (profile.id === 'editorial-qualified-38815-2026-11-15') {
    assert.match(spaces(body), /50 000 € d’apport, voire 75 000 €/)
    references.add(spaces(euro(75000 - 50000, profile.currency)))
  }
  for (const question of questions) {
    // In “réduire le PEA de 300 à 150 €” only the starting value is
    // asserted as current. A proposed alternative need not be in the ledger.
    const from = spaces(question).match(/réduiriez le PEA de ([\d ]+(?:,\d+)?) à \d/i)
    if (from) {
      const current = profile.savings.filter(row => /\bPEA\b/i.test(row.label))
      assert.equal(cents(Number(from[1].replaceAll(' ', '').replace(',', '.'))), sum(current), profile.id)
    }
    const transfers = spaces(question).match(/(?:suspendriez|maintiendriez)-vous les ([\d ]+(?:,\d+)? (?:€|CHF)) de versements/i)
    if (transfers) assert.equal(transfers[1], spaces(euro(sum(profile.savings) / 100, profile.currency)), profile.id)
    for (const amount of amounts(question)) assert(references.has(amount), profile.id + ' — documenter la référence à ' + amount)
  }
}

for (const p of BUDGET_PROFILES) {
  const text = buildBudgetLedger(p)
  checkReferences(p, text)
  const view = budgetPublicPresentation(p)
  const png = planSocialBudget(p)
  const income = sum(p.income), expenses = sum(p.expenses), savings = sum(p.savings)
  const available = income - expenses, balance = available - savings
  const money = n => euro(n / 100, p.currency)
  for (const [key, value] of Object.entries({ income, expenses, savings, available, balance }))
    assert.equal(cents(png.totals[key]), value, p.id + ' ' + key)
  assert(text.split('\n').some(line => line.startsWith('💰 ') && line.includes(money(income))), p.id)
  assert(text.includes('Total des dépenses : ' + money(expenses)), p.id)
  const rate = Math.round(Math.abs(available) * 100 / income)
  const capacity = text.split('\n').find(line => line.startsWith('👉 '))
  assert(capacity.includes(': ' + money(Math.abs(available))) && capacity.endsWith('(' + rate + ' %)'), p.id)
  assert.equal(capacity.includes('Déficit'), available < 0, p.id)
  if (view.averageBeforeInvestments) {
    assert.match(text, /montants non isolés/)
  } else {
    const rest = text.split('\n').find(line => line.startsWith('💳 '))
    assert.equal(rest.includes('Déficit'), balance < 0, p.id)
    if (rest.includes('≈')) assert(Math.abs(balance) < 500 && rest.includes(money(0)), p.id)
    else assert(rest.includes(money(balance)) || rest.includes(money(Math.abs(balance))), p.id)
  }
  if (view.projected) assert.match(text, /budget prévu/i, p.id)
  if (p.housing === 'owner') assert.doesNotMatch(view.household, /locataire/i, p.id)
  if (p.housing === 'tenant') assert.doesNotMatch(view.household, /propriétaire/i, p.id)
  if (p.children === 'yes') assert.doesNotMatch(view.household, /sans enfant/i, p.id)
  if (p.family === 'couple') assert.doesNotMatch(view.household, /célibataire/i, p.id)
  assert(text.includes(view.story), p.id)
  assert.deepEqual(text.split('\n').filter(line => line.startsWith('💬 ')).map(line => line.slice(3)), view.question.split('\n'), p.id)
  const edited = { profile: p, text: text + '\nAnnotation personnelle', edited: true }
  assert.equal(refreshBudgetDraft(edited).text, edited.text, p.id)
}

const mathieu = find('finary-ingenieur-aero-2025-11-30')
const hugo = find('finary-alternant-19-2025-09-27')
const adrien = find('finary-cyber-24-2026-08-27')
const axel = find('finary-installation-projet-2026-02-21')
function checkTotals(p, expected) {
  const { income, expenses, available, savings, balance } = analyzeBudget(p)
  assert.deepEqual([income, expenses, available, savings, balance].map(cents), expected.map(cents), p.id)
}
// Reproduce both original failures, including a coincidental 150 € line.
assert.throws(() => checkReferences(mathieu, 'Crédit auto : 150 €\n💬 Vous réduiriez le PEA de 300 à 150 € ?'), assert.AssertionError)
assert.throws(() => checkReferences(hugo, 'Objectif : 120 €\n💬 Suspendriez-vous les 120 € de versements ?'), assert.AssertionError)
checkTotals(mathieu, [3050, 2682, 368, 408, -40])
assert.equal(mathieu.savings[0].transferStatus, 'planned')
const kitchen = spaces(buildBudgetLedger(mathieu))
assert.match(kitchen, /60 € de charges sans préciser si elles incluent l’énergie/)
assert.match(kitchen, /Déficit si le plan est suivi : -40 €/)
assert.match(kitchen, /2 500 € de travaux de cuisine dans dix-huit mois/)
assert(kitchen.includes(spaces(euro(Math.round(250000 / 18) / 100, 'EUR')) + ' par mois'))
assert.match(kitchen, /💬 Sur les 408 € prévus pour le PEA/)
assert.match(kitchen, /💬 .*4 500 € de réserve/)
assert.doesNotMatch(mathieu.question + mathieu.hook, /\b300 €/)

checkTotals(hugo, [1221, 1075.99, 145.01, 150, -4.99])
assert.deepEqual(hugo.savings.map(row => row.amount), [100, 50])
const ordinary = hugo.income.filter(row => !/bonus/i.test(row.label))
assert.deepEqual(ordinary.map(row => row.amount), [770, 301])
checkTotals({ ...hugo, income: ordinary }, [1071, 1075.99, -4.99, 150, -154.99])
const september = spaces(buildBudgetLedger(hugo))
assert.match(september, /septembre 2025.*bonus inclus.*1 221 €/)
assert.match(september, /Bonus, fréquence non précisée : 150 €/)
assert.match(september, /Sans le bonus.*4,99 € avant versements.*154,99 €/)
assert.match(september, /💬 .*150 € de versements/)
assert.doesNotMatch(hugo.question + hugo.hook, /\b120 €/)

checkTotals(adrien, [2800, 1220, 1580, 1450, 130])
const provision = adrien.savings.find(row => /prêt étudiant/.test(row.label))
assert.equal(provision.amount, 450)
assert.equal(provision.transferStatus, 'planned')
checkTotals({ ...adrien, savings: adrien.savings.filter(row => row !== provision) }, [2800, 1220, 1580, 1000, 580])
const border = spaces(buildBudgetLedger(adrien))
assert.match(border, /15 000 € est encore en différé.*mensualité contractuelle reste inconnue.*580 €/)
assert.match(border, /40 € par mois sont une estimation.*fréquence.*inconnus.*130 €/)
assert.match(border, /Provision pour le prêt étudiant : 450 € prévus/)
assert.doesNotMatch(border, /mensualité de 450 €/i)

checkTotals(axel, [2500, 1500, 1000, 1000, 0])
assert(matchesBudgetFilters(axel, { housing: 'owner' }))
assert(!matchesBudgetFilters(axel, { housing: 'tenant' }))
const former = { ...axel, household: 'Célibataire · locataire', expenses: axel.expenses.map(row =>
  row.label === 'Enveloppe de logement' ? { ...row, label: 'Loyer' } : row) }
const loaded = refreshBudgetDraft({ profile: former, text: 'Mon brouillon privé', edited: true })
assert.equal(loaded.text, 'Mon brouillon privé')
const copy = duplicateBudget(loaded, 'participation-test-axel')
assert.doesNotMatch(copy.text, /locataire|loyer/i)
assert(matchesBudgetFilters(copy.profile, { housing: 'owner' }))
const move = spaces(buildBudgetLedger(axel))
assert.doesNotMatch([axel.household, ...axel.expenses.map(row => row.label), move, JSON.stringify(planSocialBudget(axel).expenses)].join(' '), /locataire|loyer/i)
assert.match(move, /600 € sont affectés au logement par estimation.*mensualité.*pas précisée/)
assert.match(move, /200 € du LDDS.*dépenses annuelles.*pas forcément une épargne durable/)
assert.match(move, /600 €.*douze mensualités de 50 €/)
assert.equal(axel.expenses.find(row => /crédit équipement/i.test(row.label)).amount * 12, 600)
assert.deepEqual(axel.savings.map(row => row.amount), [500, 300, 200])

for (const [id, key] of [
  ['finary-alternant-22-2025-05-15', 'savings'],
  ['reddit-alternant-20-2025-09-03', 'savings'],
  ['reddit-couple-35-2025-10-15', 'balance'],
]) {
  const p = find(id)
  assert(amounts(p.hook).includes(spaces(euro(analyzeBudget(p)[key], p.currency))), id)
}
console.log('Budget — cohérence des publications, questions et scénarios vérifiée sur', BUDGET_PROFILES.length, 'profils')

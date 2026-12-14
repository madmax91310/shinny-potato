import assert from 'node:assert/strict'
import { BUDGET_PROFILES } from '../src/pages/budget-profiles/data.js'
import publications from '../src/pages/budget-profiles/publications-x.json' with { type: 'json' }
import { isDetailedCase } from '../src/pages/budget-profiles/publicationFormat.js'
import { budgetExpenseColumns, budgetPossessive, budgetPublicIncomeRows, buildBudgetText, buildBudgetLedger, budgetDisplayName, refreshBudgetDraft } from '../src/pages/budget-profiles/lib.js'
import { planSocialBudget } from '../src/pages/budget-profiles/socialImage.js'
import { reviewBudget } from '../src/pages/budget-profiles/review.js'
import { budgetFinancialReference } from '../src/pages/budget-profiles/completion.js'

const cents = n => Math.round(n * 100)
const spaces = s => s.replace(/[\u202f\u00a0]/g, ' ')
const values = text => [...spaces(text).matchAll(/(\d+(?: \d{3})*(?:,\d+)?) (€|CHF|%)/g)]
  .map(([, value, unit]) => [cents(Number(value.replaceAll(' ', '').replace(',', '.'))), unit])

// Additional amounts calculated for a specific story. The detailed ledger
// already covers documented flows, historical amounts and existing scenarios.
const calculations = {
  'websourd-retraite-normandie-2026-10-02': [350 - 120],
  'editorial-morgane-saisonnier-2026-11-15': [(1710 + 500 - 720) * 8],
  'finary-cyber-24-2026-08-27': [500 + 500], // Adrien
  'finary-ingenieur-aero-2025-11-30': [368 - 2500 / 18], // Mathieu · PEA après travaux, hors intérêts
  'reddit-salarie-26-2026-01-04': [700 + 300, 24 * (700 + 300)], // Thomas
  'finary-batiment-21-2025-09-30': [23500 + 24 * 500], // Antoine
  'reference-famille-lyon-2026': [450 - 200], // Mélina et Loïc
  'editorial-complementary-freelance-2026-11-16': [1301 - 1300], // Séverine
  'finary-alternant-19-2025-09-27': [600 + 45], // Hugo
  'reddit-couple-35-2025-10-15': [350 + 110 + 200], // Clara et Louis
  'reddit-tech-26-2026-02-06': [5000 + 3000, 2400 + 10 * 600], // Maxime
  'reddit-alternant-20-2025-09-03': [1800 + 24 * 200], // Léo
  'finary-etudiant-20-2025-03-19': [10000], // Simon · borne basse de la fourchette
  'prepared-gritz-2026-10-30': [43600 + 43000 + 38000 + 20000], // Guillaume
  'prepared-alessgiu-2026-10-30': [Math.ceil((2500 - 1800) / 18)], // Alexandre
  'prepared-justbob-2026-10-30': [6333 * 12], // Marc
  'prepared-lot2-02-2026-10-30': [3500 - 2380 - 800, 270 + 100], // Aïcha
  'prepared-lot2-05-2026-10-30': [3000 - 2500, Math.ceil((2000 - 600) / 24)], // Soraya
  'prepared-lot2-06-2026-10-30': [14000 - 12000], // Maud
  'prepared-lot2-08-2026-10-30': [20000 - 2000], // Émilie
  'prepared-lot2-09-2026-10-30': [150 * 6 * 12, 170 - 150], // Anaïs
  'prepared-lot2-10-2026-10-30': [2500 - 80 * 24], // Pauline
  'prepared-lot2-14-2026-10-30': [1100 - 790], // Chloé et Nathan
  'prepared-lot2-16-2026-10-30': [6000 - 4000, (720 - 550) * 12], // Victor
  'prepared-lot2-20-2026-10-30': [2500 - 400], // Vincent et Sarah
  'budget-conseil-personne_seule-2025-2026': [130 * 9, 1200 - 130 * 9], // Lina
  'budget-conseil-couple-2025-2026': [240 - 120 - 30], // Maëlle et Éric
  'budget-conseil-couple_1enfant-2025-2026': [1800 - 600], // Mélissa et Johan
  'budget-conseil-couple_2enfants-2025-2026': [2200 + 2300, 1400 + 1140], // Salomé et Fabien
  'budget-conseil-couple_3enfants-2025-2026': [300 - 180, Math.ceil(2400 / 18)], // Amandine et Nicolas
  'finary-alternante-projet-2026-10-06': [650 * 12], // Apolline
  'finary-ingenieur-colocation-projet-2026-08-18': [Math.ceil(4000 / 24)], // Émilien
  'reference-couple-lille-budget-2026-01': [220 - 187], // Hugo et Océane
  'editorial-lison-dorian-van-2026-11-15': [(1790 + 300) * 6], // Lison et Dorian
  'editorial-qualified-22913-2026-11-15': [600 * 12, 8000], // Rémi · borne basse de la fourchette
  'editorial-qualified-40616-2026-11-15': [180 * 60, 20000 - 9000], // Alban
  'editorial-qualified-38815-2026-11-15': [2900 - 2500], // Aude et Rémy
  'editorial-qualified-36821-2026-11-15': [1500 * 24], // Léna et Gaëtan
  'editorial-qualified-36724-2026-11-15': [60000 - 47000], // Françoise
  'editorial-qualified-28041-2026-11-15': [(60000 - 51000) / 12], // Florent
  'editorial-qualified-26933-2026-11-15': [450000 - 350000], // Esteban
  'editorial-complementary-solo-2026-11-16': [890 - 300, 970 + 130 + 36, 970 + 150 + 36], // Djamila
  'editorial-complementary-belgium-2026-11-16': [250 * 12], // Ingrid et Joël
  'editorial-complementary-36718-2026-11-16': [1800], // Tristan · borne basse de la fourchette
  'editorial-roadmap-lux-one-income-2026-11-16': [3120 * 3, 1600 + 220], // Laurent et Eva
}

const variable = {
  'prepared-xiaolongbao641-2026-10-30': '8 200 à 8 500 €\n(calcul sur 8 350 €)',
  'prepared-lot2-05-2026-10-30': '2 500 à 3 000 €\n(calcul sur 2 750 €)',
  'prepared-lot2-18-2026-10-30': '7 500 à 7 916,67 € par mois\n(calcul sur 7 708,33 €)',
  'editorial-lison-dorian-van-2026-11-15': '0 à 4 700 €\n(moyenne 2 350 €)',
  'editorial-cedric-intermittent-2026-11-15': '2 000 à 4 000 €\n(moyenne 2 800 €)',
  'editorial-complementary-36718-2026-11-16': '1 800 à 2 000 €\n(calcul sur 1 900 €)',
  'prepared-lot2-02-2026-10-30': '3 200 à 3 500 €\n(moyenne 3 350 €)',
  'editorial-morgane-saisonnier-2026-11-15': '720 à 5 760 €\n(moyenne 2 400 €)',
  'editorial-complementary-solo-2026-11-16': '1 136 à 1 156 €\n(Calcul sur 1 146 €, sans pension alimentaire)',
}
const ages = {
  'Julie et Alex': '36 et 38', 'Clara et Louis': '35', 'Nicolas et Marion': '33',
  'Maxime et Clara': '28 et 29', 'Olivier et Alice': '39 et 37', 'Maëlle et Éric': '45 et 47',
  'Mélissa et Johan': '29 et 32', 'Salomé et Fabien': '36 et 38', 'Amandine et Nicolas': '40 et 42',
  'Hugo et Océane': '32 et 30', 'Mélina et Loïc': '34 et 36',
}
const labels = new Map([
  ['Charges du relevé', 'Charges du logement'], ['Loyer du relevé', 'Loyer'],
  ['Location envisagée (moyenne 450–650 €)', 'Loyer envisagé'],
  ['Courses envisagées (moyenne 200–300 €)', 'Courses envisagées'],
  ['Revenus moyens du couple', 'Revenus du couple'], ['Salaire net moyen', 'Salaire net'],
  ['Salaire moyen', 'Salaire'], ['Revenus nets moyens annualisés du foyer', 'Revenus du foyer ramenés au mois'],
])
function checkDetailed(p, blocks, totals) {
  const [title, intro, income, fixed, flexible, capacity] = blocks
  const unit = p.currency === 'CHF' ? 'CHF' : '€'
  const money = n => spaces(n.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })).replace('-', '−') + ' ' + unit
  const summary = n => money(n) + ' (' + String(Math.round(100 * n / totals.income)).replace('-', '−') + ' %)'
  const name = budgetDisplayName(p).replace('Thomas à Paris', 'Thomas')
  const couple = name.includes(' et ')
  const age = couple ? ages[name] : p.age
  const flag = { France: '🇫🇷', Belgique: '🇧🇪', Suisse: '🇨🇭', Luxembourg: '🇱🇺' }[p.country] || (p.location === 'Angers' ? '🇫🇷' : '')
  assert.equal(title, 'Budget ' + budgetPossessive(name) + (age ? ', ' + age + ' ans' : '') + (flag ? ' ' + flag : ''))
  assert.match(intro, /^\p{Extended_Pictographic}.+\n📍 .+$/u)
  assert.doesNotMatch(blocks.join(''), /Cas adapté|enveloppe mixte|un abonné|une abonnée|m’a confié/i)
  assert.doesNotMatch(blocks.slice(0, -2).join(''), /[?❓]/)
  function rows(block, heading, items) {
    assert(block.startsWith(heading + '\n'), p.id)
    const lines = block.slice(heading.length + 1).split('\n')
    assert.equal(lines.length, items.length)
    items.forEach(({ label, amount }, i) => {
      assert.match(lines[i], /^• \p{Extended_Pictographic}\S* /u)
      assert.equal(lines[i].replace(/^• \S+ /u, '').replace(/ \([^()]+\)$/, ''), (labels.get(label) ?? label) + ' : ' + money(amount))
    })
  }
  const sources = budgetPublicIncomeRows(p)
  assert.equal(sources.filter(r => !r.inKind).reduce((s, r) => s + cents(r.amount), 0), cents(totals.income))
  rows(income, 'Total revenus nets : ' + (variable[p.id] ?? money(totals.income)), sources)
  if (sources.some(r => r.inKind)) assert.match(income, /Titres-restaurant : 200 € \(hors total encaissé\)/)
  const columns = budgetExpenseColumns(p)
  const amounts = columns.map(c => c.rows.reduce((s, r) => s + cents(r.amount), 0) / 100)
  assert.equal(cents(amounts[0]) + cents(amounts[1]), cents(totals.expenses))
  rows(fixed, 'Dépenses contraintes : ' + summary(amounts[0]), columns[0].rows)
  rows(flexible, 'Dépenses non contraintes : ' + summary(amounts[1]), columns[1].rows)
  assert.equal(capacity, '👉 Capacité d’épargne : ' + summary((cents(totals.income) - cents(totals.expenses)) / 100))
  assert(blocks.length >= 9 && blocks.slice(6).every(b => b && !b.includes('\n') && !b.includes('•')))
  assert.match(blocks.at(-2), /^[^?❓]+ ❓👀$/u)
  assert.equal(blocks.at(-1), 'Que pensez-vous de ' + (couple ? 'leur' : 'son') + ' budget ? 🤔💬')
  assert.deepEqual(reviewBudget(p).questions, blocks.slice(-2))
  const narrative = values(blocks.slice(6).join(' ')).map(([n]) => n)
  for (const row of p.savings) assert(narrative.includes(cents(row.amount)), p.id + ' ' + row.label)
  if (totals.balance) assert(narrative.includes(Math.abs(cents(totals.balance))), p.id)
}
assert.equal(BUDGET_PROFILES.filter(isDetailedCase).length, 101)

const questions = new Set(), openings = new Set()
const normalize = text => text.toLowerCase().replace(/\d+(?:[ ,]\d+)*/g, '#').replace(/[^\p{L}#]+/gu, ' ').trim()
assert.deepEqual(Object.keys(publications).sort(), BUDGET_PROFILES.map(p => p.id).sort())
for (const p of BUDGET_PROFILES) {
  const { id } = p
  const text = buildBudgetText(structuredClone(p))
  const ledger = buildBudgetLedger(p)
  assert.equal(text, publications[id], id)
  assert.notEqual(text, ledger)
  assert(!text.includes('\n\n\n'))
  const lines = text.split('\n\n')
  const hook = lines[0], question = lines.at(-2)
  const { totals } = planSocialBudget(p)
  checkDetailed(p, lines, totals)
  for (const [set, part] of [[questions, question], [openings, hook]]) {
    assert(!set.has(normalize(part)), id)
    set.add(normalize(part))
  }

  const unit = p.currency === 'CHF' ? 'CHF' : '€'
  const money = new Set(), allowed = new Set(values(ledger).map(pair => pair.join('/')))
  for (const n of calculations[id] ?? []) allowed.add(cents(n) + '/' + unit)
  // Quentin's savings rate includes his Livret A, it is not the rate of
  // investment in equities. Other ratios already appear in the documentation.
  if (budgetDisplayName(p) === 'Quentin') allowed.add(cents(Math.round(100 * totals.savings / totals.income)) + '/%')
  if (budgetDisplayName(p) === 'Françoise') allowed.add(cents(Math.ceil((47000 / 60000) * 10) * 10) + '/%')
  for (const value of [totals.savings, totals.balance, ...budgetExpenseColumns(p).map(c => c.amount)])
    allowed.add(Math.abs(cents(value)) + '/' + unit)
  for (const n of [...budgetExpenseColumns(p).map(c => c.amount), totals.available])
    allowed.add(cents(Math.abs(Math.round(100 * n / totals.income))) + '/%')
  // The range and its calculation base are checked verbatim above.
  for (const [n, symbol] of values(variable[id] || '')) allowed.add(n + '/' + symbol)
  for (const [amount, symbol] of values(text)) {
    assert(allowed.has(amount + '/' + symbol), id + ' — référence à vérifier ' + amount / 100 + ' ' + symbol)
    if (symbol === '%') continue
    assert.equal(symbol, unit, id)
    money.add(amount)
  }
  assert(money.has(cents(totals.income)), id)
  if (totals.available) assert(money.has(Math.abs(cents(totals.available))), id)
  else assert.match(text, /absorbe toute sa pension/)
  if (totals.balance < 0) {
    assert(money.has(Math.abs(cents(totals.balance))), id)
    assert.match(text, /manqu|déficit|rouge|dépasse|−|retard|plus que ses revenus/i, id)
  }

  const prior = { profile: p, text: ledger, edited: false, textFinance: budgetFinancialReference(p) }
  assert.equal(refreshBudgetDraft(prior).text, text, id)
  const custom = { ...prior, text: 'Version personnelle\n' + text, edited: true }
  assert.equal(refreshBudgetDraft(custom).text, custom.text)
  const participant = { ...p, kind: 'participant', question: 'Ma question ?', context: 'Mon récit.' }
  assert.equal(buildBudgetText(participant), buildBudgetLedger(participant))
  const changed = structuredClone(p)
  changed.expenses[0].amount += 1
  assert.notEqual(buildBudgetText(changed), text, id)
}

const story = name => publications[BUDGET_PROFILES.find(p => budgetDisplayName(p) === name).id]
assert.match(story('Mathieu'), /368 €.*408 €.*PEA/s)
assert.match(story('Mathieu'), /dix-huit mois.*40 €.*138,89 €/s)
assert.match(story('Hugo'), /145,01 €.*100 €.*50 €.*−4,99 €.*154,99 €/s)
assert.doesNotMatch(story('Hugo'), /120 €/)
assert.match(story('Adrien'), /différé.*40 €.*estimation.*580 €.*450 €.*130 €.*inconnue/s)
assert.doesNotMatch(story('Axel'), /locataire|loyer/i)
assert.match(story('Axel'), /600 €.*estimation.*50 €.*douze mois.*200 €.*LDDS/s)
assert.match(story('Quentin'), /69 %.*750 €.*250 €.*cryptomonnaies/s)
assert.match(story('Mélodie et Yann'), /230 000 €.*50 €.*190 000 €.*3 550 €/s)
console.log('Budget X —', openings.size, 'ouvertures, textes, montants, questions, brouillons et copies vérifiés')

// Comparisons phrased in words (months, proportions) also need a check.
// Stock amounts and targets come from the case, flows from the image plan.
function checkComparison(id, claim, check) {
  const profile = BUDGET_PROFILES.find(p => p.id === id)
  const expense = label => profile.expenses.find(row => row.label === label).amount
  const saving = label => profile.savings.find(row => row.label === label).amount
  assert.match(publications[id], claim)
  assert(check(planSocialBudget(profile).totals, expense, saving), id)
}
checkComparison('reddit-salarie-26-2026-01-04', /1 000 € de côté chaque mois/, t => t.savings === 1000)
checkComparison('finary-batiment-21-2025-09-30', /35 500 €/, (_, __, saving) => 23500 + 24 * saving('Livret A') === 35500)
checkComparison('finary-celibataire-31-2026-02-03', /dix mois de ce budget/, (_, expense) =>
  2000 / expense('Provision vacances et cadeaux') === 10)
checkComparison('prepared-lot2-01-2026-10-30', /plus de trois mois sans revenus/, t =>
  6000 / t.expenses > 3 && 6000 / t.expenses < 3.5)
checkComparison('prepared-lot2-09-2026-10-30', /20 € de marge/, t => t.balance === 20)
checkComparison('reddit-famille-bourges-2026-07-12', /presque quatre fois/, (_, expense) => {
  const ratio = expense('Regroupement de crédits') / expense('Loyer')
  return ratio > 3.5 && ratio < 4
})
checkComparison('budget-conseil-monoparent_1enfant-2025-2026', /dix mois du budget/, (_, expense) =>
  400 / expense('Provision soins dentaires et optiques') === 10)
checkComparison('reference-famille-lyon-2026', /250 € serviront/, (_, __, saving) =>
  saving('Enveloppe vacances prévue') + saving('Enveloppe rentrée scolaire prévue') === 250)
checkComparison('editorial-solene-marin-2026-11-15', /10 000 €.*plus des deux tiers des 14 000 €/s, () => 10000 / 14000 > 2 / 3)
checkComparison('editorial-complementary-freelance-2026-11-16', /tout juste 1 €/, t => t.balance === 1)

checkComparison('reddit-salarie-26-2026-01-04', /réunir 24 000 € de plus/, t => t.savings * 24 === 24000)
checkComparison('finary-ingenieur-aero-2025-11-30', /229,11 € par mois/, t =>
  cents(t.available) - cents(2500 / 18) === 22911 && t.balance === -40)
checkComparison('finary-cyber-24-2026-08-27', /1 000 € à parts égales/, t => t.savings - 450 === 1000)
checkComparison('budget-conseil-personne_seule-2025-2026', /30 CHF/, t => 1200 + 9 * t.balance === 30)
checkComparison('editorial-qualified-36724-2026-11-15', /Près de 80 %.*47 000 €.*13 000 €/s, () =>
  Math.round(100 * 47000 / 60000) === 78)

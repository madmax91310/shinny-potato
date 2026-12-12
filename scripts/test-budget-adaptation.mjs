import assert from 'node:assert/strict'
import { BUDGET_PROFILES } from '../src/pages/budget-profiles/data.js'
import { adaptBudget, reviewChanges, reviewedStory } from '../src/pages/budget-profiles/manual.js'
import { analyzeBudget, buildBudgetText, buildBudgetLedger, refreshBudgetDraft } from '../src/pages/budget-profiles/lib.js'
import { staleBudgetText } from '../src/pages/budget-profiles/completion.js'
import { parseBudgetBackup } from '../src/pages/budget-profiles/backup.js'

function adapt(profile) {
  const text = buildBudgetText(profile)
  const draft = adaptBudget({ profile, text, edited: false }, 'participation-test')
  assert.equal(draft.text, text)
  assert.equal(staleBudgetText(draft), false)
  assert.deepEqual(analyzeBudget(draft.profile), analyzeBudget(profile))
  assert.equal(refreshBudgetDraft(parseBudgetBackup(JSON.stringify(draft)).drafts[0]).text, text)
  return draft
}

for (const profile of BUDGET_PROFILES) {
  const draft = adapt(profile)
  const row = draft.profile.expenses[0]
  const original = row.amount
  row.amount += 20
  assert(staleBudgetText(draft))
  assert.equal(refreshBudgetDraft(draft).text, buildBudgetText(profile))
  row.amount = original
  assert(!staleBudgetText(draft))
  draft.profile.expenses.reverse()
  assert.equal(refreshBudgetDraft(draft).text, draft.text)
}

const example = name => adapt(BUDGET_PROFILES.find(p => p.name === name))
const mathieu = example('Mathieu')
const notes = draft => reviewChanges(draft, analyzeBudget(draft.profile)).join(' ')
mathieu.profile.income[0].amount = 3200
assert.equal(mathieu.story.balance, -40)
assert.equal(analyzeBudget(mathieu.profile).balance, 110)
assert.match(notes(mathieu), /solde change de signe/)
assert.match(buildBudgetLedger(mathieu.profile), /110\s€/)
assert(staleBudgetText(mathieu))
assert(!staleBudgetText(reviewedStory(mathieu)))

const quentin = example('Quentin')
quentin.profile.income[0].amount = 1500
assert.match(notes(quentin), /50 %/)
assert(staleBudgetText(quentin))
quentin.text = 'Ma version à conserver.'
quentin.reviewPending = true
quentin.profile.income[0].amount = 1090
assert(staleBudgetText(quentin))
const copy = adaptBudget(quentin, 'participation-other')
const restored = refreshBudgetDraft(parseBudgetBackup(JSON.stringify(copy)).drafts[0])
assert(staleBudgetText(restored))
assert.equal(restored.text, quentin.text)
assert(!staleBudgetText(reviewedStory(restored)))

for (const [key, value] of Object.entries({ name: 'Jean', age: 48, job: 'Journaliste', household: 'Deux enfants',
  location: 'Nantes', period: 'Mai 2026', currency: 'CHF', incomeBasis: 'Brut', context: 'Réserve de 2 000 €', question: 'Un achat ?' })) {
  const draft = example('Mathieu')
  draft.profile[key] = value
  assert(staleBudgetText(draft), key)
  assert(notes(draft))
}
console.log('Budget · 101 adaptations, écarts, inversion du solde, taux et sauvegarde des récits vérifiés')

// Simulate two devices without reading or updating any real browser storage.
const { loadWorkspace, saveDraft, exportBudgetBackup, restoreBudgetBackup, findSavedDraft } =
  await import('../src/pages/budget-profiles/storage.js')
const previousStorage = globalThis.localStorage
const memory = new Map()
try {
  globalThis.localStorage = {
    get length() { return memory.size },
    key: i => [...memory.keys()][i],
    setItem: (key, value) => memory.set(key, value),
    getItem: key => memory.get(key) ?? null,
  }
  loadWorkspace()
  assert(saveDraft(copy))
  const backup = parseBudgetBackup(JSON.stringify(exportBudgetBackup()))
  memory.clear()
  const { raw } = loadWorkspace()
  assert(restoreBudgetBackup(backup, 'use-imported', raw))
  const imported = findSavedDraft(copy.profile.id)
  assert.equal(imported.text, copy.text)
  assert(staleBudgetText(imported))
  assert.deepEqual(imported.story, copy.story)
  assert(!staleBudgetText(reviewedStory(imported)))
} finally {
  globalThis.localStorage = previousStorage
}

const unchanged = example('Mathieu')
unchanged.profile.expenses[0].category = 'other'
assert(!staleBudgetText(unchanged), 'Un classement interne seul ne change pas le récit')
const invalid = structuredClone(unchanged)
invalid.story.context.currency = 'invalid'
assert.throws(() => parseBudgetBackup(JSON.stringify(invalid)), /invalides/)

// Seule l’ancienne copie documentaire intacte peut être corrigée automatiquement.
const stock = example('Quentin')
const envelope = draft => draft.profile.expenses.find(row => row.amount === 110)
const reload = draft => refreshBudgetDraft(parseBudgetBackup(JSON.stringify(draft)).drafts[0])
assert.match(envelope(reload(stock)).label, /sport/)
assert.doesNotMatch(buildBudgetLedger(stock.profile), /téléphone/i)
const oldCopy = structuredClone(stock)
envelope(oldCopy).label = 'Transports, assurances, téléphone et abonnements'
oldCopy.text = 'Ma rédaction personnelle.'
const migrated = reload(reviewedStory(oldCopy))
assert.match(envelope(migrated).label, /sport/)
assert.equal(migrated.text, oldCopy.text)
assert(staleBudgetText(migrated))
assert.deepEqual(envelope(reload(migrated)), envelope(migrated))
const privateCopy = structuredClone(oldCopy)
delete privateCopy.profile.provenance
assert.deepEqual(envelope(reload(privateCopy)), envelope(oldCopy))
envelope(oldCopy).label = 'Mon forfait et mes trajets'
assert.deepEqual(envelope(reload(oldCopy)), envelope(oldCopy))

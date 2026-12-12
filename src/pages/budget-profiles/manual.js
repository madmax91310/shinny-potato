import { budgetExpenseLabel } from './imageLabel.js'
import { EXPENSE_CATEGORIES } from './data.js'
import { budgetPublicBasis, budgetQualification } from './presentation.js'
import { monthlyProvision } from './row-input.js'
import { analyzeBudget, euro, blankBudget, budgetDisplayName, budgetPublicPresentation, budgetPublicIncomeRows, budgetPublicExpenseRows, budgetTransferPlan, buildBudgetText } from './lib.js'
import { budgetFinancialReference, storyContext, staleBudgetText, changedStoryFields } from './completion.js'

const copyRow = row => ({ label: row.label, amount: row.amount,
  ...(row.inKind && { inKind: true }), ...(row.transferStatus && { transferStatus: row.transferStatus }),
  ...(row.constraint && { constraint: row.constraint }),
  ...(row.category && { category: EXPENSE_CATEGORIES.some(c => c.id === row.category) ? row.category : 'other' }),
})
const copyExpenseRow = row => ({ ...copyRow(row),
  ...(row.annualProvision ? { annualProvision: structuredClone(row.annualProvision) } : Number.isFinite(row.annualAmount) && monthlyProvision(row.annualAmount) === row.amount ? { annualProvision: { amount: row.annualAmount } } : {}),
})
export function duplicateBudget(record, id, now = new Date().toISOString()) {
  const p = record.profile, person = budgetPublicPresentation(p), personal = p.kind === 'participant'
  const profile = { ...blankBudget(), id, name: budgetDisplayName(p), age: p.age, currency: p.currency || 'EUR',
    job: [person.job, !/budget prévu/i.test(person.job) && budgetQualification(p)].filter(Boolean).join(' · '), household: person.household, location: person.location, period: p.period,
    country: p.country || '', family: p.family || '', children: p.children || '', housing: p.housing || '',
    approximate: p.approximate, incomeBasis: budgetPublicBasis(p, person.basis), incomeNote: person.incomeNote, capacity: p.capacity,
    income: (personal ? p.income : budgetPublicIncomeRows(p)).map(copyRow), expenses: (personal ? p.expenses : budgetPublicExpenseRows(p)).map(copyExpenseRow), savings: personal ? p.savings.map(copyRow) : budgetTransferPlan(p).rows.map(row => copyRow({ ...row, label: row.manualLabel || row.label, transferStatus: row.status === 'budgeted' ? undefined : row.status })),
    context: personal ? p.context : '', question: personal ? p.question : '',
    provenance: { nature: 'manual-copy', copiedAt: now, copiedFrom: { id: p.id, source: p.source, period: p.period },
      originalLines: structuredClone({ income: p.income, expenses: p.expenses, savings: p.savings }),
      note: 'Point de départ choisi manuellement. Les données saisies ensuite ne sont pas des déclarations de la source du modèle.' } }
  return { profile, text: personal && record.edited ? record.text : buildBudgetText(profile), edited: personal && record.edited,
    textFinance: personal && record.edited ? record.textFinance : budgetFinancialReference(profile) }
}

// A reading checkpoint, independent of the original documentary evidence.
// Keep the copy self-contained, including after a catalogue update or import.
export function reviewedStory(record) {
  const { profile } = record
  const { available, balance } = analyzeBudget(profile)
  return { ...record, reviewPending: undefined, textFinance: budgetFinancialReference(profile),
    story: { context: storyContext(profile), available, balance } }
}

export function adaptBudget(record, id) {
  const copy = duplicateBudget(record, id)
  if (record.profile.kind === 'participant') {
    if (!record.story) return copy
    // A second copy must not reset a pending review or reformat edited fields.
    return { ...structuredClone(record), profile: { ...structuredClone(record.profile), id, provenance: copy.profile.provenance } }
  }
  copy.profile.incomeNote = ''
  copy.profile.expenses.forEach((row, i) => { row.label = budgetExpenseLabel(record.profile.expenses[i].label, row.label) })
  const draft = reviewedStory({ ...copy, text: record.text, edited: true })
  return staleBudgetText(record) ? { ...draft, textFinance: '' } : draft
}

export function reviewChanges(record, totals) {
  const { profile, story, textFinance } = record
  const notes = changedStoryFields(record)
  if (record.reviewPending) notes.push('Le texte a été modifié pendant la relecture. Vérifiez-le même si vous avez rétabli les chiffres.')
  if (textFinance === budgetFinancialReference(profile)) return notes
  let before
  try { before = JSON.parse(textFinance) } catch { /* Older draft, no reliable comparison. */ }
  const after = JSON.parse(budgetFinancialReference(profile))
  for (const [index, title] of [[1, 'Revenus'], [2, 'Dépenses'], [3, 'Versements']]) {
    if (JSON.stringify(before?.[index]) === JSON.stringify(after[index])) continue
    const changes = after[index].filter((row, i) => JSON.stringify(row) !== JSON.stringify(before?.[index]?.[i]))
    notes.push(title + ' · ' + (changes.map(([label]) => label).join(', ') || 'ligne supprimée'))
  }
  if (totals.errors.length) return [...notes, 'Complétez le budget pour vérifier les soldes.']
  for (const [key, label] of [['available', 'Avant versements'], ['balance', 'Après versements']]) {
    const value = totals[key]
    const flipped = Math.sign(value) !== Math.sign(story[key])
    notes.push(label + ' · ' + euro(story[key], story.context.currency) + ' → ' + euro(value, profile.currency) +
      (flipped ? ' · Le solde change de signe. Revoir le dilemme et toute mention de déficit.' : ''))
  }
  if (totals.income > 0) notes.push('Versements / revenus · ' + (100 * totals.savings / totals.income).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %')
  notes.push('Vérifiez aussi les proportions, les comparaisons et les délais des projets.')
  return notes
}

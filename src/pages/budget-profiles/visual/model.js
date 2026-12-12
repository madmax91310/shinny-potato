import { budgetExpenseLabel } from '../imageLabel.js'
import { BUDGET_PROFILES } from '../data.js'
import {
  analyzeBudget,
  budgetPublicPresentation,
  budgetPublicIncomeRows,
  budgetExpenseColumns,
  budgetTransferPlan,
} from '../lib.js'
import { budgetPublicBasis, budgetQualification } from '../presentation.js'
import captions from './captions.json' with { type: 'json' }

const cents = (amount) => Math.round(amount * 100)
const indexLines = (profile, key) => profile[key].map((r, i) => ({ ...r, sourceIndex: i }))
const sum = (list) => list.reduce((n, r) => n + cents(r.amount), 0)

// The public presentation can reorder or relabel lines. Reconcile before drawing.
export function budgetImageModel(profile) {
  const a = analyzeBudget(profile)
  if (a.errors.length) throw new Error(a.errors[0])
  const participant = profile.kind === 'participant'
  const copyId = profile.provenance?.nature === 'manual-copy' && profile.provenance.copiedFrom?.id
  const base = BUDGET_PROFILES.find((x) => x.id === (participant ? copyId : profile.id))
  const catalogue = !participant && !!base
  const original =
    catalogue &&
    ['name', 'age', 'household', 'job', 'location', 'income', 'incomeBasis', 'period', 'context'].every(
      (k) => JSON.stringify(profile[k]) === JSON.stringify(base[k]),
    )
  const pub = budgetPublicPresentation(profile)
  const indexed = {
    ...profile,
    income: indexLines(profile, 'income'),
    expenses: indexLines(profile, 'expenses'),
    savings: indexLines(profile, 'savings'),
  }
  const inc = budgetPublicIncomeRows(indexed),
    cols = budgetExpenseColumns(indexed),
    plan = budgetTransferPlan(indexed)
  const totals = [a.income, a.expenses, a.savings, a.available, a.balance].map(cents)
  const [income, expenses, transfers, available, balance] = totals
  const expenseRows = cols.flatMap((c) => c.rows)
  for (const [key, list] of [
    ['income', inc],
    ['expenses', expenseRows],
    ['savings', plan.rows],
  ]) {
    const seen = new Set()
    for (const r of list) {
      if (seen.has(r.sourceIndex) || profile[key][r.sourceIndex]?.amount !== r.amount || !r.label.trim())
        throw new Error('Une ligne du budget ne peut pas être représentée.')
      seen.add(r.sourceIndex)
    }
    if (seen.size !== profile[key].length) throw new Error('Il manque une ligne dans le budget.')
  }
  if (
    sum(inc.filter((r) => !r.inKind)) !== income ||
    sum(expenseRows) !== expenses ||
    sum(plan.rows) !== transfers ||
    income - expenses !== available ||
    available - transfers !== balance
  )
    throw new Error('Les montants du budget ne se réconcilient pas. Vérifie les lignes avant l’export.')
  // Public shorthand for this combined envelope otherwise substitutes phone for sport.
  for (const r of expenseRows) {
    const source = profile.expenses[r.sourceIndex].label
    if (catalogue) r.label = budgetExpenseLabel(source, r.label)
  }
  const forecast =
    budgetQualification(profile) || (participant && / · Budget prévu$/i.test(profile.job) ? 'Budget prévu' : '')
  return {
    inc,
    cols,
    plan,
    totals,
    catalogue,
    adapted: !!base,
    approx: profile.approximate,
    n: pub.name,
    age: profile.age,
    job: !participant ? pub.job : pub.job.replace(/ · Budget prévu$/i, ''),
    location: pub.location,
    house: pub.household,
    kind: forecast,
    projected: pub.projected,
    period: profile.period,
    c: profile.currency || 'EUR',
    avg:
      pub.averageBeforeInvestments ||
      !!(participant && base && !profile.savings.length && budgetPublicPresentation(base).averageBeforeInvestments),
    basis: budgetPublicBasis(profile, pub.basis),
    ...(original ? captions[profile.id] : {}),
  }
}

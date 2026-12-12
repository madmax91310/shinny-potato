// Une seule enveloppe documentaire. L’alias historique remplaçait le sport par le téléphone.
const source = 'Essence, transports, assurances, sport et abonnements regroupés'
const previous = 'Transports, assurances, téléphone et abonnements'
const corrected = source.replace(/ regroupés$/, '')

export function budgetExpenseLabel(original, label) {
  return original === source && label === previous ? corrected : label
}

// Ne migrer que la ligne copiée et identifiable, jamais une participation ou un libellé personnalisé.
// Le texte et sa référence de relecture restent intacts pour signaler le changement.
export function restoreExpenseLabel(profile) {
  const origin = profile.provenance
  if (origin?.nature !== 'manual-copy' || origin.copiedFrom?.id !== 'finary-alternant-21-2025-05-08') return profile
  const lines = origin.originalLines?.expenses
  if (!Array.isArray(lines)) return profile
  const index = lines.findIndex(row => row?.label === source)
  const row = profile.expenses[index]
  if (row?.label !== previous || row.amount !== lines[index].amount || row.category !== lines[index].category) return profile
  return { ...profile, expenses: profile.expenses.with(index, { ...row, label: corrected }) }
}

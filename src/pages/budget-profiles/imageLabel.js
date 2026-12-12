// Un seul poste documentaire. L’ancien alias remplaçait le sport par le téléphone.
export function budgetExpenseLabel(source, label) {
  return source === 'Essence, transports, assurances, sport et abonnements regroupés'
    ? source.replace(/ regroupés$/, '')
    : label
}

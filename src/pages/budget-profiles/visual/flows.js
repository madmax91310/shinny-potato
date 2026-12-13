// Centimes réconciliés par budgetImageModel, sans plancher graphique.
export function budgetSegments({ totals: [income, expenses, transfers, , balance], avg }) {
  if (income <= 0 || balance < 0 || avg) return []
  return [
    ['Dépenses', expenses, '#234e60'],
    ['Versements', transfers, '#008767'],
    ['Reste', balance, '#e2ab47'],
  ]
    .filter(([, n]) => n > 0)
    .map(([name, n, color]) => {
      const percent =
        n * 1000 < income
          ? '< 0,1'
          : n < income && n * 1000 > 999 * income
            ? '> 99,9'
            : ((n / income) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
      return { label: name + ' ' + percent + ' %', color, ratio: n / income }
    })
}

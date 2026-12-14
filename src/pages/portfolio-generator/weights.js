import { validAllocation } from './performance.js'

// Allocate whole hundredths by largest remainder. Never mutate the simulation.
export function displayWeights(rows) {
  if (!validAllocation(rows) || rows.some(r => r.pct > 100)) throw new Error('Vérifiez les pondérations.')
  const parts = rows.map(row => {
    const {id,pct}=row
    const units = Math.floor(pct * 100)
    return { row, id, units, rest: pct * 100 - units, pct }
  })
  const missing = 10000 - parts.reduce((sum, p) => sum + p.units, 0)
  parts.sort((a,b) => b.rest - a.rest || a.id.localeCompare(b.id,'en'))
  parts.slice(0, missing).forEach(part => part.units++)
  // A positive slice smaller than one unit must remain visible.
  const exact = parts.some(p => p.units === 0 && p.pct > 0)
  return new Map(parts.map(p => [p.row, exact ? p.pct : p.units / 100]))
}
export const percent = value => value.toLocaleString('fr-FR',{maximumFractionDigits:20}) + ' %'

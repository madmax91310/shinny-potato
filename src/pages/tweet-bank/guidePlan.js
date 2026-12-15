import plan from './thursdays.json' with {type:'json'}

export const activeIds = plan.map(key => 'etf-guide:' + key)
const day = 86400000
const iso = time => new Date(time).toISOString().slice(0,10)

// Dates civiles de Paris. UTC sert uniquement à compter les jours.
export function thursday(today) {
  const offset = (4 - new Date(today).getUTCDay() + 7) % 7
  return iso(Date.parse(today) + offset * day)
}

export function rotation(when, allowed) {
  const start = Date.parse('2026-12-17')
  const week = Math.max(0, Math.floor((Date.parse(when)-start)/(7*day)))
  const cycle = iso(start + Math.floor(week/plan.length)*plan.length*7*day)
  const scheduled = activeIds[week%plan.length]
  const selected = activeIds.find((id,index)=>allowed(id,cycle,index))
  return {when, scheduled, selected, substitute:Boolean(selected && scheduled !== selected), cycle}
}

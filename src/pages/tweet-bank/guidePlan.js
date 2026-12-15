import plan from './thursdays.json' with {type:'json'}

export const activeIds = plan.map(key => 'etf-guide:' + key)
const day = 86400000
const iso = time => new Date(time).toISOString().slice(0,10)

// Dates civiles de Paris. UTC sert uniquement à compter les jours.
export function thursday(today) {
  const offset = (4 - new Date(today).getUTCDay() + 7) % 7
  return iso(Date.parse(today) + offset * day)
}

export function rotation(when, allowed, dates = {}) {
  const start = Date.parse('2026-12-17')
  const week = Math.max(0, Math.floor((Date.parse(when)-start)/(7*day)))
  const cycle = iso(start + Math.floor(week/plan.length)*plan.length*7*day)
  const scheduled = activeIds[week%plan.length]
  // Un appareil vierge suit le calendrier sans inventer des publications passées.
  // Une fois une publication connue, reprendre les guides reportés dans l’ordre.
  const history = activeIds.some(id => dates[id] >= cycle && dates[id] <= when)
  const order = history ? activeIds : [...activeIds.slice(week%plan.length), ...activeIds.slice(0,week%plan.length)]
  const selected = order.find(id=>allowed(id,cycle))
  return {when, scheduled, selected, substitute:Boolean(selected && scheduled !== selected), cycle}
}

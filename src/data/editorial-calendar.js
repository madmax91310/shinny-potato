import week from './editorial-week.json' with { type: 'json' }

export const EDITORIAL_WEEK = week
export const periods = [['morning', 'Matin'], ['midmorning', '10 h 30'], ['midday', '12 h 30'], ['afternoon', '16 h 30'], ['evening', '19 h 30']]
const DAY = 86400000
const referenceMonday = Date.UTC(2026, 11, 14) / DAY
const paris = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' })
const modulo = (n, divisor) => ((n % divisor) + divisor) % divisor

// Day numbers represent civil dates. Only the instant-to-date conversion uses Paris time.
export function parisDay(instant) {
  return Date.parse(paris.format(instant)) / DAY
}

export function editorialWeek(day) {
  const index = Math.floor((day - referenceMonday) / 7)
  const monday = referenceMonday + 7 * index
  const cycle = modulo(index, 2) === 0 ? 'A' : 'B'
  const days = week.filter(source => source.cycle === cycle).map((source, i) => ({
    ...source, date: new Date((monday + i) * DAY),
  }))
  return { monday, cycle, days }
}

export function toolPath(path) {
  return path.split('?')[0]
}

export function publicationLabel(path) {
  const slots = new Map()
  for (const day of week) {
    for (const [period, time] of periods) {
      const slot = day[period]
      if (!slot?.path || toolPath(slot.path) !== path) continue
      const format = slot.path === path ? '' : slot.title + ' · '
      const label = format + day.day + ' à ' + time
      slots.set(label, slots.has(label) ? '' : ' · Semaine ' + day.cycle)
    }
  }
  return Array.from(slots, ([label, cycle]) => label + cycle).join(' / ')
}

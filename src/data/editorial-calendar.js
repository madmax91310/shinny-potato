import week from './editorial-week.json' with { type: 'json' }

export const EDITORIAL_WEEK = week
export const periods = [['morning', 'Matin'], ['midmorning', '10 h 30'], ['midday', 'Midi'], ['afternoon', '16 h 30'], ['evening', 'Soir']]
const DAY = 86400000
const referenceMonday = Date.UTC(2026, 11, 14) / DAY
const paris = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' })
const modulo = (n, divisor) => ((n % divisor) + divisor) % divisor

// Day numbers represent civil dates. Only the instant-to-date conversion uses Paris time.
export function parisDay(instant) {
  return Date.parse(paris.format(instant)) / DAY
}

export function editorialWeek(day, publishedBudgets = []) {
  const index = Math.floor((day - referenceMonday) / 7)
  const monday = referenceMonday + 7 * index
  const cycle = modulo(index, 2) === 0 ? 'A' : 'B'
  const resolve = entry => ({
    ...entry,
    planned: !entry.optional && (entry.schedule === 'weekly' || entry.schedule === cycle ||
      (entry.schedule === 'rotation' && entry.offset === modulo(index, 3))),
  })
  const days = week.map((source, i) => {
    const entries = period => {
      const reminder = source[period + 'Reminder']
      return (reminder ? [reminder, ...source[period]] : source[period]).map(resolve)
    }
    const optional = period => (source[period] ?? [])
      .filter(entry => entry.schedule === 'weekly' || entry.schedule === cycle)
      .map(resolve)
    const options = entries('evening')
    const evening = options.filter(entry => {
      if (!entry.skipIfBudgetPublishedOn) return true
      const offset = week.findIndex(d => d.day === entry.skipIfBudgetPublishedOn)
      const date = new Date((monday + offset) * DAY).toISOString().slice(0, 10)
      return !publishedBudgets.includes(date)
    })
    const midday = entries('midday').filter(entry => !entry.skipIfPlannedEvening ||
      !evening.some(other => other.path === entry.path && other.planned))
    const eveningNote = evening.length === options.length
      ? source.eveningNote : undefined
    return { ...source, eveningNote, date: new Date((monday + i) * DAY), morning: entries('morning'), midmorning: optional('midmorning'), midday, afternoon: optional('afternoon'), evening }
  })
  return { monday, cycle, days }
}

const labels = { A: 'Semaine A', B: 'Semaine B', alternative: 'Alternative', rotation: 'Une semaine sur trois' }
export function scheduleLabel(entry) {
  if (entry.optional) return 'Facultatif'
  if (entry.planned) return '✓ Prévu'
  return entry.schedule === 'rotation' ? 'Alternative' : labels[entry.schedule]
}

export function publicationLabel(path) {
  const regular = mainLabel(path)
  const times = periods.filter(([key]) => week.some(day =>
    day[key]?.some(entry => entry.path === path && entry.optional))).map(([, time]) => time)
  return [regular, times.length && ('Facultatif à ' + times.join(' ou '))].filter(Boolean).join(' / ')
}

function mainLabel(path) {
  if (week.every(day => day.midday.some(e => e.path === path))
    && week.every(day => ![...day.morning, ...day.evening].some(e => e.path === path))) {
    const fixed = week.filter(day => day.midday.some(e => e.path === path && e.schedule === 'weekly'))
    return fixed.length ? fixed.map(day => day.day + ' midi').join(' / ') + ' · Alternative les autres midis' : 'Chaque midi · alternative'
  }
  return week.flatMap(({ day, morning, midday, evening }) =>
    [['matin', morning], ['midi', midday], ['soir', evening]].flatMap(([period, entries]) =>
      entries.filter(e => e.path === path).map(e =>
        [day + ' ' + period, e.href && e.title, labels[e.schedule]].filter(Boolean).join(' · '))))
    .join(' / ')
}

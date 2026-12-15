import { MODES } from './constants.js'

// Keep the original asset/partner/year order. Many pairs share exactly the
// same ordered list of years. Only explicit inventory consumers need all IDs.
export function comparisonPool(assets, years, format, prefix, field, compatible = () => true) {
  let rows, inventory
  function pairs() {
    if (rows) return rows
    const result = []
    const calendars = new Map()
    const keys = assets.map(({ id }) => years.get(id).join(','))
    for (let i = 0; i < assets.length; i++) {
      const a = assets[i]
      const eligible = new Set(years.get(a.id))
      for (let j = i + 1; j < assets.length; j++) {
        const b = assets[j]
        if (!compatible([a, b])) continue
        const key = keys[i] + '/' + keys[j]
        if (!calendars.has(key))
          calendars.set(
            key,
            years.get(b.id).filter((y) => eligible.has(y)),
          )
        const dates = calendars.get(key)
        if (dates.length) result.push({ assetIdA: a.id, assetIdB: b.id, dates })
      }
    }
    return (rows = result)
  }

  function item({ assetIdA, assetIdB }, year) {
    return {
      id: `${prefix}:${assetIdA}:${assetIdB}:${year}`,
      format,
      mode: MODES.COMPARATIF,
      assetIdA,
      assetIdB,
      [field]: year,
    }
  }

  function pick(history, matches, secondary) {
    const candidates = matches ? pairs().filter(matches) : pairs()
    const count = (row) =>
      secondary == null ? row.dates.length : Number(row.dates.some((y) => String(y) === String(secondary)))
    const size = candidates.reduce((n, row) => n + count(row), 0)
    if (!size) return
    const recent = new Set(history.slice(-Math.max(0, size - 1)))
    // Only expand the dates of pairs present in the sliding window.
    const seenPairs = new Set([...recent].map((id) => id.slice(0, id.lastIndexOf(':'))))
    const blocked = new Map()
    let available = size
    if (seenPairs.size)
      for (const row of candidates) {
        if (!seenPairs.has(`${prefix}:${row.assetIdA}:${row.assetIdB}`)) continue
        const fresh = row.dates.filter((y) => !recent.has(item(row, y).id))
        blocked.set(row, fresh)
        available -= row.dates.length - fresh.length
      }
    let index = Math.floor(Math.random() * (available || size))
    for (const row of candidates) {
      const dates = available && blocked.has(row) ? blocked.get(row) : row.dates
      const length = secondary == null ? dates.length : count(row)
      if (index < length)
        return item(
          row,
          secondary == null ? dates[index] : dates.find((y) => String(y) === String(secondary)),
        )
      index -= length
    }
  }

  function options(matches) {
    const values = new Set()
    for (const row of pairs()) if (matches(row)) for (const year of row.dates) values.add(year)
    return [...values].sort((a, b) => a - b)
  }
  return {
    pick,
    options,
    all: () => (inventory ??= pairs().flatMap((row) => row.dates.map((y) => item(row, y)))),
  }
}

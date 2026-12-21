import { yearsFor, groups, topics, selectable, compare, idsFor } from './model.js'
const latest = yearsFor(groups.clock).at(-1)
export const initial = { mode: 'clock', a: latest - 20, b: latest, selection: groups.summary }
export const spans = [5, 10, 15, 20, 25, 30]
export const valid = (v) =>
  v &&
  Object.hasOwn(topics, v.mode) &&
  Number.isInteger(v.a) &&
  Number.isInteger(v.b) &&
  Array.isArray(v.selection) &&
  v.selection.every((id) => selectable.includes(id))
export const historyValid = (v) =>
  Array.isArray(v) && v.every((item) => valid(item) && typeof item.key === 'string')
export function suggestion(result, mode, history) {
  const seen = [result?.key, ...history.map((h) => h.key)]
  const pool = []
  for (const m of Object.keys(topics)) {
    const dates = yearsFor(idsFor(m))
    for (const span of spans) {
      const end = dates.at(-1)
      const item = { mode: m, a: end - span, b: end, selection: groups.summary }
      try {
        pool.push({ ...item, key: compare(item).key })
      } catch {
        /* écart non disponible */
      }
    }
  }
  const rank = (item) => {
    const i = seen.indexOf(item.key)
    return i < 0 ? Infinity : i
  }
  const age = (item) => {
    const index = history.findIndex((h) => h.mode === item.mode)
    return index < 0 ? history.length : index
  }
  const next = pool.filter((x) => x.mode !== mode).sort((x, y) => rank(y) - rank(x) || age(y) - age(x))[0]
  return next
}

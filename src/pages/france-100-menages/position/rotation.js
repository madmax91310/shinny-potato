import { examples, select } from './model.js'
export const historyKey = 'el.position.examples.v1'
export function read() {
  try {
    const list = JSON.parse(localStorage.getItem(historyKey))
    if (Array.isArray(list)) return list.filter((x) => typeof x === 'string')
  } catch {
    /* Navigation privée */
  }
  return []
}
export function key(name) {
  const x = examples[name]
  return [name, x.id, x.group, x.amount, select(x.id).period].join('|')
}
export function orderedExamples(recent) {
  return Object.keys(examples)
    .filter((name) => !select(examples[name].id).source.warning)
    .sort((a, b) => recent.indexOf(key(a)) - recent.indexOf(key(b)))
}

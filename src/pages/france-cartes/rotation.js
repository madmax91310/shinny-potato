import { topics } from './lib.js'
export const key = 'france-cartes:historique:v1'
export function read() {
  try {
    const h = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (
      h &&
      typeof h === 'object' &&
      !Array.isArray(h) &&
      Object.entries(h).every(([k, v]) => Object.hasOwn(topics, k) && Number.isFinite(v))
    )
      return h
  } catch {
    /* stockage indisponible */
  }
  return null
}
export function preference(name) {
  try {
    return JSON.parse(localStorage.getItem(key + name)) ?? {}
  } catch {
    return {}
  }
}

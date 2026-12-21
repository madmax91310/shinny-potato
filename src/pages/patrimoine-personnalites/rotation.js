export const storage = 'patrimoine-personnalites:v1'
export function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(storage))
    if (Array.isArray(saved)) return saved.filter((k) => typeof k === 'string')
  } catch {
    /* Navigation privée */
  }
  return []
}

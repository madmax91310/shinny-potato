// Use the observation date only. Acquisition and rendering dates are unrelated.
export function imageDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value) throw Error('Date de référence indisponible')
  return value.split('-').reverse().join('/')
}

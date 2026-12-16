// Select only complete, consecutive calendar years shared by every series.
// The clock bounds the observations; it never manufactures a missing return.
export const HISTORICAL_YEARS = Object.freeze([2020, 2021, 2022, 2023, 2024, 2025]);
export function calendarMap(values, years = HISTORICAL_YEARS) {
  return Object.fromEntries(years.flatMap((year, i) => Number.isFinite(values?.[i]) ? [[year, values[i]]] : []));
}
export const lastCompleteYear = (now = new Date()) => now.getUTCFullYear() - 1;
export function latestCommonYears(series, { length = 6, minimum = length, now = new Date() } = {}) {
  if (!series.length) return [];
  const lastComplete = lastCompleteYear(now);
  const common = Object.keys(series[0]).map(Number).filter(year => Number.isInteger(year) && year >= 2020 && year <= lastComplete &&
    series.every(row => Number.isFinite(row[year]) && row[year] >= -100)).sort((a, b) => b - a);
  for (const end of common) {
    const years = [];
    for (let year = end; years.length < length && common.includes(year); year--) years.unshift(year);
    if (years.length >= minimum) return years;
  }
  return [];
}
export function performanceYears(perf) {
  return Object.keys(perf ?? {}).map(Number).filter(Number.isInteger).sort((a, b) => a - b);
}

// A dated document cannot certify a later year. Direct calendar feeds may
// supply the year keys and control date without a separate document date.
export function observedYears(performance, now = new Date()) {
  const checked = performance?.checkedAt
  const through = performance?.asOf ?? checked
  const valid = day => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().startsWith(day)
  if (!valid(checked) || !valid(through) || through > checked || checked > now.toISOString().slice(0,10)) return {}
  return Object.fromEntries(Object.entries(performance.years ?? {}).filter(([year,value]) =>
    /^\d{4}$/.test(year) && Number(year) <= lastCompleteYear(now) && `${year}-12-31` <= through
      && Number.isFinite(value) && value >= -100))
}

export function observedIndexYears(series, now = new Date()) {
  if (!Array.isArray(series?.values) || !series.asOf) return {}
  const years = Object.fromEntries(series.values)
  if (Object.keys(years).length !== series.values.length) return {}
  return observedYears({years, asOf:series.asOf, checkedAt:series.source?.checkedAt}, now)
}

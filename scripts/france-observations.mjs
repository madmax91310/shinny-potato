// Gather all qualified modes for the documentary probe, including opt-in series.
import { catalog, edition } from '../src/pages/france-100-menages/edition.js'
import { comparisons, metrics } from '../src/pages/france-100-menages/comparisons.js'
const rows = []
for (const item of catalog) {
  if (item.source === 'M') continue
  for (const options of [
    ...(metrics[item.code] ?? [undefined]).map((mode) => ({ mode })),
    ...(comparisons[item.code] ? [{ history: true }] : []),
  ]) {
    const { source, code, values } = edition(item, undefined, undefined, options)
    rows.push({ source, code, values })
  }
}
process.stdout.write(JSON.stringify(rows))

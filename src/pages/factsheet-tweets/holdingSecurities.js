// Match the exact dated index row, never a proxy fund or another vintage.
import expansion from '../../data/exposure-etf-expansion-records.json' with { type: 'json' }
import funds from '../../data/automated-etf.json' with { type: 'json' }

export function holdingSecurities(sheet, row) {
  const [name, weight] = row
  const facts = sheet.indexFacts
  const source = facts?.source
  const supplied = []
  if (row.length > 2) supplied.push(Array.isArray(row[2]) ? row[2] : [row[2]])
  if (facts?.holdingSecurities !== undefined) {
    if (!Array.isArray(facts.holdingSecurities)) return []
    const hits = facts.holdingSecurities.filter(r => r.name === name && r.weightPct === weight)
    if (hits.length !== 1) return []
    supplied.push([hits[0].isin])
  }
  if (source?.productId) for (const archive of [expansion, funds]) {
    const record = archive[source.productId]
    const h = record?.holdings
    if (record?.productId !== source.productId || h?.basis !== 'index' ||
        h.sourceUrl !== source.url || h.asOf !== facts.asOf) continue
    const hits = h.rows.filter(r => r.name === name && r.weightPct === weight)
    if (hits.length > 1) return []
    if (hits.length) supplied.push([hits[0].isin])
  }
  if (supplied.some(group => !group.length)) return []
  return supplied.length ? [...new Set(supplied.flat())] : undefined
}

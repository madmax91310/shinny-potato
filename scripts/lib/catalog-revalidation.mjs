import { currentEvidence } from '../../src/data/evidence-freshness.js'
import { INDEX_RETURNS, getCurrentIndexReturnSeries } from '../../src/data/index-returns.js'
import { applyAutomatedCharacteristics } from '../../src/data/automated-characteristics.js'

function valid(row, id, key, proof) {
  return row?.id === id && row.field === key && row.present && row.actionState === 'current'
    && !row.requiresAction && row.checkedAt === proof.checkedAt && row.sourceUrl === proof.sourceUrl
}

// Recheck only the exact annual window. The original photograph and its date stay intact.
export function calendarProof(id, series, row, now) {
  const date = series.metadata.asOf
  const original = INDEX_RETURNS[id]?.[date]
  if (!original || !Array.isArray(series.values) || original.performance.detail !== series.performance.detail || original.metadata.currency !== series.metadata.currency) return
  const current = getCurrentIndexReturnSeries(id, date)
  if (!current?.source?.url || current === series || current.currency !== series.metadata.currency ||
      current.performance.kind !== series.performance.kind || !current.source.sha256 ||
      !currentEvidence(current.source.checkedAt, current.asOf, 'index.returns', now) ||
      current.asOf !== row?.asOf || !valid(row, id, 'returns', {...current.source, sourceUrl:current.source.url})) return
  const values = new Map(current.values)
  if (!values.size || values.size !== current.values.length || values.size !== series.values.length ||
      new Set(series.values.map(([year]) => year)).size !== values.size ||
      series.values.some(([year,value]) => !Number.isInteger(year) || !Number.isFinite(value) || values.get(year) !== value)) return
  return {kind:'exact-calendar-recheck', id, checkedAt:row.checkedAt, sourceUrls:[row.sourceUrl],
    sha256:current.source.sha256, currency:current.currency, variant:current.variant, values:series.values, publication:current.asOf}
}

// The benchmark is manual in the reader. Require literal equality, including share class suffixes.
export function characteristicProof(id, facts, records, connections, now) {
  const record = records[id], checks = record?.characteristicChecks
  if (!facts.benchmark || facts.benchmark !== record?.characteristics?.index || !checks?.index) return
  const projected = applyAutomatedCharacteristics({}, record)
  if (!projected.automatedFields || !projected.incomePolicy || !projected.domicile ||
      !projected.replicationMethod || typeof projected.currencyHedge !== 'boolean' ||
      ['incomePolicy','distribution','domicile','replicationMethod','currencyHedge','location'].some(key => projected[key] !== facts[key])) return
  const members = {}
  for (const key of ['index','distribution','domicile','replicationMethod','currencyHedge']) {
    const proof = checks[key]
    if (!proof?.sourceUrl?.startsWith('https://') || !currentEvidence(proof.checkedAt, proof.asOf ?? proof.checkedAt, 'etf.default', now)) return
    if (key !== 'index') {
      const used = facts.automatedFields?.[key]
      const row = connections.get(id + ':' + key)
      if (!row?.automationConfigured || !valid(row,id,key,proof) || used?.checkedAt !== proof.checkedAt || used.sourceUrl !== proof.sourceUrl) return
    }
    members[key] = {...proof, value:record.characteristics[key]}
  }
  return {kind:'exact-share-characteristics', id, members,
    checkedAt:Object.values(members).map(p=>p.checkedAt).sort()[0],
    sourceUrls:[...new Set(Object.values(members).map(p=>p.sourceUrl))]}
}

export function comparatorProof(id, item, records, row, now) {
  const performance = records[id]?.performance
  const {metadata:m, value} = item
  if (m.scope !== 'Part '+id || m.periodStart !== '2023-01-01' || m.periodEnd !== '2025-12-31' ||
      m.asOf !== m.periodEnd || !m.currency || m.currency !== performance?.currency ||
      performance.basis !== 'fund' || !/^calendar-year (NAV|share) total return, income reinvested, fund fees included$/.test(performance.method) ||
      performance.strategySince > m.periodStart || !Array.isArray(value) || value.length !== 3 ||
      ![2023,2024,2025].every((year,i)=>Number.isFinite(value[i]) && performance.years?.[year] === value[i]) ||
      !row?.sourceUrl?.startsWith('https://') || !/^\d{4}$/.test(row.asOf) || row.asOf < '2025' || !row.automationConfigured ||
      !valid(row,id,'performance',{checkedAt:performance.checkedAt,sourceUrl:performance.sourceUrl ?? records[id].sourceUrl}) ||
      !currentEvidence(performance.checkedAt,m.asOf,'etf.performance',now)) return
  return {kind:'exact-comparator-calendar',id,checkedAt:performance.checkedAt,sourceUrls:[row.sourceUrl],
    method:performance.method,currency:m.currency,years:[2023,2024,2025],values:value}
}

export function revalidateCatalog(report, catalog, records) {
  const connections = new Map(report.connections.map(row=>[row.id+':'+row.field,row]))
  const byId = new Map(catalog.map(row=>[row.id,row]))
  const now = new Date(report.generatedAt)
  for (const field of report.fields) {
    if (field.provenanceGap || field.requiresConnection || field.sourceStatus !== 'documented' || !field.checkedAt) continue
    const {id,registry,fieldIndex} = field
    const item = byId.get(id)?.fields[fieldIndex]
    if (!item || item.registry !== registry || item.label !== field.field) continue
    let proof
    if (registry === 'src/data/index-returns.js' && field.coverageReference?.field === 'returns')
      proof = calendarProof(id,item.value,connections.get(id+':returns'),now)
    if (registry === 'src/data/instrument-facts.js' && field.field === 'Caractéristiques')
      proof = characteristicProof(id,item.value,records,connections,now)
    if (registry === 'src/data/instrument-comparator-returns.js' && field.field === 'Rendements 2023–2025 du comparateur')
      proof = comparatorProof(id,item,records,connections.get(id+':performance'),now)
    if (!proof || proof.checkedAt <= field.checkedAt) continue
    field.revalidation = {...proof, originalCheck:field.checkedAt, originalSources:field.sourceUrls}
  }
}

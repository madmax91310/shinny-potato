import { FAMILIES } from '../../src/data/index-comparisons.js'
import { getIndexComparisonPerformance } from '../../src/data/index-comparison-performance.js'
import { getIndexComparisonComposition } from '../../src/data/index-comparison-composition.js'
import POLICY from '../../src/data/freshness-policy.json' with { type: 'json' }

export function additionalToolConsumerAssets(workflows, now) {
  const route = path => [{ path }]
  const producers = (...names) => workflows.filter(workflow =>
    names.some(name => workflow.path.endsWith('/' + name)))
    .map(({ path, name, crons }) => ({ path, name, crons }))
  function indexField(key, label, metadata, present, registry, policy) {
    const age = (Date.parse(now) - Date.parse(metadata?.checkedAt)) / 86400000
    const fresh = present && metadata?.sourceStatus === 'documented' && age >= 0 &&
      age <= POLICY.fields[policy].checkDays
    return { key, label, kind: key === 'returns' ? 'history' : 'live', registry,
      state: fresh ? 'scheduled-evidence' : 'blocked',
      checkedAt: metadata?.checkedAt ?? null, asOf: metadata?.asOf ?? null,
      periodStart: metadata?.periodStart ?? null, periodEnd: metadata?.periodEnd ?? null,
      sourceUrls: metadata?.sourceUrls ?? [], currency: metadata?.currency ?? null,
      method: metadata?.method ?? null, scope: metadata?.scope ?? null,
      freshnessPolicyKey: policy, consumers: route('/comparateur-indices'),
      workflows: producers('refresh-automated-index-sheets.yml', 'collect-etf-pilot.yml', 'update-market-monthly.yml'),
      reason: fresh ? null : 'Ventilation ou rendement exact indisponible ou contrôle à renouveler.' }
  }
  const indices = FAMILIES.flatMap(family => getIndexComparisonPerformance(family).map((row, position) => {
    const index = family.indices[position]
    const composition = getIndexComparisonComposition(index)
    const fields = [indexField('returns', 'Rendements annuels comparés', row.metadata,
      row.years.some(year => Number.isFinite(row.calendarReturns[year])), 'src/data/index-returns.js', 'index.returns')]
    if (row.kind === 'indice' || index.indexFacts) {
      for (const [key, label] of [['countries', 'Pays de l’indice'], ['sectors', 'Secteurs de l’indice']]) {
        fields.push(indexField(key, label, index.indexFacts?.metadata,
          Boolean(composition?.[key]?.length), 'src/data/index-facts.js', 'index.facts'))
      }
    }
    return { id: `index-comparison:${family.id}:${row.key}`, name: index.name, type: 'index', fields }
  }))
  return indices
}

export function indexComparatorFundConsumers(assets) {
  const instruments = new Set(FAMILIES.flatMap(family =>
    family.etfGroups.flatMap(group => (group.funds ?? []).map(fund => fund.isin))))
  const fieldsUsed = new Set(['Frais annuels', 'Frais', 'Éligibilité PEA', 'Identité'])
  return assets.map(asset => !instruments.has(asset.id) ? asset : { ...asset, fields: asset.fields.map(field =>
    fieldsUsed.has(field.label) ? { ...field, consumers: [...(field.consumers ?? []), { path: '/comparateur-indices' }] } : field) })
}

import stories from './model-stories.json' with { type: 'json' }
import { modelAllocationRows } from '../../data/investor-model-classes.js'
import { MODEL_ASSET_CLASSES, investorModel, modelNatureLabel } from '../../data/investor-models.js'

export function modelPortfolio(slug) {
  const model = investorModel(slug)
  if (!model) throw new Error('Allocation modèle inconnue.')
  return normalizeModel(model)
}

export function normalizeModel(model) {
  if (!['published-model', 'educational-adaptation'].includes(model.nature)
    || !Number.isFinite(model.denominator) || model.denominator <= 0 || !Array.isArray(model.rows) || !model.rows.length
    || !model.sourceUrls?.length || model.sourceUrls.some(url => new URL(url).protocol !== 'https:')
    || !model.publication?.trim() || !model.locator?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(model.checkedAt)) {
    throw new Error('Cette allocation ne dispose pas de preuves et de cibles exploitables.')
  }
  const ids = new Set()
  let total = 0
  for (const row of model.rows) {
    if (!MODEL_ASSET_CLASSES[row.classId] || ids.has(row.classId) || !Number.isFinite(row.units) || row.units <= 0) {
      throw new Error('Une classe d’actifs ou sa pondération est invalide.')
    }
    ids.add(row.classId); total += row.units
  }
  if (Math.abs(total - model.denominator) > 1e-9) throw new Error('Les cibles ne totalisent pas 100 %.')
  return { kind: 'model', model,
    identity: { slug: model.id, displayName: model.name, entityName: model.author, archetype: 'published-allocation', dataProvider: 'Publication' },
    snapshot: { periodEnd: null }, filingHistory: [], fetchedAt: null, sourceUrl: model.sourceUrls[0],
    holdings: modelAllocationRows(model),
  }
}

export function buildModelTweet(portfolio, intro, percentage) {
  const { model, holdings } = portfolio
  const [story, question] = stories[model.id] || [model.method, model.question]
  return [
    '⚖️ Si vous cherchez un modèle pour répartir votre épargne, regardez la part de chaque placement 👇',
    model.hook,
    intro?.trim() || story,
    holdings.map(row => '• ' + row.issuerName + ' : ' + percentage(row.weight)).join('\n'),
    model.caution,
    modelNatureLabel(model) + ' · ' + model.publication + '\n' + model.scope,
    'Pas un conseil financier.',
    question + ' 👇',
  ].filter(Boolean).join('\n\n')
}

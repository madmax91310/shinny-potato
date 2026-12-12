import {investorFilingType} from './radar-fact-types.js'
// Final editorial boundary, independent of financial collection and ranking.
// Structured facts use stable, language-independent identifiers from the producer.
const technical = /^(aum|nav|performance|returns?|metric|countries|sectors|top10|weights?|holdings?|positions?|numHoldings|count|composition|factsheet|asOf|referenceDate|downloadedAt|html|layout|coverage)(:|$)/i
const structural = /^(ter|pea|fees?|managementFee|tariff|rate|lifecycle|characteristics:(index|distribution|replicationMethod|productStructure|investmentPolicy)|benchmark|indexMethodology|contract|regulation|tax|merger|closure|liquidation|launch|bankOffer)(:|$)/i

export function semanticValue(value) {
  if (typeof value === 'number') return Number(value.toFixed(8))
  if (typeof value === 'string') return value.normalize('NFKC').replace(/<[^>]+>/g,' ')
    .replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().toLowerCase()
  if (Array.isArray(value)) return value.map(semanticValue).sort((a,b) => {
    const x = JSON.stringify(a), y = JSON.stringify(b)
    return x < y ? -1 : x > y ? 1 : 0
  })
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.keys(value).sort()
    .filter(k => !['checkedAt','downloadedAt','asOf','referenceDate','html','layout'].includes(k))
    .map(k => [k, semanticValue(value[k])]))
}

export function classifySignal(event) {
  const {field = '', fact, status, factType, before, after} = event
  const decision = (category,reason) => ({category,reason})
  if (event.incident || status === 'source-conflict' || event.observationStatus === 'pending')
    return decision('incident', event.incident || status || 'pending')
  if (event.supersededBy) return decision('excluded','superseded')
  if (status === 'wording-only' || factType === 'source-revision') return decision('technical',status === 'wording-only' ? status : factType)
  if (factType === 'coverage' || (event.kind === 'new' && !fact?.action && !event.announcementEvidence &&
      !['announcement','publication','release'].includes(field))) return decision('technical','coverage')
  if (investorFilingType(event) === 'revision') return decision('technical','filing-revision')
  const action = fact?.action ?? event.announcementEvidence?.type
  if (event.promotionEndsAt || event.recurringPromotion || event.editorial?.material?.promotion ||
      /prime de bienvenue|offre promotionnelle|taux boosté|offre de bonification|% brut pendant \d+ mois/i.test(event.label ?? event.title ?? ''))
    return decision('excluded','promotion')
  if (['listing','first-trading','trading'].includes(action) && !fact?.frenchImpact)
    return decision('excluded','listing-without-fr-impact')
  if (!action && technical.test(field)) return decision('technical','routine-measure')
  if (!fact && before != null && JSON.stringify(semanticValue(before)) === JSON.stringify(semanticValue(after)) &&
      !event.beforeEffectiveAt && !event.correctionOf && event.kind !== 'publication') return decision('technical','same-content')
  if (action || structural.test(field) || event.correctionOf) return decision('candidate',action || (event.correctionOf ? 'correction' : field))
  if (['announcement','publication','release','filing','index','value'].includes(field) ||
      event.changeEvidence || event.factType === 'regulatory-measure') return decision('candidate','review-publication')
  return decision('excluded','unclassified')
}

// Keep history accessible, never upgrade an archived or unqualified signal via the score.
export function editorialOutput(event) {
  if (event.backfill || event.migratedEditorial || event.parserMigration || event.radarDecision?.silent) return false
  if (['confirmed-return','official-confirmation'].includes(event.radarDecision?.transition) && classifySignal(event).reason === 'same-content') return true
  return classifySignal(event).category === 'candidate'
}

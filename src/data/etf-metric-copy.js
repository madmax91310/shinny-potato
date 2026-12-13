import { currentEvidence } from './evidence-freshness.js'
import { QUALIFIED_METRICS, UNAVAILABLE_YIELDS } from './qualified-exposure-metrics.js'
const LABELS = {
  modelOad: ['Duration ajustée des options', 'ans', 'Elle décrit la sensibilité aux taux, pas la durée pendant laquelle tu dois conserver tes parts.'],
  yieldToWorst: ['Rendement actuariel au pire', '%', 'C’est une mesure du portefeuille obligataire, pas une promesse de rendement pour tes parts.'],
  twelveMonTrlYld: ['Distributions sur les douze derniers mois', '%', 'Ce taux décrit les distributions passées ; il ne représente ni la performance totale ni les revenus futurs.'],
  priceEarnings: ['PER du portefeuille', 'fois', 'Il dépend des bénéfices retenus par l’émetteur et ne suffit pas à dire si cet ETF est bon marché.'],
}
function validSource(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return false
  try {
    const url = new URL(value)
    return Boolean(url.hostname && !url.username && !url.password)
  } catch {
    return false
  }
}
export function metricCopy(isin, now = new Date()) {
  const metrics = QUALIFIED_METRICS[isin] ?? {}
  const key = Object.keys(LABELS).find(k => {
    const m = metrics[k]
    if (!m || (k === 'yieldToWorst' && UNAVAILABLE_YIELDS.includes(isin))) return false
    return Number.isFinite(m.value) && m.value >= 0 && m.unit === LABELS[k][1]
      && validSource(m.sourceUrl) && currentEvidence(m.checkedAt, m.asOf, 'etf.default', now)
      && Date.parse(m.checkedAt) - Date.parse(m.asOf) <= 45 * 86400000
  })
  if (!key) return ''
  const m=metrics[key], [label,unit,note]=LABELS[key]
  return `${label} : ${m.value.toLocaleString('fr-FR',{maximumFractionDigits:2})} ${unit} au ${m.asOf.split('-').reverse().join('/')}. ${note}`
}

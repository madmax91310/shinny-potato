import records from './automated-indices.json' with { type: 'json' }
import { latestCommonYears, observedIndexYears } from './annual-window.js'
import { normalizeEvidence } from './evidence.js'
import { getCurrentIndexFacts, buildAutomatedIndexSnapshot } from './index-facts.js'
import freshness from './freshness-policy.json' with { type: 'json' }

// These sheets have no numerical archive fallback: every displayed observation
// comes from the validated records maintained by the daily issuer workflow.
export const EDITORIAL_SHEET_DEFINITIONS = [
{"id": "msci-world-consumer-discretionary", "title": "MSCI World Consumer Discretionary", "intro": "Quand les ménages repoussent certains achats, quelles entreprises sont concernées en Bourse ? 🛍️", "takeaway": "Les achats discrétionnaires restent sensibles aux revenus et au crédit. Cet indice classique diffère des variantes filtrées de certains ETF."},
{"id": "msci-world-communication-services", "title": "MSCI World Communication Services", "intro": "Les services de communication regroupent bien plus que les opérateurs téléphoniques. Regardons les entreprises de cet indice 📡", "takeaway": "Les plateformes, les médias et les télécoms ont des modèles différents. Cet indice classique ne se confond pas avec les variantes filtrées et plafonnées des ETF."},
  { id: 'msci-world-health-care', title: 'MSCI World Health Care',
    intro: 'La santé en Bourse ne se limite pas aux laboratoires. Quelles entreprises prennent le plus de place dans cet indice mondial ? 🏥',
    takeaway: 'Les traitements, équipements et services de santé ont des modèles différents. Renforcer ce secteur augmente une exposition déjà présente dans le World.' },
  { id: 'msci-world-financials', title: 'MSCI World Financials',
    intro: 'Derrière la finance mondiale, il n’y a pas seulement des banques. Que contient vraiment cet indice ? 🏦',
    takeaway: 'La finance inclut aussi les assurances, les marchés de capitaux et les services financiers. Leurs actions restent sensibles à leur activité et aux conditions économiques.' },
  { id: 'msci-world-energy', title: 'MSCI World Energy',
    intro: 'Acheter des actions du secteur énergie, ce n’est pas acheter directement du pétrole. Voici les entreprises derrière cet indice mondial ⚡',
    takeaway: 'Les entreprises énergétiques dépendent aussi de leurs coûts, de leurs investissements et de leurs marges. Leur performance ne reproduit pas celle du pétrole.' },
 {id:'world-islamic',title:'MSCI World Islamic',intro:'Un indice mondial peut changer de visage avec des critères sectoriels et financiers différents 👇',takeaway:'Les critères de finance islamique changent les entreprises retenues et les poids sectoriels. La sélection reste exposée au risque actions.'},
  {id:'msci-world-materials',title:'MSCI World Materials',intro:'Les entreprises de matériaux ne se résument pas aux mines. Que contient ce secteur mondial ? 🪨',takeaway:'Les matériaux regroupent notamment chimie, métaux et matériaux de construction. Les actions de ces entreprises ne suivent pas directement le prix des matières premières.'},
  {id:'msci-world-utilities',title:'MSCI World Utilities',intro:'Électricité, gaz et eau : quelles sociétés retrouves-tu derrière les services publics mondiaux ? 💡',takeaway:'Les services publics restent exposés aux taux, à la réglementation et aux investissements. Ce secteur actions ne garantit pas la stabilité du capital.'},
  { id: 'msci-world-industrials', title: 'MSCI World Industrials', takeaway: 'L’industrie regroupe plusieurs activités. Ajouter cette exposition renforce un secteur déjà présent dans le World.' },
  { id: 'msci-world-consumer-staples', title: 'MSCI World Consumer Staples', takeaway: 'La consommation de base reste exposée aux coûts et aux volumes. Cet indice classique diffère des variantes filtrées et plafonnées de certains ETF.' },
  { id: 'msci-em-imi', title: 'MSCI Emerging Markets IMI',
    takeaway: 'IMI ajoute les petites capitalisations aux émergents classiques. Les plus grandes entreprises peuvent toutefois garder beaucoup de poids.' },
  { id: 'ftse-all-world-high-dividend-yield', title: 'FTSE All-World High Dividend Yield',
    takeaway: 'Le filtre de dividendes change la sélection du All-World. Un dividende élevé ne garantit ni un revenu stable ni une meilleure performance.' },
  { id: 'sp-global-dividend-aristocrats', title: 'S&P Global Dividend Aristocrats Quality Income',
    takeaway: 'La sélection associe dividendes et qualité financière. Ces critères ne protègent pas le capital et les dividendes peuvent diminuer.' },
  { id: 'msci-world-growth', title: 'MSCI World Growth',
    takeaway: 'Growth décrit un filtre de sélection, sans promettre une hausse des cours. Ce panier peut évoluer différemment du World classique.' },
  { id: 'sp500-equal-weight', title: 'S&P 500 Equal Weight' },
  { id: 'world-ex-usa', title: 'MSCI World ex USA' },
  { id: 'msci-world-minimum-volatility-usd', title: 'World Minimum Volatility (USD)' },
  { id: 'msci-world-sector-neutral-quality', title: 'World Sector Neutral Quality' },
  { id: 'msci-world-enhanced-value', title: 'World Enhanced Value' },
]

// A record is complete when composition, returns and both dated, hashed sources are present.
export function completeAutomatedFacts({ facts, returns } = {}) {
  return Boolean(facts?.asOf && Number.isInteger(facts.constituents) && facts.constituents > 0 &&
    ['countries', 'sectors', 'holdings'].every(field => facts[field]?.length &&
      facts[field].every(([label, value]) => label && Number.isFinite(value) && value >= 0 && value <= 100)) &&
    returns?.asOf && ['NET', 'GROSS', 'TOTAL'].includes(returns.variant) &&
    returns.performance?.kind === 'indice' && /dividendes.*réinvestis/.test(returns.performance.detail) &&
    [facts.source, returns.source].every(source => source?.url?.startsWith('https://') && source.checkedAt && /^[a-f0-9]{64}$/.test(source.sha256)))
}
export function completeAutomatedRecord(record, now = new Date()) {
  return completeAutomatedFacts(record) && latestCommonYears([observedIndexYears(record.returns, now)], { length: 5, now }).length === 5
}
export function factsForIndexSheet(id, record, now = new Date()) {
  if (completeAutomatedFacts(record)) return record.facts
  // Russell's monthly facts have no top ten. A coherent, explicitly dated
  // quarterly snapshot may serve this format; never mix its weights with the
  // more recent monthly sectors, or treat it as identified complete holdings.
  const facts = record?.quarterlyFacts
  if (id !== 'russell-1000' || facts?.index !== 'Russell 1000' || facts?.collectionBasis !== 'same-date-exact-index-quarter' ||
      !completeAutomatedFacts({ facts, returns: record?.returns }) ||
      !/^\d{4}-(?:03-31|06-30|09-30|12-31)$/.test(facts.asOf) ||
      facts.holdingsSource?.asOf !== facts.asOf ||
      facts.source?.url !== `https://research.ftserussell.com/Analytics/FactSheets/Home/DownloadSingleIssueByDate?IssueName=US1000USD&IssueDate=${facts.asOf.replaceAll('-','')}&IsManual=id` ||
      facts.holdingsSource?.url !== 'https://research.ftserussell.com/analytics/factsheets/Home/DownloadConstituentsWeights/?indexdetails=US1000' ||
      !/^[a-f0-9]{64}$/.test(facts.holdingsSource?.sha256 ?? '') || !facts.holdingsSource?.checkedAt) return null
  const total = facts.countries.reduce((sum,[,weight])=>sum+weight,0)
  if (facts.countryRowsCount !== facts.constituents || !Number.isFinite(facts.publishedMembershipWeightPct) ||
      !Number.isFinite(facts.weightRemainderPct) || Math.abs(total-facts.publishedMembershipWeightPct)>1e-8 ||
      Math.abs(100-total-facts.weightRemainderPct)>1e-8) return null
  // The quarterly source's existing 180-day window does not renew a failed
  // control. Keep the common index source-check policy for both documents.
  if (![facts.source,facts.holdingsSource].every(source=>{
    const checked=Date.parse(source.checkedAt),days=(now.getTime()-checked)/86400000
    return Number.isFinite(days)&&days>=0&&days<=freshness.fields['index.facts'].checkDays
  })) return null
  const age = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.parse(facts.asOf)) / 86400000
  return age >= 0 && age <= 180 ? facts : null
}
export const AUTOMATED_SHEET_DEFINITIONS = EDITORIAL_SHEET_DEFINITIONS
// Complete records that neither an editorial definition nor an archive sheet covers get a sheet
// titled by the canonical index name (18/10/2026); the caller passes the ids it already covers.
// A derived sheet also needs the registry's index scope (markets): without it the sheet is not built.
export function derivedSheetDefinitions(coveredIds, observations = records, now = new Date()) {
  return Object.entries(observations).filter(([id, record]) => {
    const facts = factsForIndexSheet(id, record, now)
    return !coveredIds.includes(id) && facts && completeAutomatedRecord({ facts, returns: record.returns }, now) && typeof getCurrentIndexFacts(id, facts.asOf)?.markets === 'string'
  }).sort(([a], [b]) => a.localeCompare(b)).map(([id, record]) => ({ id, title: getCurrentIndexFacts(id, factsForIndexSheet(id, record, now).asOf).index ?? id, derived: true }))
}

export function buildAutomatedIndexSheets(observations = records, now = new Date(), definitions = AUTOMATED_SHEET_DEFINITIONS) {
  return definitions.map(definition => {
    const record = observations[definition.id] ?? {}
    const facts = factsForIndexSheet(definition.id, record, now)
    const { returns } = record
    if (!completeAutomatedFacts({ facts, returns })) throw new Error(`Données automatisées complètes exigées : ${definition.id}`)
    const years = latestCommonYears([observedIndexYears(returns, now)], { length: 5, now })
    if (years.length !== 5) throw new Error(`Cinq années complètes exigées : ${definition.id}`)
    const values = returns.values.filter(([year]) => years.includes(year)).sort((a, b) => b[0] - a[0])
    const snapshot = new Date(`${facts.asOf}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    const canonical = getCurrentIndexFacts(definition.id, records[definition.id].facts.asOf)
    const indexFacts = observations === records && facts === record.facts ? canonical : {
      ...buildAutomatedIndexSnapshot(facts, canonical), snapshot,
      metadata: normalizeEvidence({ ...facts.source, asOf: facts.asOf, scope: definition.title, method: 'Composition officielle automatisée' }) }
    const { constituents, markets, marketCap, countries, sectors, holdings, topWeight } = indexFacts
    return { ...definition, index: indexFacts.index, indexFacts, snapshot: indexFacts.snapshot,
      constituents, markets, marketCap, countries, sectors, holdings, topWeight,
      source: [facts.source, ...(facts.holdingsSource ? [facts.holdingsSource] : []), returns.source], returns: values,
      performance: { kind: 'indice', detail: returns.performance.detail, date: returns.performance.date },
    }
  })
}

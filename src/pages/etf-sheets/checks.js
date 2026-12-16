import { currentEvidence } from '../../data/evidence-freshness.js'
import { getInstrumentFacts } from '../../data/instrument-facts.js'
import { ETF_PUBLICATION_DATA } from './records.js'

export function sheetChecks(etf, listing, model, now, data = ETF_PUBLICATION_DATA[etf.isin], facts = getInstrumentFacts(etf.isin)) {
  const checks = []
  const place = data?.listings?.find(x => x.mic === listing?.mic && x.ticker === listing?.ticker && x.currency === listing?.currency)
  const dateOf = day => /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= now.toISOString().slice(0,10) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day) ? day : null
  if (model.blocked) {
    const day = model.blockField === 'Cotation' ? place?.checkedAt :
      model.blockField === 'Rendements' ? model.periodDate : data?.checkedAt
    return [{output:'Texte et PNG', field:model.blockField, reason:model.blocked, blocked:true,
      date:dateOf(day), url:etf.source}]
  }
  function check(output, field, observation, policy='etf.characteristic') {
    const date = dateOf(observation?.checkedAt)
    if (!currentEvidence(date, observation?.asOf ?? date, policy, now))
      checks.push({output, field, date, url:observation?.sourceUrl || observation?.url || observation?.source || etf.source,
        reason:date ? 'Preuve à renouveler' : 'Contrôle absent ou non daté'})
  }
  check('Texte et PNG','Frais',data,'etf.ter')
  check('Texte et PNG','Cotation',place)
  if (model.long.includes('PEA : ')) check('Texte','PEA',data.pea)
  if (model.long.includes('🔄 ')) check('Texte','Revenus',facts.automatedFields?.distribution ?? facts.characteristicsSource)
  if (model.long.includes('💱 Couverture de change')) check('Texte','Couverture de change',facts.automatedFields?.currencyHedge ?? facts.characteristicsSource)
  if (model.period.method.includes('cours ajustés')) checks.push({output:'PNG', field:'Rendements',
    reason:'Cours ajustés, distincts de la valeur liquidative', date:model.period.checkedAt, url:etf.source})
  if (model.entries.some(r => /^\d{4}$/.test(r.label)) && model.reservations.some(r=>r.includes('Vérification du calendrier')))
    checks.push({output:'Texte',field:'Performances annuelles',reason:'Calendrier à reconfirmer',date:dateOf(data.performance?.checkedAt),url:etf.source})
  return checks
}

import { currentEvidence } from '../../data/evidence-freshness.js'
import { qualifiedNativeIndexComposition } from '../../data/native-index-composition.js'
import { EXPOSURE_MAX_AGE_DAYS } from './exposure.js'
import { completeEquitySleeve, holdingsReconciliationDetails } from '../../data/holdings-reconciliation.js'

const securityId = value => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(value || '')
export function qualifyHoldings(h, line, reference, now = new Date()) {
  const reasons = []
  const today = Date.parse(new Date(now).toISOString().slice(0,10)), stamp = Date.parse(h?.asOf)
  const age = (today-stamp)/86400000
  if (!h) return {valid:false, complete:false, reasons:['Composition absente.']}
  if (line.isin !== reference?.isin) reasons.push('Le support confirmé ne correspond pas à la référence.')
  if (h.subjectIsin && h.subjectIsin !== line.isin) reasons.push('La composition appartient à une autre part.')
  // A fresh fund allocation cannot renew the oldest child proof.
  if (h.scope === 'equity-lookthrough') {
    if (h.parentPortfolioEvidence?.subjectIsin !== line.isin) reasons.push('Part du fonds parent non qualifiée.')
    const checked = typeof h.checkedAt === 'string' ? h.checkedAt.slice(0,10) : null
    if (!currentEvidence(checked, h.asOf, 'etf.default', new Date(now))) reasons.push('Preuve de composition détaillée périmée ou absente.')
  }
  if (!h.sourceUrl) reasons.push('Source de composition absente.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.asOf || '') || !Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0,10) !== h.asOf) reasons.push('Date de composition invalide.')
  else if (age < 0) reasons.push('Date de composition future.')
  else if (age > EXPOSURE_MAX_AGE_DAYS) reasons.push('Composition périmée.')
  if (!['fund','index','equity'].includes(h.basis)) reasons.push('Périmètre de composition non qualifié.')
  // A Fund ranking can exhaust the ranked equities without proving their NAV
  // denominator or the omitted cash. This also applies to retained old reports.
  const rankingOnly = h.weightBasis === 'issuer-fund-ranking-unqualified-nav-denominator' || (h.coverageProof?.rankClassificationID === 1 && h.coverageProof?.rankClassification === 'Fund')
  if (rankingOnly && !holdingsReconciliationDetails(h)) {
    reasons.push('Poids du classement émetteur : dénominateur NAV et liquidités excluses non qualifiés.')
    const unavailableNative = h.accessAttempts?.find(a=>{
      try { const u=new URL(a.sourceUrl);return a.status==='unavailable'&&u.hostname==='www.wisdomtree.com'&&/^\/api\/fund-holdings\/\d+$/.test(u.pathname) } catch {return false}
    })
    if(unavailableNative) {
      const http=/HTTP(?:\s*Error)?\s*(\d{3})/.exec(String(unavailableNative.error||''))
      reasons.push('Collecte du livre natif indisponible'+(http?' (HTTP '+http[1]+').':'.'))
    }
  }
  if ((h.synthetic || reference?.synthetic) && h.basis === 'fund') reasons.push('Panier de substitution exclu de l’exposition économique.')
  if (h.basis === 'index' && h.complete === true && !qualifiedNativeIndexComposition(h,line.isin,now)) reasons.push('Composition intégrale d’indice non qualifiée pour cette part.')
  const validRows = Array.isArray(h.rows) && h.rows.length > 0 && h.rows.every(row => Number.isFinite(row.weightPct) && row.weightPct >= 0 && row.weightPct <= 100)
  if (!validRows) reasons.push('Positions absentes ou poids invalides.')
  const sourceCoverage = validRows ? h.rows.reduce((sum,row)=>sum+row.weightPct,0) : null
  if (sourceCoverage > 100.5) reasons.push('Poids actions bruts incompatibles avec le périmètre net ; aucune renormalisation.')
  if (reasons.length) return {valid:false,complete:false,reasons,sourceCoverage}
  const weights = new Map()
  for (const row of h.rows) if(securityId(row.isin)) weights.set(row.isin,(weights.get(row.isin)||0)+row.weightPct)
  if ([...weights.values()].some(weight=>weight>100)) return {valid:false,complete:false,reasons:['Poids cumulé d’un même ISIN supérieur à 100 %.'],sourceCoverage}
  const identifiedCoverage = [...weights.values()].reduce((sum,weight)=>sum+weight,0)
  const unidentifiedCoverage = h.rows.filter(row=>!securityId(row.isin)).reduce((sum,row)=>sum+row.weightPct,0)
  if (h.complete !== true || h.approximation === true) reasons.push('Liste partielle ; seules les positions publiées sont comparées.')
  if (h.rows.some(row=>!securityId(row.isin))) reasons.push('Certaines positions n’ont pas d’identifiant qualifié.')
  if (sourceCoverage < 99.5 && !completeEquitySleeve(h,line.isin)) reasons.push('Le poids couvert est insuffisant pour une comparaison intégrale.')
  if (sourceCoverage > 100.00001) reasons.push('La somme des poids publiés dépasse 100 % ; aucun taux intégral calculé.')
  return {valid:true,complete:reasons.length===0,reasons,sourceCoverage,identifiedCoverage,unidentifiedCoverage,residualWeight:100-sourceCoverage}
}

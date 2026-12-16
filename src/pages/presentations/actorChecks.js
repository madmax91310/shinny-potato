import { currentEvidence } from '../../data/evidence-freshness.js'

export function actorCheck(record, text, now = new Date()) {
  const { fields, id } = record.selectedOffer
  const activity = record.activity
  if (record.id === 'tudigo') {
    const stale = !currentEvidence(activity?.checkedAt, activity?.checkedAt, 'product.default', now)
    const dated = activity && text.includes(activity.checkedAt.split('-').reverse().join('/'))
    const outdated = /accès (?:ne sont pas encore|fermés)|pas encore ouverts/i.test(text)
    const transient = /migration|accès/i.test(text)
    if (stale || outdated || (transient && (!dated || !text.includes(activity.notice))))
      return {blocked:outdated || transient, reason:'Vérifier séparément les accès Run Off et la migration dans l’avis daté.', source:activity ?? fields.exit}
  }
  if (record.id === 'hectarea') {
    const legacy = /8\s*(?:à|[-–—])\s*12\s*%|montant non chiffré sur la page/i.test(text)
    const stale = ![fields.fees, fields.exit].every(f => currentEvidence(f.checkedAt, f.checkedAt, 'product.default', now))
    const image = record.highlights.some(row => /loyers\s*\/\s*gain|8\s*[-–—à]\s*12\s*%/i.test(row.join(' ')))
    if (legacy || stale || image)
      return {blocked:legacy || stale, imageBlocked:image || stale, reason:'Contrôler les commissions sur fermages et sur gain, puis le retrait sous 50 €.', source:fields.fees}
  }
  if (record.id === 'france-valley' && id === 'gfi-patrimoine')
    return {blocked:/\d[\d\s,.]*\s*(?:€|%|ans?|mois)|sortie|retrait|marché secondaire|remboursement|gratuit/i.test(text),
      reason:'Conditions du GFI Patrimoine omises. DIC du 20/04/2026 inaccessible le 16/12/2026. Demander le DIC à jour de FR001400NIQ1.', source:fields.exit, url:fields.fees.sourceUrl}
  return null
}

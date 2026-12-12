import { monetaryStatus } from './publication.js'

// A snapshot can remain consultable without being eligible for distribution.
export function publicationIssue(p) {
  if (!p) return 'Relevé absent.'
  if (p.kind === 'model') return null
  const s = p.snapshot
  if (p.problem || monetaryStatus(s)) return p.problem || monetaryStatus(s)
  if (s.coverReconciliation || s.reconciliationDifference || s.reportedCoverTotal !== s.declaredTotal)
    return 'Publication suspendue · la couverture SEC et les positions ne concordent pas.'
  if (
    !p.identity.declaringCik ||
    !s.sourceDocuments.every((u) => u.includes('/data/' + Number(p.identity.declaringCik) + '/'))
  )
    return 'Déclarant à vérifier.'
  let total = 0,
    count = 0
  const ids = new Map()
  for (const r of s.holdings) {
    if (
      !r.sourceRows?.length ||
      r.sourceRows.reduce((v, a) => v + a.value, 0) !== r.value ||
      !Number.isFinite(r.weight)
    )
      return 'Lignes sources incomplètes.'
    count += r.sourceRows.length
    if (!r.putCall) {
      if (ids.has(r.cusip)) return 'Classe de titre à vérifier.'
      ids.set(r.cusip, r)
    }
    total += r.value
  }
  if (
    total !== s.declaredTotal ||
    count !== s.originalRowCount ||
    ids.size !== p.holdings.length ||
    !p.total ||
    p.total !== p.holdings.reduce((a, r) => a + r.value, 0)
  )
    return 'Relevé à réconcilier.'
  for (const r of p.holdings) {
    const a = ids.get(r.cusip)
    if (
      !a ||
      r.putCall ||
      a.value !== r.value ||
      r.shareClass !== a.shareClass ||
      a.issuerName !== r.issuerName
    )
      return 'Détail incohérent.'
    ids.delete(r.cusip)
  }
  return null
}

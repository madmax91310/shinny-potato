// Exclude rendering options, approval flags and storage identifiers.
export function publicationBasis(p) {
  return {
    présentation: JSON.stringify([p.name,p.age,p.emoji,p.job,p.income,!!p.variable,p.location]),
    périmètre: JSON.stringify([p.scope,!!p.imageOnly]),
    placements: JSON.stringify(p.lines.map(l=>[l.asset,l.isin,l.label,l.emoji])),
    pondérations: JSON.stringify(p.lines.map(l=>l.weight)),
    versements: JSON.stringify(p.lines.map(l=>l.amount)),
  }
}

export function changedFields(basis, reviewed) {
  if (!reviewed) return ['texte restauré']
  return Object.keys(basis).filter(key=>reviewed[key]!==basis[key])
}

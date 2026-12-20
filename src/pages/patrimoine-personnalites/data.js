export const categories = ['Responsables politiques','Entrepreneurs','Sportifs','Artistes','Créateurs de contenu']
export const qualities = ['Déclaration','Information financière','Estimation']
export const types = ['Immobilier','Placements','Liquidités','Titres','Parts de sociétés','Autres biens','Dettes']

import positions from './positions.json' with {type:'json'}

// SEC EDGAR, contrôle du 20/12/2026. Pièces et empreintes par observation.
// La colonne 5 porte déjà sur le bloc déclaré, aucune fraction du capital à appliquer.
export const policy = 'https://www.sec.gov/about/webmaster-frequently-asked-questions'
export const catalog = positions.map(x=>({
  ...x, category:categories[1], quality:qualities[1],
  version:x.form.sha256.slice(0,8)+'-'+x.quote.sha256.slice(0,8),
  periods:[{date:x.date,scope:x.form.direction==='D'?'En direct':'Via un trust'}]
}))

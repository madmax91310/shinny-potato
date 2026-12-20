import political from './politique.json' with {type:'json'}
import directors from './dirigeants.json' with {type:'json'}
import france from './france.json' with {type:'json'}
import positions from './positions.json' with {type:'json'}
import declarations from './declarations.json' with {type:'json'}

export const categories = ['Responsables politiques','Entrepreneurs','Familles et holdings']
export const qualities = ['Déclaration','Information financière','Estimation']
export const types = ['Immobilier','Placements','Liquidités','Titres','Parts de sociétés','Autres biens','Dettes']

// TSE, CC BY. Le jour du scrutin identifie le millésime, pas la date de valorisation.
export const presidential = declarations.map(x=>({
  ...x, category:categories[0], quality:qualities[0], version:x.generated,
  url:'https://dadosabertos.tse.jus.br/dataset/candidatos-'+x.date.slice(0,4),
  periods:[{date:x.date,scope:'Biens déclarés'}]
}))

// SEC EDGAR, contrôle du 20/12/2026. Pièces et empreintes par observation.
export const policy = 'https://www.sec.gov/about/webmaster-frequently-asked-questions'
export const securities = positions.map(x=>({
  ...x, category:categories[1], quality:qualities[1],
  version:x.form.sha256.slice(0,8)+'-'+x.quote.sha256.slice(0,8),
  periods:[{date:x.date,scope:x.form.note?'Bloc déclaré':'En direct'}]
}))

export const families=france.map(x=>({
  ...x, category:categories[2], quality:qualities[1], version:x.sha256.slice(0,12),
  periods:[{date:x.date,scope:'Actions ordinaires'}]
}))
export const archives=[...families,...securities,...presidential]

export const groups=['Politique française','Dirigeants français','Dirigeants internationaux']
export const openData='https://www.data.gouv.fr/api/1/datasets/5979b06088ee380e9896013c/'
export const politicians=political.map(x=>({
  ...x,category:groups[0],quality:qualities[0],collected:'2026-12-20',currency:'EUR',
  date:x.reports.at(-1).date,version:x.reports.map(r=>r.ref).join('-'),
  periods:x.reports.map(r=>({date:r.date,scope:x.title}))
}))
export const managers=directors.map(x=>({
  ...x,category:x.country==='FR'?groups[1]:groups[2],quality:qualities[1],
  version:x.sha256.slice(0,12),periods:[{date:x.date,scope:x.company}]
}))
export const catalog=[...politicians,...managers]
export const rotation=catalog.filter(d=>!d.suspension)

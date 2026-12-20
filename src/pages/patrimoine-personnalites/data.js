import positions from './positions.json' with {type:'json'}
import declarations from './declarations.json' with {type:'json'}

export const categories = ['Responsables politiques','Entrepreneurs','Célébrités et familles']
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
export const catalog=[...presidential,...securities]

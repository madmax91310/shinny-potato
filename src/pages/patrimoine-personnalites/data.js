export const categories = ['Responsables politiques','Entrepreneurs','Sportifs','Artistes','Créateurs de contenu']
export const qualities = ['Déclaration','Information financière','Estimation']
export const types = ['Immobilier','Placements','Liquidités','Titres','Parts de sociétés','Autres biens','Dettes']
const dates = ['2019-06-30','2024-06-30']
const source = (id, method, limit) => ({
  id, demo:true, method, limit, organization:'La Revue fictive', url:null,
  version:'1', published:'2024-07-01', collected:'2024-07-02', currency:'EUR'
})
const mandate = source('A','Valeurs déclarées en euros','Les deux bilans ne permettent pas d’expliquer l’écart.')
export const samples = [
  {...mandate, name:'Camille de Belle-Rivière', category:categories[0], quality:qualities[0],
    periods:dates.map((date,i)=>({
      date,scope:'Individuel', assetsComplete:true, debtsComplete:true,
      rows:['Immobilier','Liquidités','Dettes'].map((type,j)=>({
        type,key:type, fraction:1, amount:[[320000,45000,105000],[360000,65000,55000]][i][j]
      }))
    }))},
  {...source('B','Quantité × cours de clôture','Les autres actifs et les dettes restent inconnus.'),
    name:'Lou Valdazur',category:categories[1],quality:qualities[1],
    periods:[{date:'2024-06-28',scope:'Individuel',rows:[
      {type:'Titres',key:'Ateliers du Ponant',quantity:25000000,totalShares:200000000,
        price:49.38,priceDate:'2024-06-28',fx:1,quoteCurrency:'EUR',fraction:0.125}
    ]}]},
  {...source('C','Comparaison de ventes d’œuvres','La part individuelle est inconnue.'),
    name:'Léonie des Brumes',category:categories[3],quality:qualities[2],
    periods:[{date:'2024-06-30',scope:'Familial',rows:[
      {type:'Autres biens',key:'Collection familiale',fraction:1,low:1200000,high:1800000}
    ]}]}
]

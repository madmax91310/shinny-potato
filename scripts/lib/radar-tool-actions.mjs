import { ETFS } from '../../src/data/etf-cards.js'
import reviewed from '../../src/data/etf-presentation-reviewed-ids.json' with {type:'json'}
import { publicationMaterial } from '../../src/lib/radar-material.js'
import { reliability } from '../../src/lib/radar-editorial.js'

const cards=new Map(ETFS.filter(e=>reviewed.includes(e.id)&&e.isin&&e.ter&&e.name).map(e=>[e.isin,e]))
export function radarToolActions(event,now=Date.now()) {
  const material=publicationMaterial(event,now),actions=[]
  if(material.status!=='sufficient'||!reliability(event,now).usable)return actions
  const isins=[event.entity,...(event.products??[]).map(p=>p.isin)].filter(isin=>cards.has(isin))
  if(event.family==='etf'&&new Set(isins).size===1){
    const isin=isins[0],card=cards.get(isin)
    actions.push({kind:'etf-sheet',to:`/fiches-etf?isin=${isin}`,label:`Consulter la fiche ${card.name}`,note:'Fiche existante et revue du catalogue ; l’annonce n’a pas modifié ses données. Contrôler les dates avant export.',stage:'qualified-catalogue'})
  }
  return actions.slice(0,2)
}

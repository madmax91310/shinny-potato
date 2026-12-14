import { PEA_REVIEWS_BY_ISIN } from '../../data/instrument-pea.js'
import { PORTFOLIO_EXPOSURES } from '../../data/portfolio-exposure-data.js'
import { getAsset } from '../../data/portfolio-assets.js'
import { hasCompleteAutomaticWindow } from './performance.js'

const world='msci_world_amundi_pea', europe='europe_pea_amundi', emerging='em_pea_amundi', japan='topix_pea_hedged'
const broad='msci_world_ishares', aggregate='oblig_global_agg_eur_hedged', short='oblig_0_1_ishares'
const choices={
  pea:[[world,europe],[world,emerging],[world,japan],[world,europe,emerging],[world,europe,japan],[world,emerging,japan]],
  minimaliste:[[broad,aggregate],[broad,short],[broad,'msci_em'],['msci_acwi_ishares',short],['msci_acwi_ishares',aggregate],[broad,'msci_em',short]],
  moindre_us:[['msci_world',europe],['msci_world',japan],['msci_world',emerging],['msci_world',europe,japan],['msci_world',europe,emerging],['msci_world',japan,emerging]],
}
const labels={pea:'Le 100 % PEA',minimaliste:'Le minimaliste',moindre_us:'Moins dépendant des États-Unis'}
const recent=(date,now)=> {
  const age=now-Date.parse(date)
  return age>=0 && age<31*86400000
}
export function eligible(row,now=Date.now()){
  const review=PEA_REVIEWS_BY_ISIN[row.isin]
  return !!(review?.eligible===true && review.sourceUrl && review.sha256 && recent(review.checkedAt,now) && row.isin===getAsset(row.id)?.isin)
}

// Count only explicitly identified non-US markets. Assign every residual to the US.
const markets=new Set('Japan|United Kingdom|Canada|Switzerland|France|Germany|Australia|Netherlands|Spain|Sweden|Italy|Hong Kong|Denmark|Singapore|Belgium|Israel|Finland|Norway|Ireland|Austria|Portugal|New Zealand|Taiwan|China|South Korea|India|Brazil|South Africa|Saudi Arabia|Mexico|UAE|Poland|Malaysia|Thailand|Greece|Kuwait|Qatar|Chile|Indonesia|Peru|Turkey|Hungary|Philippines|Colombia|Czech Republic'.split('|'))
export function americanShare(selection,now=Date.now()){
  const countries=id=>PORTFOLIO_EXPOSURES[getAsset(id)?.isin]?.countries
  const ref=countries('msci_world')
  const valid=c=>c?.provider==='Amundi' && c.basis==='index' && c.asOf===ref?.asOf && recent(c.asOf,now) &&
    c.rows?.length && new Set(c.rows.map(r=>r.name)).size===c.rows.length &&
    c.rows.every(r=>Number.isFinite(r.weightPct)&&r.weightPct>=0) &&
    Math.abs(c.rows.reduce((s,r)=>s+r.weightPct,0)-100)<0.01
  if(!valid(ref))return null
  const benchmark=ref.rows.find(r=>r.name==='United States')?.weightPct
  let upper=0
  for(const row of selection){
    if(!['msci_world',world,europe,japan,emerging].includes(row.id))return null
    const c=countries(row.id)
    if(!valid(c))return null
    upper+=row.pct/100*(100.01-c.rows.reduce((sum,r)=>sum+(markets.has(r.name)?r.weightPct:0),0))
  }
  if(!(benchmark-upper>=10))return null
  return {benchmark,upper,date:ref.asOf}
}

export function profileNote({profileId,selection,mode}){
  if(mode!=='auto')return ''
  if(profileId==='moindre_us'){
    const s=americanShare(selection)
    if(!s)return 'Réduction américaine non vérifiable.'
    const pct=v=>v.toLocaleString('fr-FR',{maximumFractionDigits:2})+' %'
    return `Part américaine des actions au ${s.date} selon les indices suivis (Amundi) : au plus ${pct(Math.ceil(s.upper*100)/100)}, contre ${pct(s.benchmark)} pour le MSCI World. Objectif de réduction d’au moins 10 points. Les poids par pays sont pondérés par ligne et tout solde est attribué aux États-Unis par prudence.`
  }
  if(profileId==='pea')return selection.every(r=>eligible(r))?`PEA : éligibilité des parts contrôlée entre le ${selection.map(r=>PEA_REVIEWS_BY_ISIN[r.isin].checkedAt).sort()[0]} et le ${selection.map(r=>PEA_REVIEWS_BY_ISIN[r.isin].checkedAt).sort().at(-1)}. Ce cadre fiscal ne protège pas des baisses.`:'Éligibilité à revérifier.'
  if(profileId==='minimaliste')return 'Deux ou trois ETF suffisent ici pour séparer les grandes composantes du portefeuille. Chaque ligne conserve un rôle distinct.'
  return ''
}

export function focusedValid(id,rows){
  if(!Object.hasOwn(choices,id))return true
  if(id==='pea')return rows.every(r=>eligible(r))
  if(id==='moindre_us')return !!americanShare(rows)
  return choices.minimaliste.some(ids=>ids.length===rows.length && ids.every((id,i)=>rows[i].id===id))
}
export function focusedRecipes(id){
  if(!Object.hasOwn(choices,id))return null
  return choices[id].map((ids,index)=>{
    const weights=ids.length===2?[65,35]:[55,25,20]
    const assets=ids.map((id,i)=>({id,pct:weights[i],minPct:Math.max(5,weights[i]-25),maxPct:weights[i]+25}))
    return {id:id+'-'+index,label:ids.map(id=>getAsset(id).name).join(' + '),assets}
  }).filter(recipe=>{
    const rows=recipe.assets.map(r=>({...getAsset(r.id),pct:r.pct}))
    return rows.every(hasCompleteAutomaticWindow) && focusedValid(id,rows)
  })
}
export const focusedProfiles=Object.entries(labels).map(([id,label])=>{
  const [base]=focusedRecipes(id)
  return {id,label,focused:true,riskCombos:base?{dynamique:base}:{}}
})

import {positiveSecurities,publicationCheck} from './publication-policy.js'
import { isManualLine, outsideClassification } from './placements.js'
import { countryName } from './country.js'
import { frenchCharacteristic } from '../../data/french-characteristics.js'
export const EXPOSURE_MAX_AGE_DAYS=93
export const EXPOSURE_MAX_SPREAD_DAYS=45
// Points of portfolio. Below 1/1000 of a six-decimal source unit.
export const MIN_VISIBLE_MISSING_EXPOSURE=1e-9
const cleanDelta=n=>Math.abs(n)<MIN_VISIBLE_MISSING_EXPOSURE?0:n
export const sourceAggregate=name=>/^(autres?|others?|other\/cash|cash & others|liquidités et autres)$/i.test(name)

const day=86400000
const aliases={'korea':'Corée du Sud','korea, republic of':'Corée du Sud','republic of korea':'Corée du Sud','etats-unis':'États-Unis','communication':'Communication','unassigned':'Non classé','basic materials':'Matériaux','consumer defensive':'Consommation de base','consumer cyclical':'Consommation cyclique','financial services':'Services financiers'}
const nameOf = name => Object.hasOwn(aliases,name.toLowerCase())?aliases[name.toLowerCase()]:frenchCharacteristic(name)
function validRow(row){
 return typeof row?.name==='string'&&row.name.trim()&&
  (row.label==null||(typeof row.label==='string'&&row.label.trim()))&&
  Number.isFinite(row.weightPct)&&row.weightPct>=0&&row.weightPct<=100
}
const neutral={gold:'Or',silver:'Argent',btc:'Bitcoin',eth:'Ethereum'}
function stamp(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return NaN
 const n=Date.parse(date+'T00:00:00Z')
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===date?n:NaN
}
// A recent, independently observed asset allocation can describe the scope
// even when the exact underlying book has expired. Never infer its contents.
function currentSleeve(r,today){
 const sleeve=r.equitySleeve
 if(!sleeve.method?.startsWith('Same-date complete parent fund-NAV')||(today-stamp(sleeve.asOf))/day<=75)return sleeve
 const a=r.assetAllocation
 const age=(today-stamp(a?.asOf))/day
 if(!Number.isFinite(age)||age<0||age>75||a.basis!=='fund'||!a.sourceUrl||!Array.isArray(a.rows)||
    a.rows.length!==3||!['Actions','Obligations','Liquidités'].every(name=>a.rows.some(x=>x?.name===name))||
    a.rows.some(x=>!Number.isFinite(x.weightPct)||x.weightPct<0)||Math.abs(a.rows.reduce((s,x)=>s+x.weightPct,0)-100)>1e-8)return {}
 return {...a,weightPct:a.rows.find(x=>x.name==='Actions').weightPct,scopeOnly:true}
}
// Approximation from recent compatible observations; each source keeps its actual date.
// This is intentionally local to DCA, not a relaxation of historical comparison rules.
export function dcaExposure(lines,references,field,now=new Date(),{synthesis=false}={}){
 const canonical=row=>{
  const label=(row.label||row.name).trim()
  return (field==='countries'&&countryName(label))||nameOf(label)
 }
 const groups=new Map(),neutralRows=[],excluded=[]
 const today=Date.parse(new Date(now).toISOString().slice(0,10)+'T00:00:00Z')
 for(let l of lines.filter(l=>l.weight>0)){
  const outside=neutral[l.asset]||((isManualLine(l)||references[l.asset]?.kind==='savings'||(l.isin||'')===(references[l.asset]?.isin||''))&&outsideClassification(l,references))
  if(outside){neutralRows.push({name:outside,weight:l.weight});continue}
  const r=isManualLine(l)?undefined:references[l.asset],o=r?.[field]
  if(r?.equitySleeve&&l.isin===r.isin){
   const sleeve=currentSleeve(r,today),age=(today-stamp(sleeve.asOf))/day
   if(Number.isFinite(age)&&age>=0&&age<=EXPOSURE_MAX_AGE_DAYS&&sleeve.sourceUrl&&Number.isFinite(sleeve.weightPct)&&sleeve.weightPct>=0&&sleeve.weightPct<=100){
    if(sleeve.scopeOnly){
     for(const row of sleeve.rows.filter(x=>x.name!=='Actions'))neutralRows.push({name:row.name+' · '+(l.label||r.name),weight:l.weight*row.weightPct/100,asOf:sleeve.asOf,sourceUrl:sleeve.sourceUrl})
     excluded.push({asset:l.asset,label:l.label,weight:l.weight*sleeve.weightPct/100,asOf:r.equitySleeve.asOf,reason:'Positions des fonds sous-jacents trop anciennes'})
     continue
    }
    neutralRows.push({name:'Obligations et liquidités · '+(l.label||r.name),weight:l.weight*(100-sleeve.weightPct)/100})
    l={...l,weight:l.weight*sleeve.weightPct/100}
   }else{excluded.push({asset:l.asset,label:l.label,weight:l.weight,reason:'Allocation actions trop ancienne ou non qualifiée'});continue}
  }
  let reason=isManualLine(l)?'Composition inconnue (placement manuel)':!l.isin?'Support non confirmé':r?.isin&&l.isin!==r.isin?'Support différent de la référence':!o?'Ventilation absente':null
  const projection=!reason&&synthesis?positiveSecurities(r,o,field):null
  if(!reason){
   const date=stamp(o.asOf),age=(today-date)/day
   if(!Number.isFinite(date)||age<0||age>EXPOSURE_MAX_AGE_DAYS)reason='Observation trop ancienne ou date invalide'
   else if(r.synthetic&&o.basis==='fund')reason='Panier de substitution exclu'
   else if(typeof o.compatibility!=='string'||!o.sourceUrl||!['fund','index','equity'].includes(o.basis)||!o.compatibility||!Array.isArray(o.rows)||!o.rows.length)reason='Méthode ou source non qualifiée'
   else if(!projection&&o.rows.some(row=>Number.isFinite(row?.weightPct)&&(row.weightPct<0||row.weightPct>100)))reason='Poids signés incompatibles avec un donut'
   else if(!(projection?.rows??o.rows).every(validRow)||new Set(o.rows.map(row=>canonical(row).toLowerCase())).size!==o.rows.length)reason='Ventilation invalide'
  }
  const sum=!reason?(projection?.gross??o.rows.reduce((s,row)=>s+row.weightPct,0)):0
  if(!reason&&(sum<=0||sum>100.5))reason='Total de ventilation invalide · '+sum+' %'
  if(reason){excluded.push({asset:l.asset,label:l.label,weight:l.weight,asOf:o?.asOf,reason});continue}
  // A published overview combines issuer labels, not supposedly identical taxonomies.
  // Strict comparisons retain their original contracts. Dates and all validity checks still apply.
  const key=synthesis?`published-${field}`:o.compatibility
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push({line:l,o,sum,projection})
 }
 const result=[]
 for(const [classification,items] of groups){
  // Cluster from the freshest observation; do not chain dates across a long interval.
  items.sort((a,b)=>b.o.asOf.localeCompare(a.o.asOf)||a.line.asset.localeCompare(b.line.asset))
  while(items.length){
   const latest=items[0].o.asOf,cluster=[]
   while(items.length&&(stamp(latest)-stamp(items[0].o.asOf))/day<=EXPOSURE_MAX_SPREAD_DAYS)cluster.push(items.shift())
   const rows=new Map(),contributions=new Map(),observations=[];let coverage=0
   for(const {line:l,o,sum,projection} of cluster){
    const delta=cleanDelta(sum-100)
    const scale=delta>0?100/sum:1 // Only source rounding excess, never fill a short table.
    coverage+=l.weight*Math.min(sum,100)/100
    for(const row of projection?.rows??o.rows){
     const name=canonical(row),weight=l.weight*row.weightPct*scale/100
     rows.set(name,(rows.get(name)||0)+weight)
     if(!contributions.has(name))contributions.set(name,[])
     contributions.get(name).push({asset:l.asset,label:l.label,weight,sourcePct:row.weightPct,withinAsset:row.weightPct*scale})
    }
    observations.push({sourceTotal:sum,scale,deficit:delta<0?-delta*l.weight/100:0,excess:delta>0?delta*l.weight/100:0,
     net:projection?.net??sum,gross:sum,adjustment:projection?.adjustment,
     issue:synthesis?publicationCheck(o,field,projection?.net??sum):'',raw:o.rows,proof:projection?o.signedProof:undefined,
     isin:l.isin,status:o.status,asset:l.asset,label:l.label,asOf:o.asOf,basis:o.basis,sourceUrl:o.sourceUrl,sourceUrls:o.sourceUrls||[o.sourceUrl],method:o.method||o.compatibility,classification:o.compatibility,weight:l.weight})
   }
   result.push({asOf:latest,oldest:cluster.at(-1).o.asOf,basis:[...new Set(observations.map(o=>o.basis))].join('+'),classification,indicative:synthesis,coverage,observations,sources:[...new Set(observations.flatMap(o=>o.sourceUrls))],rows:[...rows].map(([name,weight])=>({name,weight,contributions:contributions.get(name).sort((a,b)=>b.weight-a.weight)})).filter(r=>r.weight>0).sort((a,b)=>b.weight-a.weight)})
  }
 }
 result.sort((a,b)=>b.coverage-a.coverage||a.classification.localeCompare(b.classification)||b.asOf.localeCompare(a.asOf))
 return {total:lines.reduce((s,l)=>s+l.weight,0),groups:result,coverage:result.reduce((s,g)=>s+g.coverage,0),neutralRows,neutralWeight:neutralRows.reduce((s,r)=>s+r.weight,0),excluded}
}

// Coverage shown to the user must describe the same group as the donut.
export function exposureDisplay(exposure){
 const group=exposure.groups[0]
 const omitted=[...(exposure.excluded||[]),...exposure.groups.slice(1).flatMap(g=>(g.observations||[]).map(o=>({
  ...o,reason:g.classification===group?.classification?'Dates trop éloignées pour ce graphique':'Méthode géographique ou sectorielle différente'
 })))]
 const balance=cleanDelta((exposure.total??100)-(group?.coverage||0)-(exposure.neutralWeight||0))
 return {coverage:group?.coverage||0,missing:Math.max(0,balance),excess:Math.max(0,-balance),omitted}
}

// Portfolio overview only: published country/sector labels, with source methods retained.
// This does not assert GICS/ICB or country-of-risk/registration equivalence.
export function publishedExposure(lines,references,field,now=new Date()){
 return dcaExposure(lines,references,field,now,{synthesis:true})
}

// Display scope excludes only explicitly classified non-geographic assets.
// Missing/expired observations remain in the denominator and keep a grey slice.
export function exposureView(exposure){
 const display=exposureDisplay(exposure)
 const eligible=Math.max(0,cleanDelta((exposure.total??100)-(exposure.neutralWeight||0)))
 const group=exposure.groups[0]
 const partial=display.missing>0||group?.rows.some(r=>sourceAggregate(r.name)||r.name==='Non classé')
 const retained=group?.observations?.some(o=>o.status)
 const scale=eligible>0?100/eligible:0
 return {...display,eligible,group,excludedAssets:exposure.neutralRows||[],
  rows:(group?.rows||[]).map(row=>({...row,portfolioWeight:row.weight,weight:row.weight*scale})),
  missing:display.missing*scale,portfolioMissing:display.missing,
  scope:eligible>0?`Actifs concernés · ${Number(eligible.toFixed(2)).toLocaleString('fr-FR')} % du portefeuille${partial?' · détail partiel':''}${retained?' · données conservées':''}`:'Aucun support concerné',
 }
}

export function publicationIssue(exposure){
 const v=exposureView(exposure)
 if(!v.eligible)return 'Aucun support éligible'
 const first=v.omitted[0]||v.group?.observations.find(x=>x.issue)
 if(first)return (first.label||first.asset)+' · '+(first.reason||first.issue)
 if(!v.coverage||v.missing>.1+1e-9)return 'Couverture insuffisante'
 return ''
}

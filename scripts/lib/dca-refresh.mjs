import {publishedExposure,sourceAggregate} from '../../src/pages/dca-profiles/exposure.js'

function inspect(asset,record,field,now){
 const result=publishedExposure([{asset,isin:record.isin,weight:100}],{[asset]:record},field,now)
 const group=result.groups[0]
 if(!group)return {reason:result.excluded[0]?.reason}
 return {date:group.asOf,coverage:group.coverage,
  detail:group.rows.filter(r=>!sourceAggregate(r.name)&&r.name!=='Non classé').reduce((s,r)=>s+r.weight,0),
  count:group.rows.length}
}

// Use only the previous DCA projection of the same share and contract.
// The issuer registry and its independent publication gates remain untouched.
export function reconcileDca(records,previous,now=new Date(),report=console.warn){
 for(const [asset,current] of Object.entries(records)){
  const old=previous[asset]
  if(!current.isin||current.outsideClassification)continue
  for(const field of ['countries','sectors']){
   const next=inspect(asset,current,field,now)
   if(!old||old.isin!==current.isin||old.synthetic!==current.synthetic||old.provider!==current.provider||
      old.name!==current.name||old.equitySleeve||current.equitySleeve||old.outsideClassification)continue
   const prior=inspect(asset,old,field,now)
   if(!prior.date)continue
   const candidate=current[field],cached=old[field]
   if(candidate&&(candidate.compatibility!==cached.compatibility||candidate.basis!==cached.basis))continue
   // One point exceeds two successive source rounding allowances (0.5 each).
   // Detail churn alone is expected in a top list. Require a lost row too.
   let cause=next.reason
   if(next.date<prior.date)cause='date en recul'
   if(next.coverage<prior.coverage-1)cause='baisse de couverture'
   if(next.count<prior.count&&next.detail<prior.detail-1)cause='perte de catégories détaillées'
   const status=cause?'Dernière ventilation valide · '+cause:''
   if(status!== (cached.status||''))report([current.isin,field,status||'reprise',status?prior.date:next.date].join(' · '))
   if(status)current[field]={...cached,status}
  }
 }
 return records
}

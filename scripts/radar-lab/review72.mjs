// Exécuté par l'observateur APRÈS clôture. Aucune importation par la collecte.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const rate=(n,d)=>({n,d,ratio:d?n/d:'non mesurable'})
export function evaluate({reference,review}){
  const wanted=new Map(),seen=new Set(),proposals=new Map(),onTime=new Set()
  let duplicates=0,corrections=0
  for(const r of reference){
    if(!r.id||wanted.has(r.id))throw Error('Identité de référence ambiguë')
    wanted.set(r.id,r)
  }
  for(const row of review){
    if(!row.id)throw Error('Rapprochement manquant')
    const r=wanted.get(row.id)
    if(row.discovered)seen.add(row.id)
    if(!row.card)continue
    if(row.correction)corrections++
    else if(proposals.has(row.id))duplicates++
    if(!proposals.has(row.id)||typeof row.relevant==='boolean')proposals.set(row.id,row.relevant)
    if(r?.published?.includes('T')&&row.card.includes('T')&&Date.parse(row.card)>=Date.parse(r.published)&&
      Date.parse(row.card)<=Date.parse(r.deadline))onTime.add(row.id)
  }
  const eligible=reference.filter(r=>r.expected===true)
  const timed=eligible.filter(r=>r.published?.includes('T')&&Number.isFinite(Date.parse(r.published))&&Date.parse(r.deadline)>=Date.parse(r.published))
  const reviewed=[...proposals.values()].filter(r=>typeof r==='boolean')
  return {distinct:proposals.size,duplicates,corrections,major:eligible.filter(r=>r.major).length,
    discovery:rate(eligible.filter(r=>seen.has(r.id)).length,eligible.length),
    useful:rate(timed.filter(r=>onTime.has(r.id)).length,timed.length),
    precision:rate(reviewed.filter(Boolean).length,reviewed.length),
    unknownTime:eligible.length-timed.length,unreviewed:proposals.size-reviewed.length,
    falsePositives:reviewed.filter(r=>!r).length,missed:eligible.filter(r=>!seen.has(r.id)).map(r=>r.id),
    late:timed.filter(r=>proposals.has(r.id)&&!onTime.has(r.id)).map(r=>r.id),
    radarOnly:[...proposals.keys()].filter(k=>!wanted.has(k))}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(evaluate(JSON.parse(readFileSync(process.argv[2]))),null,2))

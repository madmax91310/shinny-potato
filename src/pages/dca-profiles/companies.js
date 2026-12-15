import { outsideClassification } from './placements.js'
import { aggregateCompanies } from '../../data/index-concentration-core.js'
import identities from '../../data/index-company-identities.json' with {type:'json'}
import { portfolioAnalytics } from './analytics.js'

export function portfolioCompanies(lines, references, holdings, now=new Date()) {
 const equityLines=lines.filter(l=>!outsideClassification(l,references))
 const groups=portfolioAnalytics(equityLines,references,holdings,now).groups.sort((a,b)=>b.coverage-a.coverage)
 const group=groups[0]
 if(!group || group.portfolioWeight>100.00001)return {rows:[],portfolioWeight:0,complete:false,coverage:0,topWeight:0}
 const rows=aggregateCompanies(group.rows.map(r=>({isin:r.isin,name:r.name,weightPct:r.weight})),identities)
 const top=rows.slice(0,10)
 return {rows:top,portfolioWeight:group.portfolioWeight,complete:group.complete,coverage:group.coverage,topWeight:top.reduce((s,r)=>s+r.weightPct,0)}
}

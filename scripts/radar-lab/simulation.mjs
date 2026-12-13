import {createHash} from 'node:crypto'
import {emptyState,qualify} from '../radar-lot2/qualifier.mjs'
import {selection,paris,version} from '../../src/pages/editorial-radar/selection.js'
import {stats,trace} from './discovery.mjs'

const day=86400000
const civil=now=>Date.parse(paris(now))
export function experiment(start) {
  return {schema:1,start:paris(start),roster:[],state:emptyState(),journal:[],days:{},stopped:true}
}
// Copie transactionnelle. Écrire un instantané seulement après un cycle complet.
export function step(previous,{now,claims=[],health={},command},signal) {
  if(previous.schema!==1)throw Error('Version de reprise inconnue')
  if(previous.ended)return previous
  const s=structuredClone(previous)
  const elapsed=(civil(now)-Date.parse(s.start))/day
  if(elapsed>=42)return {...s,stopped:true,ended:true}
  if(command!=='continue'||signal?.aborted||elapsed<0) return {...s,stopped:true}
  if(Date.parse(now)<Date.parse(s.last)) throw Error('Horloge en recul')
  s.stopped=false
  const fingerprints=new Set(s.journal.map(r=>r.id))
  for(const c of claims){
    if(signal?.aborted)return {...previous,stopped:true}
    if(Date.parse(c.detected)>Date.parse(now))throw Error('Preuve future')
    // Un retour exige une nouvelle occurrence contractuelle et une date
    // strictement postérieure. Un cache ou une réédition conserve la clé.
    const last=s.state.timeline[JSON.stringify(c.fact)]
    const material=c.confirmedReturn===true && c.occurrence && last && c.stage==='change' &&
      c.primary===true && !c.press && Date.parse(c.published)>last.date
      ? JSON.stringify([c.material,c.occurrence]) : c.material
    const id=createHash('sha256').update(JSON.stringify([version(c),c.occurrence,c.url,c.hash,c.detected,c.primary,c.press,c.france,c.conflict,c.impact,c.published,c.confirmedReturn])).digest('hex')
    if(fingerprints.has(id))continue
    fingerprints.add(id)
    const valid=typeof c.extract==='string' && createHash('sha256').update(c.extract).digest('hex')===c.hash
    const row=qualify(s.state,{...c,material,primary:c.primary===true && valid})
    s.journal.push({...row,id,trace:trace({...c,qualified:now})})
  }
  const today=paris(now)
  // Une panne ne disparaît pas du bilan après une reprise dans la journée.
  const roster=[...new Set([...s.roster,...Object.keys(health)])]
  const checks=Object.fromEntries(roster.map(source=>[source,health[source]===true]))
  s.roster=roster
  const samples={...s.days[today]?.samples,[now]:checks}
  const complete=roster.length>0 && Object.values(samples).every(sample=>
    roster.every(source=>sample[source]===true))
  const selected=selection(s.journal,now,{},complete?'complete':'partial')
  const prior=s.days[today]?.proposed??[]
  const proposed=new Map(prior.map(c=>[c.key,c]))
  for(const row of selected.cards)if(!proposed.has(row.key)){
    proposed.set(row.key,{key:row.key,fact:row.fact,level:row.level,at:now})
    row.trace=trace({...row.trace,available:now})
    s.journal.find(x=>x.id===row.id).trace=row.trace
  }
  s.days[today]={samples,complete,proposed:[...proposed.values()]}
  s.last=now
  return s
}

// Les références externes et la revue humaine ne participent jamais à la qualification.
const distribution=rows=>Object.fromEntries(['discovered','queued','started','finished','qualified','available'].map(k=>[k,stats(rows.map(r=>r.trace.delays[k]))]))
export function weekly(s,references=[],reviews={}) {
  return Array.from({length:6},(_,w)=>{
    const within=t=>Math.floor((civil(t)-Date.parse(s.start))/(7*day))===w
    const days=Object.entries(s.days).filter(([d])=>within(d)).map(([,v])=>v)
    const proposals=days.flatMap(d=>d.proposed)
    const keys=new Map(proposals.map(r=>[r.key,r]))
    const alerts=[...keys.values()].filter(r=>r.level==='Majeure')
    const expected=references.filter(r=>r.expected!==false&&within(r.published))
    const allProposals=Object.values(s.days).flatMap(d=>d.proposed)
    const missed=expected.filter(r=>!allProposals.some(p=>r.fact===p.fact && Date.parse(p.at)>=Date.parse(r.published)&&Date.parse(p.at)<=Date.parse(r.deadline)))
    const rows=s.journal.filter(r=>within(r.trace.qualified))
    const samples=days.flatMap(d=>Object.values(d.samples))
    const health=samples.flatMap(sample=>Object.values(sample))
    const bySource=Object.fromEntries(s.roster.map(name=>{
      const checks=samples.filter(sample=>Object.hasOwn(sample,name))
      return [name,{availability:[checks.filter(sample=>sample[name]).length,checks.length],
        delaysMs:distribution(rows.filter(row=>row.trace.source===name))}]
    }))
    return {week:w+1,coverage:[days.filter(d=>d.complete).length,7],
      bySource,availability:[health.filter(h=>h===true).length,health.length],
      proposed:keys.size,duplicates:proposals.length-keys.size,
      retained:[...keys.keys()].filter(k=>reviews[k]?.retained).length,
      reviewed:[...keys.keys()].filter(k=>reviews[k]).length,
      justified:[alerts.filter(a=>reviews[a.key]?.urgent===true).length,alerts.length],
      falsePositives:[...keys.keys()].filter(k=>reviews[k]?.relevant===false).length,
      neverObserved:expected.filter(r=>!s.journal.some(j=>j.fact===r.fact)).map(r=>r.fact),
      missed:missed.map(r=>r.fact),expected:expected.length,major:expected.filter(r=>r.major).length,
      delaysMs:distribution(rows)}
  })
}

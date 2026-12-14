import {buildAssetFieldReport, etfFreshnessKey, freshness} from './report-asset-fields.mjs'
import {resolveAnniversaryLevel} from '../src/data/anniversary-levels.js'
import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const day = 86400000
const read = name => JSON.parse(readFileSync('src/data/'+name+'.json'))
const critical = new Set([...read('global-equities').map(x=>x.id),'etfLU1737652823Nav','etfCH0454664001Nav'])
const publication = 'update-publication-observations'
const families = ['anniversary-levels','non-bond-levels']
// Discover the real capture steps, independently of field-to-source attribution.
export const captureWorkflows = readdirSync('.github/workflows')
  .filter(name=>name.endsWith('.yml') && /^ +run: python3 scripts\/financial_candidates\.py [a-z-]+ *$/m
    .test(readFileSync('.github/workflows/'+name,'utf8')))
  .map(name=>name.slice(0,-4)).sort()
const workflows = [...new Set([publication,'update-non-bond-expansion',...captureWorkflows,
  'update-market-monthly','refresh-automated-index-sheets','update-investor-13f','update-etf-flows'])]
const producers=new Map()
for(const [workflow,configs] of [
  ['collect-etf-pilot',['etf-pilot','additional-etf-sources','amundi-etf','ssga-etf']],
  ['update-non-bond-expansion',['non-bond-expansion-sources']],
  ['update-exposure-expansion',['exposure-etf-expansion']]
]){
  for(const name of configs){
    for(const {isin} of JSON.parse(readFileSync('scripts/'+name+'.json')).instruments){
      producers.set(isin,producers.has(isin)?undefined:workflow)
    }
  }
}
for(const id of Object.keys(read('lifestrategy')))producers.set(id,'update-lifestrategy')
export function producer(row){
  if(row.type==='instrument'){
    if(row.field==='listings')return undefined // Mixed venue and issuer proofs, no single renewal slot.
    if(row.field==='completeHoldings')return 'update-qualified-exposures'
    if(['performance','countries','sectors','holdings','aum','ter'].includes(row.field))return producers.get(row.id)
  }
  if(row.sourceRegistry==='src/data/non-bond-monthly-records.json')return 'update-non-bond-expansion'
  if(row.sourceRegistry==='src/data/bitcoin-yahoo-monthly.json')return 'update-bitcoin-monthly'
  return ({scpi:'update-scpi',insurance:'update-insurance',series:'update-market-monthly',
    equity:'update-market-monthly'})[row.type]
}
export function windowOf(hours) {
  if(!Number.isFinite(hours))return 'indéterminée'
  return ['expiré','24 h','48 h','7 j','14 j'][[0,24,48,168,336].findIndex(x=>hours<=x)] ?? 'au-delà'
}
function rule({type,field}) {
  if(type==='instrument')return etfFreshnessKey(field)
  if(type==='index')return 'index.'+field
  if(['series','equity'].includes(type))return 'series.monthly'
  return ['annual','euroFunds'].includes(field)?'product.annual':'product.default'
}
export function deadline(row) {
  if(!['current','publication-old','check-overdue'].includes(row.state)||typeof row.checkedAt!=='string')return null
  const {checkDays,dataDays}=freshness(rule(row))
  const check=Date.parse(row.checkedAt.slice(0,10))+day*(checkDays+1)
  if(!row.asOf || row.field==='price')return check
  const [year,month]=row.asOf.split('-').map(Number)
  const observed=row.asOf.length<=7?Date.UTC(year,month??12,0):Date.parse(row.asOf.slice(0,10))
  return Math.min(check,observed+day*(dataDays+1))
}
// Only assign an exact next slot to daily jobs with an unambiguous UTC schedule.
export function nextSlot(yaml,now){
  if(/timezone:/.test(yaml)||(yaml.match(/cron:/g)??[]).length!==1)return null
  const match=yaml.match(/cron:\s*['"](\d+) (\d+) \* \* \*['"]/)
  if(!match)return null
  const slot=Math.floor(now/day)*day+(+match[2]*60 + +match[1])*60000
  return slot<=now?slot+day:slot
}
export function inventory(now,rows=buildAssetFieldReport(new Date(now).toISOString().slice(0,10)).rows){
  const result=[]
  const slots=Object.fromEntries(workflows.map(w=>[w,nextSlot(readFileSync('.github/workflows/'+w+'.yml','utf8'),now)]))
  function add(row,end,workflow,hard=false){
    const hours=Number.isFinite(end)?(end-now)/3600000:null
    const slot=slots[workflow]
    const schedule=!slot||hours===null?'à confirmer':slot>=end?'trop tard':'prévu avant'
    const {id,field,checkedAt,asOf,state,type}=row
    result.push({id,field,type,state,asOf,checkedAt,workflow,hard,schedule,
      deadline:Number.isFinite(end)?new Date(end).toISOString():null,window:windowOf(hours)})
  }
  for(const row of rows){
    add(row,deadline(row),producer(row))
  }
  for(const [i,name] of families.entries()){
    const data=read(name)
    for(const [id,r] of Object.entries(data)){
      // The consumer accepts equality at the limit, unlike a day-based field certificate.
      const end=Date.parse(r.asOf)+day*r.maxAgeDays+1
      const state=resolveAnniversaryLevel(id,'',new Date(now),data)?'current':'unavailable'
      add({...r,id,type:name,state,field:'niveau'},end,workflows[i],critical.has(id))
    }
  }
  return result
}
// A missing record still blocks Pages. A dated, intact but expired level blocks
// its consumer. Only the final artifact gate can certify runtime isolation.
export function publicationChecks(rows){
  const required=[...[...critical].map(id=>[id,'niveau','anniversary-levels']),
    ['nasdaq100','niveau','anniversary-levels'],['IE00BZ048462','performance','instrument']]
  const lookup=new Map(rows.map(row=>[[row.id,row.field,row.type].join('|'),row]))
  return required.map(([id,field,type])=>{
    const row=lookup.get([id,field,type].join('|'))
    const status=!row?'absent':row.state!=='current'||row.window==='expiré'?'bloquant':
      !row.deadline?'échéance inconnue':row.schedule==='trop tard'?'créneau tardif':'valide'
    const scope=field==='niveau'&&row?.window==='expiré'? 'anniversaire si isolation certifiée, sinon Pages'
      : field==='performance' && row?.state==='check-overdue' ? 'historique daté si isolation certifiée, sinon Pages' : 'Pages'
    return {id,field,status,scope,deadline:row?.deadline??null,priority:critical.has(id)}
  })
}
export function stalled(runs){
  const completed=runs.filter(r=>r.status==='completed').slice(0,3)
  return completed.length===3&&completed.every(r=>r.conclusion!=='success')
}
export function pending(candidates,levels){
  return Object.entries(candidates).filter(([id,{observation:r}])=>{
    const old=levels[id]
    return !old||r.asOf>old.asOf||(r.asOf===old.asOf&&Date.parse(r.checkedAt)>Date.parse(old.checkedAt))
  }).map(([id])=>id)
}
// Supported producer schedules use fixed UTC minutes and hours, daily or
// on explicit month days. Never turn a new timezone or syntax into a miss.
export function cycles(yaml,runs,now,activeSince=0){
  const rules=[...yaml.matchAll(/^\s*-\s*cron:\s*['"]([^'"]+)['"]/gm)].map(m=>m[1])
  if(!rules.length||/timezone:/.test(yaml)||!Array.isArray(runs)||
     rules.some(r=>!/^([0-5]?\d) ([01]?\d|2[0-3]) (\*|(?:[1-9]|[12]\d|3[01])(?:,(?:[1-9]|[12]\d|3[01]))*) \* \*$/.test(r)))return null
  const slots=new Set()
  for(let i=0;i<130;i++){
    const midnight=Math.floor(now/day)*day-i*day
    for(const rule of rules){
      const [m,h,days]=rule.split(' ')
      if(days!=='*'&&!days.split(',').map(Number).includes(new Date(midnight).getUTCDate()))continue
      const slot=midnight+(Number(h)*60+Number(m))*60000
      if(slot<=now&&slot>=activeSince)slots.add(slot)
    }
  }
  const times=[...slots].sort((a,b)=>b-a)
  const scheduled=runs.filter(r=>r.event==='schedule'&&r.head_branch==='master')
    .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at))
  return times.map((t,i)=>{
    const limit=t+7200000
    const hits=scheduled.filter(r=>Date.parse(r.created_at)>=t&&Date.parse(r.created_at)<(times[i-1]??now+1))
    const first=hits[0]
    const state=first?(Date.parse(first.created_at)<=limit?'ponctuel':'retard'):
      now<=limit?'en attente':!scheduled.length||Date.parse(scheduled[0].created_at)>t?'inconnu':'absent'
    return {slot:new Date(t).toISOString(),state,run:first?.id,attempt:first?.run_attempt,
      conclusion:first?.conclusion,extra:hits.slice(1).map(r=>r.id)}
  }).slice(0,4)
}

export function unknownReason(state){
  if(['not-applicable','archived','not-published','waiting-first-year','waiting-publication'].includes(state))
    return 'aucune échéance de renouvellement applicable'
  return state==='manual'?'règle automatique à documenter':'preuve insuffisante'
}

async function signals(history){
  const base='https://api.github.com/repos/'+process.env.GITHUB_REPOSITORY+'/'
  const get=async path=>{
    const res=await fetch(path.startsWith('https:')?path:base+path,{signal:AbortSignal.timeout(15000),
      headers:path.startsWith('https:')?{}:{Authorization:'Bearer '+process.env.GH_TOKEN}})
    if(!res.ok)throw Error(String(res.status))
    return res.json()
  }
  const alerts=[]
  for(const w of workflows){
    try{
      const {workflow_runs:runs}=await get('actions/workflows/'+w+'.yml/runs?event=schedule&branch=master&per_page=15')
      if(captureWorkflows.includes(w)){
        // #1527 and #1299 changed the slots. Never apply the new hour
        // retroactively. Later schedule edits must update this boundary.
        const since=['update-scpi','update-insurance','update-presentation-actors'].includes(w)
          ?Date.parse('2026-12-13T11:25:34Z'):w==='update-bitcoin-monthly'?Date.parse('2026-11-15T09:24:19Z'):0
        const slots=cycles(readFileSync('.github/workflows/'+w+'.yml','utf8'),runs,Date.now(),since)
        history[w]=slots
        const missed=slots?.filter(s=>s.state==='absent')
        if(!slots)alerts.push(w+' • calendrier à vérifier')
        if(missed?.length)alerts.push(w+' • créneau sans départ après 2 h, dernier '+missed[0].slot)
      }
      if(stalled(runs))alerts.push(w+' • trois cycles sans succès, vérifier collecte et écriture')
      if(!runs.length)alerts.push(w+' • aucun cycle visible')
      else {
        const next=nextSlot(readFileSync('.github/workflows/'+w+'.yml','utf8'),Date.now())
        if(next && Date.parse(runs[0].created_at)<next-2*day)
          alerts.push(w+' • plus d’une journée de retard sur le dernier créneau quotidien')
      }
    }catch{alerts.push(w+' • historique inaccessible')}
  }
  try{
    const {files}=await get('https://madmax91310.github.io/shinny-potato/data/publication-manifest.json')
    for(const name of [...families,'automated-etf','automated-indices']){
      const path='src/data/'+name+'.json'
      if(files[path]!==execFileSync('git',['hash-object',path],{encoding:'utf8'}).trim())
        alerts.push(name+' • registre différent du manifeste Pages, contrôler la publication')
    }
  }catch{alerts.push('Manifeste Pages inaccessible')}
  if(process.env.CANDIDATES==='true')try{
    const {content}=await get('contents/equities.json?ref=finance-candidates/publication')
    const ids=pending(JSON.parse(Buffer.from(content,'base64')),read(families[0]))
    if(ids.length)alerts.push(ids.length+' clôtures candidates en avance sur master')
  }catch{alerts.push('Registre des candidats inaccessible')}
  return alerts
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  const report=buildAssetFieldReport()
  const rows=inventory(Date.now(),report.rows)
  const publication=publicationChecks(rows)
  const problems=publication.filter(r=>r.priority&&r.status!=='valide')
  const conflicts=report.rows.filter(r=>/contradic|conflict|disagree|divergen/i.test(JSON.stringify([r.reason,r.diagnostic])))
    .map(({id,type,field,state})=>({id,type,field,state}))
  const late=rows.filter(r=>!r.hard&&r.schedule==='trop tard'&&r.window!=='expiré')
  const history=Object.fromEntries(captureWorkflows.map(w=>[w,null]))
  for(const row of rows)if(row.window==='indéterminée')row.reason=unknownReason(row.state)
  const alerts=process.env.GH_TOKEN&&process.env.GITHUB_REPOSITORY?await signals(history):['Comparaisons distantes non exécutées']
  const counts=['expiré','24 h','48 h','7 j','14 j'].map(w=>w+' • '+rows.filter(r=>r.window===w).length)
  writeFileSync('financial-watch.json',JSON.stringify({rows,conflicts,alerts,publication,history}))
  console.log(['## Surveillance financière UTC',captureWorkflows.length+' producteurs avec archivage • '+workflows.length+' historiques programmés à contrôler',counts.join(' | '),
    'Fenêtres exclusives, sans renouvellement. Un créneau ne garantit pas la réussite.',
    'Une expiration de niveau bloque son anniversaire. Seul un artefact avec isolation vérifiée peut encore être admis.',
    'Risque sur les 187 niveaux prioritaires • '+problems.length+' '+problems.slice(0,8).map(x=>x.id).join(', '),
    ...publication.filter(r=>!r.priority).map(r=>r.id+' • '+r.field+' • '+r.status+' • '+r.scope+' • '+(r.deadline??'date inconnue')),
    'Créneau théorique tardif hors niveaux prioritaires • '+late.length,
    'Signaux de contradiction dans les diagnostics • '+conflicts.length,
    ...alerts.map(a=>'- '+a),'Détail dans financial-watch.json. Les autres échéances ne prouvent pas un blocage global.'].join('\n\n'))
}

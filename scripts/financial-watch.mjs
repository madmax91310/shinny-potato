import {buildAssetFieldReport, etfFreshnessKey, freshness} from './report-asset-fields.mjs'
import {monthlyFingerprint} from './lib/monthly-certificate.mjs'
import {ASSETS} from '../src/data/market-history.js'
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
const metadata=new Set(JSON.parse(readFileSync('scripts/instrument-metadata-sources.json')).instruments.map(x=>x.isin))
// Bind the actual consumed series, including NAV and legacy named series.
// One ISIN may have several venues, currencies or valuation conventions.
const routes=new Map(JSON.parse(readFileSync('scripts/monthly-automation.json')).series.map(s=>[s.id,s]))
const monthly=new Map()
for(const name of ['automated-etf-monthly','automated-monthly']){
  for(const [id,record] of Object.entries(read(name))){
    const route=routes.get(id)
    const isin=record.isin??ASSETS[id]?.isin
    if(!route||!isin||record.id!==id||(route.isin&&route.isin!==isin))continue
    const fingerprint=monthlyFingerprint(record)
    if(!fingerprint)continue
    const key=JSON.stringify(['src/data/'+name+'.json',isin,fingerprint])
    monthly.set(key,monthly.has(key)?null:id)
  }
}
function monthlySeries(row){
  if(row.type==='instrument'&&row.field==='monthly')
    return monthly.get(JSON.stringify([row.sourceRegistry,row.id,row.seriesFingerprint]))
}
const derived=JSON.parse(readFileSync('scripts/generated-holdings-sources.json'))
const waiting=new Map(read('automated-scpi').records.map(r=>[r.id,r.collectionStatus]))
export function producer(row){
  if(row.type==='instrument'){
    if(row.field==='listings')return undefined // Mixed venue and issuer proofs, no single renewal slot.
    if(row.field==='pea' && metadata.has(row.id))return 'update-instrument-metadata'
    if(monthlySeries(row))return 'update-market-monthly'
    if(row.field==='completeHoldings')return derived[row.id]?.parser==='lifestrategy-lookthrough'
      ?'update-lifestrategy':'update-qualified-exposures'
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
// Same inclusive access and review limits as scpiWaitingForPublication.
// This expires the waiting status, never certifies a new issuer document.
export function waitingDeadline(status){
  if(status?.status!=='waiting-publication')return null
  const dates=[status.lastAccessSuccessAt,status.internalReviewDue??status.nextPublicationDue]
  if(!dates.every(d=>typeof d==='string' && Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0,10)===d.slice(0,10)))return null
  const [access,review]=dates.map(d=>Date.parse(d.slice(0,10)))
  return Math.min(access+day*freshness('product.default').checkDays,review)+day
}
export function deadline(row) {
  if(row.type==='scpi' && row.field==='snapshot' && row.state==='waiting-publication')
    return waitingDeadline(waiting.get(row.id))
  if(!['current','publication-old','check-overdue'].includes(row.state)||typeof row.checkedAt!=='string')return null
  const {checkDays,dataDays}=freshness(rule(row))
  const check=Date.parse(row.checkedAt.slice(0,10))+day*(checkDays+1)
  if(!row.asOf || row.field==='price')return check
  const [year,month]=row.asOf.split('-').map(Number)
  const observed=row.asOf.length<=7?Date.UTC(year,month??12,0):Date.parse(row.asOf.slice(0,10))
  return Math.min(check,observed+day*(dataDays+1))
}
// A monthly retry can coexist with a full run on selected calendar days.
// Only infer a recurring opportunity when at least one daily slot is present.
export function nextSlot(yaml,now){
  if(/timezone:/.test(yaml))return null
  const lines=yaml.split('\n').filter(line=>/^\s*(?:-\s*)?cron:/.test(line))
  const rules=lines.map(line=>line.match(/cron:\s*['"](\d+) (\d+) (\*|\d+(?:,\d+)*) \* \*['"]/))
  if(rules.some(r=>!r||+r[1]>59||+r[2]>23||
    (r[3]!=='*'&&r[3].split(',').some(d=>+d<1||+d>31)))||
    !rules.some(r=>r[3]==='*'))return null
  let next=Infinity
  const today=Math.floor(now/day)*day
  for(const date of [today,today+day]){
    for(const [,m,h,days] of rules){
      if(days!=='*'&&!days.split(',').map(Number).includes(new Date(date).getUTCDate()))continue
      const slot=date+(+h*60 + +m)*60000
      if(slot>now)next=Math.min(next,slot)
    }
  }
  return Number.isFinite(next)?next:null
}
export const publicationMargin=2*3600000
export function inventory(now,rows=buildAssetFieldReport(new Date(now).toISOString().slice(0,10)).rows){
  const result=[]
  const slots=Object.fromEntries(workflows.map(w=>[w,nextSlot(readFileSync('.github/workflows/'+w+'.yml','utf8'),now)]))
  function add(row,end,workflow,hard=false){
    const hours=Number.isFinite(end)?(end-now)/3600000:null
    const slot=slots[workflow]
    const schedule=!slot||hours===null?'à confirmer':slot+publicationMargin>=end?'trop tard':'prévu avant'
    const {id,field,checkedAt,asOf,state,type}=row
    const seriesId=monthlySeries(row)
    result.push({id,field,type,state,asOf,checkedAt,workflow,hard,schedule,...(seriesId?{seriesId}:{}),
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
export function cycles(yaml,runs,now,activeSince=0,{count=4,complete=false,until=Infinity}={}){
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
      if(slot<=now&&slot>=activeSince&&slot<until)slots.add(slot)
    }
  }
  const times=[...slots].sort((a,b)=>b-a)
  const scheduled=runs.filter(r=>r.event==='schedule'&&r.head_branch==='master')
    .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at))
  return times.map((t,i)=>{
    const limit=t+7200000
    const hits=scheduled.filter(r=>Date.parse(r.created_at)>=t&&Date.parse(r.created_at)<(times[i-1]??Math.min(until,now+1)))
    const first=hits[0]
    const state=first?(Date.parse(first.created_at)<=limit?'ponctuel':'retard'):
      now<=limit?'en attente':!complete&&(!scheduled.length||Date.parse(scheduled[0].created_at)>t)?'inconnu':'absent'
    return {slot:new Date(t).toISOString(),state,run:first?.id,attempt:first?.run_attempt,
      conclusion:first?.conclusion,updatedAt:first?.updated_at,extra:hits.slice(1).map(r=>r.id)}
  }).slice(0,count)
}

// PR #1527 moved three daily runs after their old slots on 13 December.
// Keep the original day intact, including late arrivals before the next slot.
const previousMinutes={'update-scpi':20,'update-insurance':25,'update-presentation-actors':30}
export function rollingCycles(workflow,yaml,runs,now,complete){
  const start=Math.max(now-30*day,workflow==='update-bitcoin-monthly'?Date.parse('2026-11-15T09:24:19Z'):0)
  const options={count:31,complete}
  const minute=previousMinutes[workflow]
  const change=Date.parse('2026-12-13T11:25:34Z')
  if(minute===undefined || start>=change)return cycles(yaml,runs,now,start,options)
  const until=nextSlot(yaml,change)
  if(!until)return null
  const old=cycles(`- cron: '${minute} 7 * * *'`,runs,now,start,{...options,until})
  const recent=cycles(yaml,runs,now,change,options)
  return recent&&old?[...recent,...old]:null
}

// A successful run, even after a rerun, cannot certify when Pages served a field.
export function score(slots){
  if(!slots)return {status:'historique inaccessible'}
  const count=fn=>slots.filter(fn).length
  return {status:slots.length?'observé':'non observé',expected:slots.length,
    started:count(s=>s.run!=null),missing:count(s=>s.state==='absent'),
    unknown:count(s=>s.state==='inconnu'),pending:count(s=>s.state==='en attente'),
    late:count(s=>s.state==='retard'),cancelled:count(s=>s.conclusion==='cancelled'),
    skipped:count(s=>s.conclusion==='skipped'),
    firstSuccess:count(s=>s.attempt===1&&s.conclusion==='success'),
    rerunSuccess:count(s=>s.attempt>1&&s.conclusion==='success'),
    finishedWithin2h:count(s=>s.conclusion&&Date.parse(s.updatedAt)>=Date.parse(s.slot)
      &&Date.parse(s.updatedAt)<=Date.parse(s.slot)+7200000)}
}

export function metrics(history,now){
  return Object.fromEntries([7,30].map(days=>{
    const rows=Object.entries(history).map(([name,slots])=>[name,slots?.filter(s=>Date.parse(s.slot)>now-days*day)])
    return [days,{producers:Object.fromEntries(rows.map(([name,slots])=>[name,score(slots)])),
      unavailable:rows.filter(([,slots])=>!slots).map(([name])=>name),
      observed:score(rows.flatMap(([,slots])=>slots??[]))}]
  }))
}

export function unknownReason(state){
  if(['not-applicable','archived','not-published','waiting-first-year','waiting-publication'].includes(state))
    return 'aucune échéance de renouvellement applicable'
  return state==='manual'?'règle automatique à documenter':'preuve insuffisante'
}

async function signals(history,now){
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
      const {workflow_runs:runs,total_count}=await get('actions/workflows/'+w+'.yml/runs?event=schedule&branch=master&per_page=100')
      if(captureWorkflows.includes(w)){
        const slots=rollingCycles(w,readFileSync('.github/workflows/'+w+'.yml','utf8'),runs,now,total_count===runs.length)
        history[w]=slots
        const missed=slots?.slice(0,4).filter(s=>s.state==='absent')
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
  const now=Date.now()
  const alerts=process.env.GH_TOKEN&&process.env.GITHUB_REPOSITORY?await signals(history,now):['Comparaisons distantes non exécutées']
  const counts=['expiré','24 h','48 h','7 j','14 j'].map(w=>w+' • '+rows.filter(r=>r.window===w).length)
  const windows=metrics(history,now)
  const summaries=Object.entries(windows).map(([days,{observed:r,unavailable}])=>
    days+' j • '+r.status+' • départs '+r.started+'/'+r.expected+' • absences '+r.missing+
    ' • succès initiaux '+r.firstSuccess+' • historiques indisponibles '+unavailable.length)
  for(const row of late)alerts.push(row.id+' • '+row.field+' • '+row.workflow+
    ' • aucun créneau avec 2 h de marge avant '+row.deadline+' • vérifier le reçu ou reprendre la part exacte')
  writeFileSync('financial-watch.json',JSON.stringify({rows,conflicts,alerts,publication,history,windows,asOf:new Date(now).toISOString()}))
  console.log(['## Surveillance financière UTC',captureWorkflows.length+' producteurs avec archivage • '+workflows.length+' historiques programmés à contrôler',counts.join(' | '),
    ...summaries,'Créneaux UTC attribués par heure de création. La fin à 2 h utilise updated_at. Publication et origine des relances non déduites.',
    'Fenêtres exclusives, sans renouvellement. Un créneau ne garantit pas la réussite.',
    'Une expiration de niveau bloque son anniversaire. Seul un artefact avec isolation vérifiée peut encore être admis.',
    'Risque sur les 187 niveaux prioritaires • '+problems.length+' '+problems.slice(0,8).map(x=>x.id).join(', '),
    ...publication.filter(r=>!r.priority).map(r=>r.id+' • '+r.field+' • '+r.status+' • '+r.scope+' • '+(r.deadline??'date inconnue')),
    'Créneau théorique tardif hors niveaux prioritaires • '+late.length,
    'Signaux de contradiction dans les diagnostics • '+conflicts.length,
    ...alerts.map(a=>'- '+a),'Détail dans financial-watch.json. Les autres échéances ne prouvent pas un blocage global.'].join('\n\n'))
}

// One bounded intervention after a missed daily collection. The existing
// producers own all financial validation, locking and publication.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {inventory} from './financial-watch.mjs'

const hour=3600000
const inputs=new Map([
  ['update-instrument-metadata','assets'],
  ['update-exposure-expansion','isins'],
  ['update-market-monthly','series'],
  ['update-lifestrategy',null],
  ['update-publication-observations','anniversary_series'],
])
export function plan(rows,now){
  const groups=new Map()
  // A repeated certificate must never trigger recovery for a superseded date.
  const latest = new Map()
  for (const row of rows) {
    const level=row.type==='anniversary-levels'&&row.id==='nasdaq100'&&row.field==='niveau'
    if (!inputs.has(row.workflow) || (row.workflow==='update-publication-observations'
      ? !level : row.type!=='instrument')) continue
    const key = JSON.stringify([row.workflow,row.id,row.field,row.seriesId])
    const previous = latest.get(key)
    if (!previous || !Number.isFinite(Date.parse(previous.checkedAt)) || Date.parse(row.checkedAt) > Date.parse(previous.checkedAt))
      latest.set(key,row)
  }
  for(const row of latest.values()){
    const level=row.workflow==='update-publication-observations'
    if(!level&&(!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.id)||
       !['current','check-overdue','publication-old'].includes(row.state)))continue
    const input=inputs.get(row.workflow)
    const field={anniversary_series:'niveau',assets:'pea',isins:'aum',series:'monthly',null:'completeHoldings'}[input]
    const end=Date.parse(row.deadline), checked=Date.parse(row.checkedAt)
    if(row.field!==field||!Number.isFinite(end)||!Number.isFinite(checked)||checked>now||(!level&&end<=checked))continue
    const lead=Math.min(72*hour,(end-checked)/2)
    if(now<end-lead&&row.schedule!=='trop tard')continue
    const group=groups.get(row.workflow)??new Map()
    if(input==='series'&&!row.seriesId)continue
    group.set(input==='series'?row.seriesId:row.id,{id:row.id,checkedAt:row.checkedAt,deadline:row.deadline,
      urgent:end<=now+24*hour||row.schedule==='trop tard',
      ...(input==='series'?{seriesId:row.seriesId}:{})})
    groups.set(row.workflow,group)
  }
  return groups
}
export function decision(history,now,urgent=false){
  if(!history.length)return 'historique absent'
  if(history.some(r=>r.status!=='completed'))return 'exécution en cours'
  if(history.some(r=>!Number.isFinite(Date.parse(r.updated_at))))return 'chronologie invalide'
  // A green workflow is not evidence that every selected field was renewed.
  // Leave the normal 24 h guard intact outside the last daily opportunity.
  if(history.some(r=>now-Date.parse(r.updated_at)<(urgent?6:24)*hour))return 'passage récent'
  if(history.some(r=>r.event==='workflow_dispatch' &&
    (!urgent||r.actor?.login==='github-actions[bot]'||!r.actor?.login) && now-Date.parse(r.updated_at)<72*hour))
    return 'relance déjà effectuée'
  if(history.length>=3&&history.slice(0,3).every(r=>r.conclusion!=='success'))return 'arrêt après trois refus'
  return 'rattrapage'
}
export function command(workflow,group){
  if(!inputs.has(workflow)||!group.size)throw Error('Périmètre absent')
  const key=inputs.get(workflow)
  const ids=[...group.values()].sort((a,b)=>Date.parse(a.deadline)-Date.parse(b.deadline)||
    Date.parse(a.checkedAt)-Date.parse(b.checkedAt)||a.id.localeCompare(b.id))
    .map(row=>key==='series'?row.seriesId:row.id)
  return ['workflow','run',workflow+'.yml','--ref','master',...(key?['-f',key+'='+ids.join(',')]:[])]
}
export function recovery(history,group,now){
  const urgent=new Map([...group].filter(([,target])=>target.urgent))
  const status=decision(history,now)
  if(status==='rattrapage'||!urgent.size)return {status,targets:group}
  return {status:decision(history,now,true),targets:urgent}
}

// Only GET requests are repeatable. A timeout after a POST is ambiguous.
export function readWithRetry(read,pause){
  try{return read()}catch(error){
    // No HTTP refusal, rate limit or malformed response is retried.
    if(!['ETIMEDOUT','ECONNRESET'].includes(error.code)&&
      !/i\/o timeout|connection reset by peer/.test(String(error.stderr)))throw error
    pause(1500)
    return read()
  }
}
export function dispatch(workflow,group,now,readHistory,head,expected,send){
  const initial=recovery(readHistory(),group,now)
  if(initial.status!=='rattrapage')return initial.status
  if(!expected||head()!==expected)throw Error('master a changé, recalcul nécessaire')
  const last=recovery(readHistory(),group,now)
  if(last.status!=='rattrapage')return last.status
  if(head()!==expected)throw Error('master a changé avant la demande')
  send(command(workflow,last.targets))
  return 'demande envoyée, validation en attente'
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  const now=Date.now()
  const gh=args=>execFileSync('gh',args,{encoding:'utf8',timeout:30000,maxBuffer:5000000})
  const get=args=>readWithRetry(()=>gh(args),ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms))
  const apply=process.argv.includes('--dispatch')
  if(apply && (process.env.GITHUB_EVENT_NAME!=='schedule'||process.env.GITHUB_REF!=='refs/heads/master'))
    throw Error('Déclenchement réservé au calendrier de master')
  for(const [workflow,group] of plan(inventory(now),now)){
    console.log(workflow,JSON.stringify([...group.values()]))
    if(!apply)continue
    const api='repos/{owner}/{repo}/'
    try{
      const readHistory=()=>JSON.parse(get(['api',api+'actions/workflows/'+workflow+'.yml/runs?branch=master&per_page=100'])).workflow_runs
      const head=()=>get(['api',api+'branches/master','--jq','.commit.sha']).trim()
      const status=dispatch(workflow,group,now,readHistory,head,process.env.GITHUB_SHA,gh)
      console.log(workflow,status)
      const urgent=[...group.values()].filter(r=>r.urgent)
      if(urgent.length){
        for(const row of urgent)console.log('::warning::'+workflow+' • '+(row.seriesId??row.id)+
          ' • échéance '+row.deadline+' • '+status+' • vérifier la preuve publiée sur master')
      }
      if(!status.startsWith('demande envoyée')&&(urgent.length||
        !['exécution en cours','passage récent','relance déjà effectuée'].includes(status)))process.exitCode=1
    }catch(error){
      console.error(workflow,error.message)
      process.exitCode=1
    }
  }
}

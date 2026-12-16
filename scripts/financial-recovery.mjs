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
])
export function plan(rows,now){
  const groups=new Map()
  // A repeated certificate must never trigger recovery for a superseded date.
  const latest = new Map()
  for (const row of rows) {
    if (!inputs.has(row.workflow) || row.type !== 'instrument') continue
    const key = JSON.stringify([row.workflow,row.id,row.field])
    const previous = latest.get(key)
    if (!previous || Date.parse(row.checkedAt) > Date.parse(previous.checkedAt))
      latest.set(key,row)
  }
  for(const row of latest.values()){
    if(!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.id)||
       !['current','check-overdue','publication-old'].includes(row.state))continue
    const input=inputs.get(row.workflow)
    const field={assets:'pea',isins:'aum',series:'monthly',null:'completeHoldings'}[input]
    const end=Date.parse(row.deadline), checked=Date.parse(row.checkedAt)
    if(row.field!==field||!Number.isFinite(end)||!Number.isFinite(checked)||checked>now||end<=checked)continue
    const lead=Math.min(72*hour,(end-checked)/2)
    if(now<end-lead)continue
    const group=groups.get(row.workflow)??new Map()
    if(input==='series'&&!row.seriesId)continue
    group.set(row.id,{id:row.id,checkedAt:row.checkedAt,deadline:row.deadline,
      ...(input==='series'?{seriesId:row.seriesId}:{})})
    groups.set(row.workflow,group)
  }
  return groups
}
export function decision(history,now){
  if(!history.length)return 'historique absent'
  if(history.some(r=>r.status!=='completed'))return 'exécution en cours'
  if(history.some(r=>!Number.isFinite(Date.parse(r.updated_at))))return 'chronologie invalide'
  if(history.some(r=>now-Date.parse(r.updated_at)<24*hour))return 'passage récent'
  if(history.some(r=>r.event==='workflow_dispatch' && now-Date.parse(r.updated_at)<72*hour))
    return 'relance déjà effectuée'
  if(history.length>=3&&history.slice(0,3).every(r=>r.conclusion!=='success'))return 'arrêt après trois refus'
  return 'rattrapage'
}
export function command(workflow,group){
  if(!inputs.has(workflow)||!group.size)throw Error('Périmètre absent')
  const key=inputs.get(workflow)
  const ids=[...group.values()].map(row=>key==='series'?row.seriesId:row.id).sort()
  return ['workflow','run',workflow+'.yml','--ref','master',...(key?['-f',key+'='+ids.join(',')]:[])]
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  const now=Date.now()
  const gh=args=>execFileSync('gh',args,{encoding:'utf8',timeout:30000,maxBuffer:5000000})
  const apply=process.argv.includes('--dispatch')
  if(apply && (process.env.GITHUB_EVENT_NAME!=='schedule'||process.env.GITHUB_REF!=='refs/heads/master'))
    throw Error('Déclenchement réservé au calendrier de master')
  for(const [workflow,group] of plan(inventory(now),now)){
    console.log(workflow,JSON.stringify([...group.values()]))
    if(!apply)continue
    const api='repos/{owner}/{repo}/'
    try{
      const history=JSON.parse(gh(['api',api+'actions/workflows/'+workflow+'.yml/runs?branch=master&per_page=100'])).workflow_runs
      const status=decision(history,now)
      console.log(status,history[0]?.html_url)
      if(status!=='rattrapage'){
        if(!['exécution en cours','passage récent','relance déjà effectuée'].includes(status))process.exitCode=1
        continue
      }
      if(gh(['api',api+'branches/master','--jq','.commit.sha']).trim()!==process.env.GITHUB_SHA)
        throw Error('master a changé, recalcul nécessaire')
      gh(command(workflow,group))
      console.log('Demande envoyée, validation en attente')
    }catch(error){
      console.error(workflow,error.message)
      process.exitCode=1
    }
  }
}

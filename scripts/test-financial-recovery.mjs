import assert from 'node:assert/strict'
import {command,decision,plan,recovery as assess,dispatch,readWithRetry} from './financial-recovery.mjs'
import {windowOf} from './financial-watch.mjs'

const day=86400000, start=Date.parse('2026-10-23'), iso=t=>new Date(t).toISOString()
const workflow='update-instrument-metadata'
const proof=t=>({workflow,id:'IE00B1XNHC34',type:'instrument',field:'pea',state:'current',
  checkedAt:iso(t),deadline:iso(t+8*day)})
const row=proof(start)
assert.equal(plan([row],start+5*day-1).size,0)
for(const delta of [-1,0,1]){
  const now=start+8*day+delta
  assert.equal(windowOf(-delta/3600000),delta<0?'24 h':'expiré')
  const group=plan([row,row],now).get(workflow)
  assert.deepEqual(command(workflow,group).slice(-2),['-f','assets='+row.id])
  assert.equal(plan([proof(now)],now).size,0)
}
for(const rows of [[row,proof(start+8*day)],[proof(start+8*day),row]]){
  assert.equal(plan(rows,start+8*day).size,0)
}
const run={status:'completed',updated_at:iso(start),conclusion:'success',event:'schedule'}
assert.equal(decision([],start),'historique absent')
assert.equal(decision([{...run,status:'pending'}],start+2*day),'exécution en cours')
assert.equal(decision([run],start+day-1),'passage récent')
assert.equal(decision([{...run,event:'workflow_dispatch'}],start+2*day),'relance déjà effectuée')
assert.equal(decision(Array(3).fill({...run,conclusion:'failure'}),start+5*day),'arrêt après trois refus')
assert.equal(plan([{...row,state:'unqualified'},{...row,deadline:null}],start+9*day).size,0)
// Six calendar months. Each month loses eight consecutive daily jobs.
// The last two outages also include a persistent financial refusal.
function simulate(enabled){
  let last=start,recoveries=0,expiredDays=0,refusals=0,history=[run]
  for(let t=start+day;t<Date.parse('2027-04-23');t+=day){
    const d=new Date(t).getUTCDate()
    const missed=d>=3&&d<=10
    const rescue=enabled&&missed&&plan([proof(last)],t).size&&decision(history,t)==='rattrapage'
    if(!missed||rescue){
      const refused=t>=Date.parse('2027-03-01')&&d>=3&&d<=11
      if(refused)refusals++
      else{last=t;if(rescue)recoveries++}
      history.unshift({...run,updated_at:iso(t),event:rescue?'workflow_dispatch':'schedule',conclusion:refused?'failure':'success'})
    }
    if(t>=last+8*day)expiredDays++
  }
  return {recoveries,expiredDays,refusals}
}
const baseline=simulate(false),recovery=simulate(true)
assert.deepEqual(baseline,{recoveries:0,expiredDays:8,refusals:2})
assert.equal(recovery.expiredDays,4)
assert.equal(recovery.recoveries,4)
console.log('Simulation uniquement',{baseline,recovery})

const nav={...row,workflow:'update-market-monthly',field:'monthly',id:'IE00B52SF786',seriesId:'etfIE00B52SF786Nav'}
assert.equal(plan([{...nav,seriesId:undefined}],start+8*day).size,0)
const targets=plan([nav,nav],start+8*day).get(nav.workflow)
assert.deepEqual(command(nav.workflow,targets).slice(-2),['-f','series=etfIE00B52SF786Nav'])

// A successful partial collection cannot renew a different certificate.
const now=start+8*day
const recent={...run,updated_at:iso(now-8*3600000)}
const later={...proof(start+2*day),id:'IE00BD1F4M44'}
const due=plan([later,row],now).get(workflow)
assert.deepEqual([...assess([recent],due,now).targets.keys()],[row.id])
assert.equal(assess([recent],due,now).status,'rattrapage')
assert.equal(assess([{...recent,updated_at:iso(now-3600000)}],due,now).status,'passage récent')
assert.equal(assess([{...recent,event:'workflow_dispatch',actor:{login:'github-actions[bot]'}}],due,now).status,'relance déjà effectuée')
assert.equal(assess(Array(3).fill({...recent,conclusion:'failure'}),due,now).status,'arrêt après trois refus')
assert.equal(command(workflow,due).at(-1),'assets='+row.id+','+later.id)
const level={...row,workflow:'update-publication-observations',type:'anniversary-levels',field:'niveau',id:'nasdaq100'}
assert.equal(command(level.workflow,plan([level],now).get(level.workflow)).at(-1),'anniversary_series=nasdaq100')
let reads=0,posts=0
const sent=()=>posts++
const concurrent=()=>++reads===1?[recent]:[{...recent,status:'queued'}]
assert.equal(dispatch(workflow,due,now,concurrent,()=>1,1,sent),'exécution en cours')
let sha=0
assert.throws(()=>dispatch(workflow,due,now,()=>[recent],()=>++sha,1,sent),/master/)
assert.equal(posts,0)
const timeout=Object.assign(new Error('timeout'),{code:'ETIMEDOUT'})
assert.throws(()=>dispatch(workflow,due,now,()=>[recent],()=>1,1,()=>{posts++;throw timeout}))
assert.equal(posts,1)
let tries=0
assert.equal(readWithRetry(()=>{if(++tries===1)throw timeout;return 'ok'},()=>{}),'ok')
assert.equal(tries,2)
assert.throws(()=>readWithRetry(()=>{tries++;throw Error('HTTP 429')},()=>{}))
assert.equal(tries,3)
const lastChance={...level,checkedAt:iso(now-3600000),deadline:iso(now+3*3600000),schedule:'trop tard'}
assert(plan([lastChance],now).has(level.workflow))

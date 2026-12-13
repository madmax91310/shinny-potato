import {cycle,queue} from './discovery.mjs'
import {scan,extract} from './documents.mjs'
import {experiment,step,weekly} from './simulation.mjs'
import {fakeTransport,radarAccess} from '../lib/radar-access.mjs'
import {paris} from '../../src/pages/editorial-radar/selection.js'

export const start=at=>({state:experiment(at),queue:queue(),errors:[],retry:{},mobile:[]})
export function processPass(previous,input,signal){
  const {now,feeds=[],documents={},command,roster=[],clock}=input
  if(command!=='simulation'||radarAccess(()=>command).deliver||signal?.aborted||previous.state.ended)
    return {...previous,state:{...previous.state,stopped:true}}
  const day=Date.parse(paris(now))-Date.parse(previous.state.start)
  if(day<0||day>=42*86400000)return {...previous,state:step(previous.state,{now,command:'continue'})}
  if(!clock||![now,clock.queued,clock.started,clock.finished,clock.qualified].every((v,i,a)=>
    /T.*Z$/.test(v)&&Number.isFinite(Date.parse(v))&&(!i||Date.parse(v)>=Date.parse(a[i-1]))&&paris(v)===paris(now)))
    throw Error('Horloge de simulation invalide')
  const deny=fakeTransport()
  const next=structuredClone(previous),health=Object.fromEntries(roster.map(k=>[k,false]))
  const inputs=[],claims=[]
  function fail(source,reason){
    health[source]=false
    next.errors.push({now,source,reason})
  }
  for(const feed of feeds){
    const source=feed.source
    if(Date.parse(next.retry[source])>Date.parse(now)){fail(source,'Temporisation');continue}
    try{
      inputs.push(...scan(feed,now))
      health[source]=true
    }catch(error){
      fail(source,error.message)
      const seconds=Math.max(Number(feed.retryAfter)||0,feed.status===403?86400:900)
      next.retry[source]=new Date(Date.parse(now)+seconds*1000).toISOString()
    }
  }
  const done=cycle(next.queue,inputs,clock.started,row=>{
    if(Date.parse(next.retry[row.source])>Date.parse(now))return {ok:false,retryAfter:(Date.parse(next.retry[row.source])-Date.parse(now))/1000}
    try{
      const meta=documents[row.url]??{}
      const claim=extract({...row,previous:meta.previous},meta.body,clock.finished)
      claims.push(claim)
      return {ok:true}
    }catch(e){fail(row.source,e.message);return {ok:false}}
  },{recovering:!!previous.lastPass&&previous.errors.at(-1)?.now===previous.lastPass,queued:clock.queued})
  next.queue=done.next
  for(const row of done.rejected)fail(row.source,'File pleine')
  for(const row of done.next.pending)health[row.source]=false
  if(signal?.aborted)return {...previous,state:{...previous.state,stopped:true}}
  next.state=step(next.state,{command:'continue',now:clock.qualified,claims,health})
  next.checks??={}
  next.checks[now]={at:clock.qualified,health}
  next.lastPass=now
  if(deny.attempts.length)throw Error('Livraison interdite')
  // La disponibilité est celle du modèle exportable. L'ouverture de l'écran
  // par le lecteur reste inconnue. Aucun contenu source brut dans cet export.
  next.mobile.push({now:clock.qualified,coverage:next.state.days[paris(now)].complete?'complete':'partial',
    rows:next.state.journal.map(({extract,hash,...r})=>r)})
  return next
}
export const report=run=>({schema:'radar-lab/1',frames:run.mobile,errors:run.errors,weeks:weekly(run.state)})

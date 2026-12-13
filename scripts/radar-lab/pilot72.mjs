import {bulletin,isBulletin,observe} from './bulletins.mjs'
import scope from './scope72.json' with {type:'json'}
import {paris} from '../../src/pages/editorial-radar/selection.js'
import {sha,iso,index,documentClaim,link} from './indexes72.mjs'
import {experiment,step} from './simulation.mjs'
import {queue,enqueue,batch,stats} from './discovery.mjs'


const hour=3600000, limit=scope.budget
export function init(start,roster=scope.live){
  return {start,end:start+72*hour,roster,period:Math.min(...roster.map(k=>scope.sources[k][1]))*60000,
    ledger:{used:0,bytes:0,hosts:{},slots:[]},cache:{},known:{},documents:{},passes:[],q:queue(),lab:experiment(start)}
}
export function guard(s,io){
  io.check()
  const t=io.clock()
  if(t<s.start||t>=s.end||t<s.ledger.last)throw Error('Hors fenêtre')
  return t
}
async function request(s,io,source,url,parse){
  io.authorize?.(source,url)
  const host=new URL(url).host
  const h=s.ledger.hosts[host]??={fail:0,next:0,reads:{}}
  const cache=s.cache[url]
  let now=guard(s,io)
  if(isBulletin(source)&&now<h.reads[source]+scope.sources[source][1]*60000-60000)
    throw Error('Passage précédent trop récent')
  if(now<h.block)throw Error('Temporisation')
  if(now<h.next)await io.wait(h.next-now)
  now=guard(s,io)
  if(now<h.next||s.ledger.used>=(isBulletin(source)?limit.requests:216))throw Error('Budget ou cadence')
  const headers={}
  if(cache?.etag)headers['If-None-Match']=cache.etag
  if(cache?.modified)headers['If-Modified-Since']=cache.modified
  if(isBulletin(source))h.reads[source]=now
  h.next=now+limit.spacingSeconds*1000
  s.ledger.used++
  s.ledger.last=now
  io.save(s.ledger)
  let retry=0
  try{
    guard(s,io)
    const {status,body,etag,modified,after,age}=await io.read(source,url,headers)
    now=guard(s,io)
    s.ledger.bytes+=Buffer.byteLength(body)
    if(after)retry=/^\d+$/.test(after)?now+Number(after)*1000:Date.parse(after)
    if(!Number.isSafeInteger(retry))retry=s.end
    if(status===403||status===404)retry=Math.max(retry||0,now+86400000)
    if(age!=null&&!/^\d+$/.test(age))throw Error('Âge HTTP invalide')
    if(Number(age)>scope.sources[source][1]*60)throw Error('Cache périmé')
    if(status===304&&cache&&(cache.etag||cache.modified)){
      h.fail=0
      return cache.data
    }
    if(status!==200)throw Error('HTTP '+status)
    if(!body.trim()||Buffer.byteLength(body)>limit.responseBytes)throw Error('Réponse inutilisable')
    const data=parse(body,modified)
    s.cache[url]={etag,modified,data}
    h.fail=0
    return data
  }catch(e){
    h.block=Math.max(retry||0,io.clock()+Math.min(86400000,900000*2**h.fail++))
    throw e
  }finally{
    h.next=io.clock()+limit.spacingSeconds*1000
    io.save(s.ledger)
  }
}

function reconcile(s,row,c,now){
  const key=JSON.stringify([row.source,row.id])
  const prior=s.documents[key]
  c={...c,url:row.url,discovered:row.discovered,queued:row.queued,started:row.started,finished:now,detected:now}
  if(row.baseline||!prior&&c.published&&Date.parse(c.published)<s.start&&
    (c.published.includes('T')||c.published<paris(s.start)))c.block='backfill'
  if(prior&&!row.event){
    if(c.material===prior.material&&c.conflict===prior.conflict&&c.published===prior.published)return
    if(!c.modified||(!c.modified.includes('T')&&c.modified<paris(s.start))||c.modified<=(prior.modified??prior.published??'')||Date.parse(c.modified)>Date.parse(now)||
       Date.parse(c.modified)<s.start&&c.modified.includes('T')){
      c.conflict=true
      c.block='pending'
    }else{
      c.original=prior.original??prior.published
      c.dates={originale:c.original,rectification:c.modified}
      c.published=c.modified
      c.stage='correction'
      c.change='Rectification · '+c.change
      c.deadline=c.modified.includes('T')?iso(Date.parse(c.modified)+scope.minutes[c.family]*60000):null
    }
  }
  if(!c.conflict)s.documents[key]={material:c.material,original:c.original??c.published,
    published:c.original??c.published,modified:c.modified,conflict:false}
  return c
}

export async function passage(s,io){
  const t=guard(s,io),slot=Math.floor((t-s.start)/s.period)
  if(s.ledger.slots.includes(slot))return
  s.ledger.slots.push(slot)
  s.ledger.last=t
  io.save(s.ledger)
  const log={slot,t,checks:{},errors:[]},claims=[]
  function fail(k,e){
    guard(s,io)
    log.checks[k]=false
    log.errors.push([k,e.message])
  }
  for(const k of s.roster){
    const [,minutes,...pages]=scope.sources[k]
    if(slot*s.period%(minutes*60000))continue
    try{
      if(isBulletin(k)){
        const url=pages[0]
        const data=await request(s,io,k,url,(body,modified)=>({rows:bulletin(k,body),modified}))
        const {claims:items,counts}=observe(s,k,data.rows,iso(guard(s,io)),data.modified)
        claims.push(...items)
        ;(log.notices??={})[k]=counts
        log.checks[k]=true
        if(!counts.changed&&!counts.stock)(log.empty??=[]).push(k)
        continue
      }
      const found=new Map()
      for(const url of pages){
        const list=await request(s,io,k,url,body=>index(k,body))
        for(const row of list.slice(0,40))if(!found.has(row.id))found.set(row.id,row)
      }
      const known=s.known[k]
      const rows=[...found.values()]
      const gap=known&&k!=='status'&&!rows.some(r=>known[r.id])
      if(gap)throw Error('Aucun recouvrement')
      const at=iso(guard(s,io))
      const changed=[],refresh=[]
      for(const row of rows){
        const old=known?.[row.id]
        const item={...row,source:k,baseline:!known,discovered:at}
        if(!old||row.revision!==old.revision||row.url!==old.url)changed.push(item)
        else if(k!=='status')refresh.push(item)
      }
      log.checks[k]=true
      if(!changed.length)(log.empty??=[]).push(k)
      if(k==='status'){
        for(const item of changed){
          const c=documentClaim({...item,queued:at,started:at},null,at)
          claims.push(reconcile(s,item,c,at))
          if(item.event.stage==='unknown')fail(k,Error('Statut inconnu'))
        }
        if(rows.some(r=>r.event.stage==='unknown'))log.checks[k]=false
      }else{
        // Refresh one document even when the index did not change.
        if(!changed.length&&refresh.length&&!s.q.pending.some(r=>r.source===k)){
          const item=refresh.reverse()[Math.floor(slot*s.period/(minutes*60000))%refresh.length]
          changed.push({...item,baseline:!s.documents[JSON.stringify([k,item.id])],revision:'refresh/'+slot})
        }
        // A newer index replaces a queued URL without converting stock into news.
        for(const row of changed){
          const old=s.q.pending.find(p=>p.source===k&&p.id===row.id)
          if(old)Object.assign(old,{url:row.url,stamp:row.stamp})
        }
        const pending=changed.filter(r=>!s.q.pending.some(p=>p.source===k&&p.id===r.id))
        if(enqueue(s.q,pending.map(r=>({...r,revision:slot+'/'+r.revision,sensitive:!!known})),at).length)
          throw Error('File saturée')
      }
      s.known[k]=Object.fromEntries(rows.map(r=>[r.id,{url:r.url,revision:r.revision}]))
    }catch(e){fail(k,e)}
  }
  for(let n=0;n<2;n++){
    const work=batch(s.q,iso(guard(s,io)),{capacity:12})
    for(const row of work){
      const k=row.source
      try{
        const data=await request(s,io,k,link(k,row.url),body=>documentClaim(row,body,iso(io.clock())))
        const c=reconcile(s,row,data,iso(guard(s,io)))
        if(c)claims.push(c)
      }catch(e){
        fail(k,e)
        s.q.pending.push(row)
      }
    }
  }
  log.pending=s.q.pending.length
  for(const row of s.q.pending)log.checks[row.source]=false
  log.finished=guard(s,io)
  log.used=s.ledger.used
  log.bytes=s.ledger.bytes
  const now=iso(log.finished)
  s.lab=step(s.lab,{now,command:'continue',health:log.checks,claims:claims.filter(Boolean)})
  s.passes.push(log)
  return log
}
export function frame(s,t){
  const last=s.passes.at(-1)
  const ok=s.roster.every(k=>{
    const p=s.passes.findLast(p=>k in p.checks)
    return p?.checks[k]&&t-p.t<scope.sources[k][1]*60000
  })
  return {now:iso(t),coverage:t>=s.end?'stale':ok&&last&&!last.pending?'complete':'partial',rows:s.lab.journal.filter(r=>r.decision!=='Archiver')}
}
export function report(s,now){
  return [6,24,48,72].filter(h=>s.start+h*hour<=now).map(h=>{
    const end=s.start+h*hour
    const plan=Array.from({length:h*hour/s.period},(_,i)=>i)
    const runs=s.passes.filter(p=>p.finished<end)
    const rows=s.lab.journal.filter(r=>Date.parse(r.detected)<end)
    const availability={}
    for(const k of s.roster){
      const due=plan.filter(i=>i*s.period%(scope.sources[k][1]*60000)===0)
      const good=runs.filter(p=>due.includes(p.slot)&&p.checks[k])
      availability[k]={valid:good.length,expected:due.length,empty:good.filter(p=>p.empty?.includes(k)).length,
        ambiguous:good.reduce((n,p)=>n+(p.notices?.[k]?.ambiguous??0),0),
        missing:due.filter(i=>!good.some(p=>p.slot===i))}
    }
    const last=runs.at(-1)
    return {hours:h,expected:plan.length,completed:runs.length,missing:plan.filter(i=>!runs.some(p=>p.slot===i)),
      availability,pending:last?.pending??null,errors:runs.flatMap(p=>p.errors),requests:last?.used??0,bytes:last?.bytes??0,
      triggerMs:stats(runs.map(p=>p.t-s.start-p.slot*s.period)),executionMs:stats(runs.map(p=>p.finished-p.t)),
      quality:'non mesurable avant revue indépendante',
      proposals:rows.filter(r=>r.trace.available).length,
      latencyMs:stats(rows.filter(r=>r.published?.includes('T')).map(r=>Date.parse(r.trace.available)-Date.parse(r.published))),
      delays:Object.fromEntries(['discovered','queued','started','finished','qualified','available'].map(field=>
        [field,stats(rows.map(r=>r.trace.delays[field]))]))}
  })
}

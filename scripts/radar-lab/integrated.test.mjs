import assert from 'node:assert/strict'
import {fakeTransport} from '../lib/radar-access.mjs'
import {cycle,queue,stats,listing,discover} from './discovery.mjs'
import {scan} from './documents.mjs'
import {start,processPass,report} from './pipeline.mjs'
import {cases,pass,tick,rss,statusPage} from './scenario.mjs'
import feeds from './feeds.json' with {type:'json'}
import {selection} from '../../src/pages/editorial-radar/selection.js'
const deny=fakeTransport()
globalThis.fetch=globalThis.Notification=deny.send
const first=listing('direct',rss(feeds[0]))
const second=listing('second',rss([feeds[0].at(-1),...feeds[1]]))
assert.equal(discover([first,second]).length,20)
const initial=start(cases[0].now)
let run=initial
for(const input of cases)run=processPass(run,input)
const [loan,status,bourso,notice,update]=run.state.journal
assert.equal(run.mobile.length,6)
assert.equal(loan.published,'2026-10-12T09:00:00.000Z')
assert.equal(loan.decision,'Alerte théorique')
assert.deepEqual(loan.trace.delays,{discovered:300000,queued:1000,started:4000,finished:5000,qualified:2000,available:0})
assert.equal(loan.material,'PEA, PEA-PME et PEA Jeunes')
assert.equal(status.stage,'resolved')
assert.match(status.identified,/2026-10-28/)
assert.equal(bourso.decision,'Vérifier')
assert.deepEqual(bourso.dates,{signal:'2026-09-29',entête:'2026-10-29'})
assert.equal(bourso.trace.delays.discovered,null)
assert.equal(notice.fact,update.fact)
const frame=run.mobile[4]
const correction=selection(frame.rows,frame.now).cards[0]
assert.equal(correction.stage,'correction')
assert.equal(correction.history.length,1)
assert.equal(correction.level,'Idée du jour')
const broken=structuredClone(cases[0])
Object.values(broken.documents)[0].body='incomplet'
const partial=processPass(initial,broken)
assert.equal(partial.mobile[0].coverage,'partial')
assert.equal(partial.state.journal.length,0)
assert.throws(()=>scan({...cases[0].feeds[0],checked:'2025-01-01'},cases[0].now))
assert.throws(()=>scan({...cases[0].feeds[0],body:'<rss>'},cases[0].now))
assert.equal(processPass(initial,{command:'live'}).mobile.length,0)
const t=Date.parse('2026-10-20T08:00:00Z')
const incident={type:'Incident',synthetic:true,affectedCountries:['FR'],identifiedAt:t,publishedAt:t,status:'ACTIVE'}
const input=(i,event)=>pass(new Date(t+i*60000).toISOString(),'status',statusPage([event]))
let active=start(new Date(t).toISOString())
active=processPass(active,input(1,{...incident,affectedCountries:['GB']}))
assert.equal(active.state.journal.length,0)
active=processPass(active,input(2,incident))
assert.equal(selection(active.state.journal,active.state.last).cards.length,1)
active=processPass(active,input(3,{...incident,updatedAt:t+180000,publishedAt:t+180000}))
active=processPass(active,input(4,{...incident,status:'RESOLVED',resolvedAt:t+240000,publishedAt:t+240000}))
assert.equal(selection(active.state.journal,active.state.last).cards.length,0)
assert.equal(new Set(active.state.journal.map(r=>r.fact)).size,1)
const stopped=processPass(run,cases[0],AbortSignal.abort())
assert.equal(stopped.state.stopped,true)
assert.equal(stopped.mobile.length,6)
let a=start(tick(0).now),b=structuredClone(a)
for(let i=0;i<=42;i++){
  a=processPass(a,tick(i))
  if(i===14)b=JSON.parse(JSON.stringify(processPass(b,{command:'stop'})))
  b=processPass(b,tick(i))
}
assert.deepEqual(a,b)
assert.equal(a.mobile.length,42)
assert.equal(a.state.ended,true)
assert.deepEqual(processPass(a,tick(0)),a)
assert.equal(report(a).weeks.length,6)
assert.equal(a.errors.length,2)
assert.equal(a.mobile[1].coverage,'partial')
assert.equal(a.mobile[2].coverage,'complete')
assert.deepEqual(deny.attempts,[])

// Arrivées prolongées avec collision sur un hôte. Un incident HTTP ne
// doit ni perdre le document ni l'empêcher d'être repris après la pause.
function load(failure){
  let q=queue()
  const delays=[[],[]],backlog=[]
  for(let i=0;i<100;i++){
    const now=new Date(t+i*900000).toISOString()
    const rows=i<40?Array.from({length:6},(_,n)=>({
      sensitive:n<4,url:'https://s'+n+'.invalid/'+i,discovered:now})):[]
    const {next,results}=cycle(q,rows,now,r=>failure&&i>=5&&i<12&&r.url.includes('s0.')
      ?{ok:false,retryAfter:1800}:{ok:true},{capacity:6,recovering:failure&&i===12})
    q=next
    for(const row of results)if(row.ok)delays[+(/s[0-3]\./.test(row.url))].push((Date.parse(now)-Date.parse(row.discovered))/60000)
    if([11,39,99].includes(i))backlog.push([i,...[false,true].map(f=>q.pending.filter(r=>/s[0-3]\./.test(r.url)===f).length)])
  }
  assert.equal(q.pending.length,0)
  assert.equal(delays.flat().length,240)
  return {delays:delays.map(stats),backlog}
}
console.log(JSON.stringify({normal:load(false),failure:load(true)}))
const throttled=processPass(start(tick(0).now),tick(1))
assert.equal(processPass(throttled,pass('2026-10-13T10:15:00Z','status',statusPage([]))).errors.at(-1).reason,'Temporisation')
const resolvedWithoutDate=input(5,{...incident,status:'RESOLVED',publishedAt:null})
const prior=processPass(start(input(1,incident).now),input(1,incident))
const final=processPass(prior,resolvedWithoutDate)
assert.equal(selection(final.state.journal,final.state.last).cards.length,0)
const bad=structuredClone(cases[3])
Object.values(bad.documents)[0].body='Arkéa incident'
assert.equal(processPass(start(bad.now),bad).state.journal.length,0)
import {frenchRevolutScope} from '../../src/lib/radar-policy.js'
import {newsroom,articleTime} from './discovery.mjs'
const foreign='/fr-FR/news/revolut_secures_landmark_new_zealand_banking_licence_fueling_global_expansion_and_market_disruption/'
assert.equal(newsroom('<a href="'+foreign+'">')[0].url,'https://www.revolut.com'+foreign)
assert.equal(articleTime('{"datePublished":"2026-11-03T08:00:00.000Z"}'),'2026-11-03T08:00:00.000Z')
assert.equal(frenchRevolutScope('Revolut · licence bancaire en Nouvelle-Zélande',''),false)

// Plusieurs titres du même numéro ne multiplient pas les sujets.
const pressAt='2026-11-04T17:00:00Z'
function press(slug,text){
  const url='https://www.moneyvox.fr/banque-en-ligne/actualites/111114/'+slug
  return pass(pressAt,'press','<main><a href="'+url+'"></a></main>',{[url]:{
    body:'{"datePublished":"2026-11-04T15:57:09Z"} Arkéa attaque '+text}})
}
let reports=start(pressAt)
for(const [slug,scope] of [['titre','groupe'],['nouveau-titre','groupe'],['nouvelle-edition','Fortuneo']])
  reports=processPass(reports,press(slug,scope))
assert.equal(new Set(reports.state.journal.map(r=>r.material)).size,2)
assert.equal(selection(reports.state.journal,pressAt).cards.length,0)
assert.equal(selection(reports.state.journal,reports.state.last).watch.length,1)
import {coverage} from './coverage.mjs'
const plan=Array.from({length:42},(_,i)=>({source:'status',now:tick(i).now,until:new Date(Date.parse(tick(i).now)+900000).toISOString()}))
const absent=structuredClone(a)
delete absent.checks[plan[2].now]
const week=coverage(plan,absent)[0]
assert.deepEqual(week.sources.status,{success:4,expected:7})
assert.equal(week.covered,4)
assert.equal(week.missed[1].reason,'passage absent')
assert.throws(()=>coverage([...plan,plan[0]],a))

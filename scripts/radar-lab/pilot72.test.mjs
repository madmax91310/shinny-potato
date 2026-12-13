import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdtempSync,readdirSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {init,passage,report,frame} from './pilot72.mjs'
import {iso,index,documentClaim,link} from './indexes72.mjs'
import {selection} from '../../src/pages/editorial-radar/selection.js'
import {statusPage} from './scenario.mjs'
import {fakeTransport} from '../lib/radar-access.mjs'
const deny=fakeTransport()
globalThis.fetch=globalThis.Notification=deny.send
const dir=mkdtempSync(tmpdir()+'/sans-reseau-')
for(const mode of ['start','resume','tick']){
  const r=spawnSync(process.execPath,['scripts/radar-lab/run72.mjs',mode,dir],{env:{}})
  assert.equal(r.status,1)
  assert.match(r.stderr.toString(),/autorisation refusés/)
}
assert.deepEqual(readdirSync(dir),[])
rmdirSync(dir)
const h=3600000,base=Date.parse('2026-12-11T07:00:00Z')
function fake(read){
  let t=base,stopped=false
  const calls=[]
  return {clock:()=>t,at:n=>{t=base+n*h},stop:()=>{stopped=true},check:()=>{if(stopped)throw Error('Arrêt')},
    wait:async ms=>{t+=ms},save:()=>{},calls,
    read:async(...a)=>{calls.push([t,...a]);return {status:200,body:'',...await read(...a)}}}
}
const rss=(...ids)=>'<rss version="2.0"><channel><title>Banque fictive</title>'+
  ids.map(id=>'<item><guid>'+id+'</guid><link>/actualites/'+id+'</link></item>').join('')+'</channel></rss>'
const article=(title,published,modified=published)=>'<html><head><script type="application/ld+json">'+
  JSON.stringify({datePublished:published,dateModified:modified})+'</script></head><body><main><h1>'+title+
  '</h1><p>Annonce destinée aux résidents de France. Conditions applicables aux nouveaux clients.</p></main></body></html>'
const old=article('Ouverture du PEA','2026-12-01')
const s=init(base,['direct'])
const io=fake((k,url,headers)=>{
  const slot=Math.floor((io.clock()-base)/h)
  if(slot===4)return {status:429,after:'7200'}
  if(slot===5)assert.fail('Retry-After')
  if(url.endsWith('/feed'))return {body:rss('ancien')}
  if(url.endsWith('paged=2'))return {body:slot===0?rss('ancien'):rss('ancien','nouveau')}
  if(url.endsWith('ancien'))return {body:old}
  if(slot>=3){
    assert.equal(headers['If-None-Match'],'v2')
    assert.equal(headers['If-Modified-Since'],'date2')
    return {status:304}
  }
  return {etag:'v'+slot,modified:'date'+slot,body:article('Frais du PEA en France · '+(slot===1?'0,20':'0,10')+' %',
    '2026-12-11T08:50:00+01:00',iso(base+(slot-0.1)*h))}
})
io.at(-1)
await assert.rejects(passage(s,io),/fenêtre/)
const frames=[]
for(let i=0;i<72;i++){
  if(i===12)continue
  io.at(i)
  await passage(s,io)
  const n=io.calls.length
  await passage(s,io)
  assert.equal(io.calls.length,n)
  if(i===0)assert.equal(frame(s,io.clock()).rows.length,0)
  if([1,3,4].includes(i))frames.push(structuredClone(frame(s,io.clock())))
}
for(const f of frames){
  const cards=selection(f.rows,f.now,{},f.coverage).cards
  assert.equal(cards.length,1,JSON.stringify(f.rows.map(r=>[r.reason,r.change])))
}
assert.equal(frames[1].rows.at(-1).stage,'correction')
assert.equal(frames[2].coverage,'partial')
assert.equal(s.lab.journal.length,3)
assert.equal(s.lab.journal[1].published,'2026-12-11T07:50:00.000Z')
assert.ok(io.calls.every(([t],i)=>!i||t-io.calls[i-1][0]>=10000))
io.at(72)
const total=io.calls.length
await assert.rejects(passage(s,io),/fenêtre/)
assert.equal(io.calls.length,total)
const windows=report(s,io.clock())
assert.deepEqual(windows.map(w=>w.expected),[6,24,48,72])
assert.deepEqual(windows.at(-1).availability.direct.missing,[4,5,12])
assert.equal(windows.at(-1).completed,71)
assert.equal(report(init(base,['dila']),s.end).at(-1).missing.length,72)
if(process.argv[2]){
  writeFileSync(process.argv[2]+'/demo.json',JSON.stringify({schema:'radar-lab/1',frames}))
  writeFileSync(process.argv[2]+'/simulation.json',JSON.stringify(windows,null,2))
}
for(const status of [403,404,429,503,200,304]){
  const failed=init(base,['dila']),mock=fake(()=>({status}))
  await passage(failed,mock)
  assert.equal(frame(failed,mock.clock()).coverage,'partial')
  assert.equal(mock.calls.length,1)
}
for(const limit of ['stop','deadline','budget']){
  const run=init(base,['direct'])
  const mock=fake(()=>{
    if(limit==='stop')mock.stop()
    if(limit==='deadline')mock.at(72)
    return {body:rss('old')}
  })
  if(limit==='budget')run.ledger.used=216
  if(limit==='budget')await passage(run,mock)
  else await assert.rejects(passage(run,mock))
  assert.equal(mock.calls.length,limit==='budget'?0:1)
}
const outage=init(base,['status'])
let status='ACTIVE'
const mock=fake(()=>({body:statusPage(status?[{type:'Incident',status,synthetic:true,identifiedAt:base+h/5,
  publishedAt:base+h/5,affectedCountries:['FR']}]:[])}))
for(const [i,value] of ['', 'ACTIVE','RESOLVED'].entries()){
  status=value
  mock.at(i/4)
  await passage(outage,mock)
  const f=frame(outage,mock.clock())
  assert.equal(selection(f.rows,f.now).cards.length,i===1?1:0)
}
assert.throws(()=>link('direct','https://invalid.org/actualites/a'))
assert.throws(()=>index('direct','<rss></rss>'))
const one=index('direct',rss('a'))[0]
assert.equal(index('direct',rss('a').replace('/actualites/a','/actualites/b'))[0].id,one.id)
assert.equal(documentClaim({...one,source:'direct',stamp:'2026-12-02'},old,iso(base)).conflict,true)
assert.deepEqual(deny.attempts,[])
console.log('72 h artificielles · 71 passages, 69 index utilisables, 1 nouveauté, 1 correction, aucun transport réel')
const mixed=index('dila','<rss><item><link>https://entreprendre.service-public.gouv.fr/actualites/A1</link></item><item><link>/particuliers/actualites/A2?xtor=RSS</link><dc:date>2026-12-10T00:00:00+01:00</dc:date></item></rss>')
assert.equal(mixed.length,1)
assert.ok(mixed[0].url.endsWith('A2'))
assert.equal(mixed[0].stamp,'2026-12-10')
const {evaluate}=await import('./review72.mjs')
assert.equal(evaluate({reference:[],review:[]}).precision.ratio,'non mesurable')
const reviewed=evaluate({reference:[{id:'p',published:iso(base),deadline:iso(base+h),expected:true},{id:'missing',expected:true}],
  review:[{id:'p',discovered:true,card:iso(base+h),relevant:true},{id:'p',card:iso(base+h)},
    {id:'p',card:iso(base+h),correction:true},{id:'extra',card:iso(base+h),relevant:false}]})
assert.deepEqual([reviewed.discovery.ratio,reviewed.useful.ratio,reviewed.precision.ratio,reviewed.duplicates,
  reviewed.corrections,reviewed.unknownTime,reviewed.falsePositives],[.5,1,.5,1,1,1,1])

// Exercice du verrou, du journal sur disque et des commandes dans un HOME neuf.
// Pas de lancement connecté : le seul transport, créé avant import, répond en mémoire.
{
  const {mkdirSync,rmSync,readFileSync}=await import('node:fs')
  const home=mkdtempSync(tmpdir()+'/prive72-'),root=home+'/.epargnant-72-v1'
  const cli='scripts/radar-lab/run72.mjs'
  const check=JSON.parse(spawnSync(process.execPath,[cli,'check'],{env:{HOME:home}}).stdout)
  function local(action,offset,expected=0){
    const program=`
      Date.now=()=>${base+offset*h}
      globalThis.fetch=async()=>new Response('',{status:500})
      process.argv=['node','cli',${JSON.stringify(action)},${JSON.stringify(root)},'APPROUVE-${check.fingerprint}']
      await import('./scripts/radar-lab/run72.mjs')
    `
    const child=spawnSync(process.execPath,['--input-type=module','-e',program],{env:{HOME:home}})
    assert.equal(child.status,expected,child.stderr.toString())
    return child
  }
  mkdirSync(root,{mode:0o700})
  try{
    // Échec temporaire sur le premier index, sans attente ni récupération.
    local('start',0)
    local('start',0,1)
    local('tick',0)
    const ledger=()=>JSON.parse(readFileSync(root+'/ledger'))
    assert.equal(ledger().used,2)
    mkdirSync(root+'/lock',{mode:0o700})
    local('tick',1,1)
    local('stop',1)
    rmdirSync(root+'/lock')
    local('tick',2,1)
    assert.equal(ledger().used,2)
    local('resume',71)
    local('tick',72,1)
    local('stop',73)
    local('resume',74,1)
    assert.deepEqual(ledger().slots,[0,11])
    assert.equal(JSON.parse(local('summary',75).stdout).windows.at(-1).missing.length,10)
  }finally{rmSync(home,{recursive:true})}
}

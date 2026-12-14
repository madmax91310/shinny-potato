import assert from 'node:assert/strict'
import {cipherFor,openProfile} from '../src/pages/tweet-bank/vault.js'
import {mergeVault} from '../src/pages/tweet-bank/mergeVault.js'
const codec=await cipherFor('Fictif','exemple secret')
const empty={items:[],reserve:[],drafts:{},dates:{}}
const local={...empty,drafts:{a:{text:'donnée fictive'}}}
const operation=crypto.randomUUID(),profile='b'.repeat(64),scope=':'+profile+':1:'+operation
const data=await codec.seal(local,scope)
await assert.rejects(codec.read(data,scope+'2'))
await assert.rejects(codec.read({...data,cipher:(data.cipher[0]==='z'?'a':'z')+data.cipher.slice(1)},scope))
const remote={...empty,drafts:{a:{favorite:true}},dates:{x:null},reserve:[{status:'42',text:'idée'}]}
const both=mergeVault(empty,local,remote)
assert.deepEqual(both.value,{...remote,drafts:{a:{favorite:true,text:'donnée fictive'}}})
assert.equal(both.conflicts.length,0)
const deleted=mergeVault(local,empty,local)
assert.deepEqual(deleted.value,empty)
assert.equal(mergeVault(empty,local,empty,deleted.tombstones).conflicts.length,1)
assert.equal(mergeVault(local,empty,remote).conflicts.length,1)
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
const raw=JSON.stringify(await codec.seal(local))
const restored=await openProfile('Fictif','exemple secret',false,storage,raw)
assert.deepEqual(restored.value,local)
await assert.rejects(openProfile('Fictif','exemple secret',false,storage,raw))
console.log('Tamper, restore, merge and deletion checks passed.')

// Structural reference only: public IDs and synthetic descriptions, no real private file.
const {TWEETS}=await import('../src/pages/tweet-bank/data.js')
const {planReview,importReview}=await import('../src/pages/tweet-bank/review.js')
const {enrichBank}=await import('../src/pages/tweet-bank/history.js')
const links=new Map()
for(const tweet of TWEETS) for(const post of tweet.xHistory || []) {
  if(!links.has(post.status)) links.set(post.status,{status:post.status,date:post.date,targets:[String(tweet.id)]})
}
const sample=Array.from({length:96},(_,i)=>({
  status:String(800000000000000000n+BigInt(i)),date:'2025-01-01',time:'09:01:02',
  text:'Exemple synthétique '+i,targets:[],category:'Débat',topic:'Test',subtopic:'Test',format:'Débat',reason:'Test',
  review:{title:'Test',source:'Fiction',theme:'Test',check:'Relire',warning:'',opinion:false,state:'À relire'},
  action:i<26?'add':i<55?'link':'reserve',...(i>=26 && i<55 ? [...links.values()][i-26] : {})
}))
const lot={schema:'private-review-1',items:sample}
const plan=planReview(lot,[],[],TWEETS)
assert.deepEqual(['add','link','reserve'].map(k=>plan.filter(p=>p.kind===k).length),[26,29,41])
const imported=importReview(plan,[],[])
assert.equal(new Set([...imported.items,...imported.reserve].map(r=>r.status)).size,96)
assert.equal(enrichBank(TWEETS,imported.items,'all').length,168)
assert(planReview(lot,imported.items,imported.reserve,TWEETS).every(p=>p.kind==='skip'))
assert.equal(TWEETS.length,142)
console.log('96 synthetic rows, 26 additions, 29 links, 41 documents, 142 originals, 168 versions, duplicate import OK')
const repeated=importReview(planReview(lot,imported.items,imported.reserve,TWEETS),imported.items,imported.reserve)
assert.deepEqual(repeated.items,imported.items)
assert.deepEqual(repeated.reserve,imported.reserve)
assert.equal(enrichBank(TWEETS,repeated.items,'all').length,168)
const roundTrip=await codec.read(await codec.seal({...empty,items:repeated.items,reserve:repeated.reserve},scope),scope)
assert.equal(roundTrip.items.length+roundTrip.reserve.length,96)

// Exercise the network boundary with synthetic responses only.
const {githubVault}=await import('../src/pages/tweet-bank/githubVault.js')
const owner={id:54199744,login:'madmax91310'}
const repo={id:123,owner,full_name:'madmax91310/epargnant-libre-coffre',private:true,visibility:'private',
  has_pages:false,fork:false,disabled:false,archived:false,default_branch:'main',permissions:{pull:true,push:true}}
const fake='github_pat_'+'y'.repeat(60)
const signal=new AbortController().signal
const client=githubVault(fake,profile)
const url='https://api.github.com/repos/'+repo.full_name
const win={isSecureContext:true}
win.top=win
Object.defineProperty(globalThis,'window',{value:win,configurable:true})
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true})
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
let status=200,requests=0,writes=0
const root=[{name:'README.md',type:'file'}]
globalThis.fetch=async (target,options)=>{
  requests++
  assert.equal(options.cache,'no-store')
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  assert.equal(options.referrerPolicy,'no-referrer')
  assert(options.headers.Authorization==='Bearer '+fake)
  if (options.method==='PUT') {writes++;return Response.json({},{status:409})}
  if (target==='https://api.github.com/user') return Response.json(owner)
  if (target===url) return Response.json(repo,{status})
  assert.equal(target,url+'/contents?ref=main')
  return Response.json(root)
}
const write={revision:0,operation,envelope:[data.salt,data.iv,data.cipher].join('.')}
await assert.rejects(githubVault('ghp_'+'y'.repeat(50),profile).read(signal),{status:401})
await assert.rejects(client.write({...write,envelope:write.envelope.replace(/=+$/,'')+'x'.repeat(950000)},signal),{status:413})
assert.equal(requests,0)
assert.equal((await client.read(signal)).revision,0)
const sha='a'.repeat(40)
root.push({name:profile+'.json',type:'file',sha})
const baseline=requests
assert.equal(await client.unchanged(sha,signal),true)
assert.equal(requests,baseline+1)
assert.equal(await client.unchanged('b'.repeat(40),signal),false)
root.pop()
assert.equal(await client.unchanged(sha,signal),false)
for (const patch of [{id:987},{owner:{...owner,id:987}},{visibility:'public'},{has_pages:true},
  {permissions:{pull:true,push:false}},{default_branch:'master'},{fork:true}]) {
  const saved={...repo}
  Object.assign(repo,patch)
  await assert.rejects(client.write(write,signal),{status:412})
  Object.assign(repo,saved)
}
root.push({name:'.github',type:'dir'})
await assert.rejects(client.read(signal),{status:412})
root.pop()
assert.equal(writes,0)
await assert.rejects(client.write(write,signal),{status:409})
assert.equal(writes,1)
for (status of [404,500,403]) await assert.rejects(client.read(signal),{status})
const before=requests
await assert.rejects(client.read(signal),{status:429})
assert.equal(requests,before)
console.log('Target, token type, conditional write, size, denial, backoff and cache controls OK')

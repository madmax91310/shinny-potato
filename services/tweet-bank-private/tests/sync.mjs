import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.js'
import {cipherFor,openProfile} from '../../../src/pages/tweet-bank/vault.js'
import {mergeVault} from '../../../src/pages/tweet-bank/mergeVault.js'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0002_vaults.sql','utf8'))
const DB={prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)}}}}}}
const call=(user,body,origin='https://private.test')=>worker.fetch(new Request('https://private.test/api/vault',{
  method:body?'POST':'GET',headers:{...(user && {'oai-authenticated-user-id':user}),Origin:origin,'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined}),{DB})
assert.equal((await call(null)).status,401)
const {account}=await (await call('a')).json()
const other=await (await call('b')).json()
const codec=await cipherFor('Fictif','exemple secret')
const empty={items:[],reserve:[],drafts:{},dates:{}}
const local={...empty,drafts:{a:{text:'donnée fictive'}}}
const operation=crypto.randomUUID(),profile='b'.repeat(64),scope=':'+profile+':1:'+operation
const data=await codec.seal(local,scope)
const envelope=[data.salt,data.iv,data.cipher].join('.')
const write={action:'write',account,operation,revision:0,profile,envelope}
assert.equal((await call('a',write,'https://other.test')).status,403)
assert.equal((await call('b',write)).status,403)
assert.equal((await call('a',{...write,envelope:'plaintext'})).status,400)
assert.equal((await call('a',{...write,envelope:'a'.repeat(1510100)})).status,413)
for(let n=0;n<2;n++) assert.deepEqual(await (await call('a',write)).json(),{operation,revision:1})
assert.equal((await call('a',{...write,operation:crypto.randomUUID()})).status,409)
const read={action:'read',account,revision:0,profile}
for(const [user,body] of [['b',{...read,...other}],['a',{...read,profile:'c'.repeat(64)}]])
  assert.deepEqual(await (await call(user,body)).json(),{revision:0})
const result=await call('a',read)
assert.equal(result.headers.get('Cache-Control'),'no-store')
assert.equal((await result.json()).envelope,envelope)
assert(!JSON.stringify(sql.prepare('select * from vaults').all()).includes('fictive'))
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
console.log('Vault isolation, retries, CAS, quota, tamper, restore, merge and deletion checks passed.')

// Structural reference only: public IDs and synthetic descriptions, no real private file.
const {TWEETS}=await import('../../../src/pages/tweet-bank/data.js')
const {planReview,importReview}=await import('../../../src/pages/tweet-bank/review.js')
const {enrichBank}=await import('../../../src/pages/tweet-bank/history.js')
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

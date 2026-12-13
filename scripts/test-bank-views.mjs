import assert from 'node:assert/strict'
import {metric,matchesView} from '../src/pages/tweet-bank/selection.js'
import {openProfile} from '../src/pages/tweet-bank/vault.js'
import {selectBank} from '../src/pages/tweet-bank/lib.js'
import {enrichBank} from '../src/pages/tweet-bank/history.js'
import {groupTweetVariants} from '../src/lib/tweet-discovery.js'

const row={action:'add',targets:[],status:'100000000000000011',date:'2025-01-10',text:'Fiction',
  winner:true,guide:true,likes:10,reposts:0,impressions:50,replies:2,tool:'sheet',coverage:'partial'}
for(const tool of ['brokers','fund','duel']){
  assert(!matchesView({...row,tool},'guides'))
  assert(matchesView({...row,tool},'winners'))
}
for(const tool of ['performance','sheet','insurance','dca','simulation','budget','investor','index','france']){
  assert(matchesView({...row,tool},'guides'))
  assert(!matchesView({...row,tool,coverage:'full'},'guides'))
}
assert.equal(metric(row,'engagement'),24)
for(const patch of [{impressions:0},{replies:null},{likes:null}]) assert.equal(metric({...row,...patch},'engagement'),null)
const second={...row,status:'100000000000000012',text:'Fiction B',likes:20,impressions:null,tool:'brokers',favorite:true}
const groups=groupTweetVariants(enrichBank([], [row,second],'all'))
const select=(view,metric,period)=>selectBank(groups,{}, {view,metric,period},'2026-01-01').map(g=>g.text)
assert.deepEqual(select('winners','likes'),['Fiction B','Fiction'])
assert.deepEqual(select('guides'),['Fiction'])
assert.deepEqual(select('favorites'),['Fiction B'])
assert.deepEqual(select('winners','impressions'),['Fiction'])
assert.deepEqual(select('winners','reposts').sort(),['Fiction','Fiction B'])
assert.deepEqual(select('winners','bookmarks'),[])
assert.deepEqual(select('winners','likes','2025-02'),[])
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const storage=store()
const name='fiction',pass='very fictitious'
const first=await openProfile(name,pass,true,storage)
const other=await openProfile(name,pass,false,storage)
const data={items:[row],drafts:{a:{favorite:true}},dates:{b:'2025-04-04'}}
await first.save(data)
await assert.rejects(other.save(other.value),/autre onglet/)
const raw=first.exportRaw()
assert(!raw.includes('Fiction'))
await assert.rejects(openProfile(name,'wrong phrase',false,storage))
await assert.rejects(openProfile('other',pass,false,store(),raw))
await assert.rejects(openProfile(name,pass,false,storage,raw))
assert.deepEqual((await openProfile(name,pass,false,store(),raw)).value,data)
assert.deepEqual((await openProfile(name,pass,false,storage)).value,data)
assert.deepEqual((await openProfile('other',pass,true,storage)).value.items,[])
console.log('Views, coverage, missing values, local encryption, cross-tab conflicts and restore OK')

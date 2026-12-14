import assert from 'node:assert/strict'
import {applyHistory,previewHistory,enrichBank,monthsAgo,score,uniquePosts} from '../src/pages/tweet-bank/history.js'
import {selectBank} from '../src/pages/tweet-bank/lib.js'
import {groupTweetVariants} from '../src/lib/tweet-discovery.js'

const example = {status:'100000000000000001',date:'2026-03-31',time:'12:00:00',likes:0,reposts:0,
  category:'Engagement & débat',topic:'Budget',subtopic:'Courses',format:'Débat',text:'Fiction A',reason:'Relecture',targets:[],action:'add'}
const link = {...example,action:'link',targets:['sample'],status:'100000000000000002',likes:23}
const old = {id:'sample',text:'Texte local',last_published:'',favorite:true,
  xHistory:[{status:link.status,date:link.date}],notes:'Important'}
const initial = [old,{id:'unknown',text:'Sans date'}]
const saved = structuredClone(initial)
const file = {schema:'local-x-1',items:[example,link,{...link,targets:['absent'],status:'100000000000000003'}]}
const order = new Set(file.items.map(x=>x.status))
const first = previewHistory(file,[],initial)
assert.deepEqual(first.map(p=>p.kind),['add','link','conflict'])
const before = []
const items = applyHistory(before,first,order)
assert.equal(items.length,2)
assert.deepEqual(applyHistory(items,previewHistory(file,items,initial),order),items)
assert.equal(previewHistory({...file,items:[{...example,likes:1}]},items,initial)[0].kind,'conflict')
assert.throws(()=>previewHistory({...file,items:[{...example,date:'2026-02-31'}]},[],initial))
assert.equal(enrichBank(initial,items,'initial').length,2)
assert.equal(enrichBank(initial,items,'recovered').length,1)
assert.equal(enrichBank(initial,items,'initial')[0].last_published,'')
assert.equal(monthsAgo('2024-05-31',3),'2024-02-29')
assert.equal(monthsAgo('2026-03-31',6),'2025-09-30')
assert.equal(monthsAgo('2024-02-29',12),'2023-02-28')
assert.equal(score(example),0)
assert.equal(score({...example,likes:null}),null)
assert.equal(uniquePosts([example,example]).length,1)
const all = groupTweetVariants(enrichBank(initial,items,'all'))
const select = filters=>selectBank(all,{},filters,'2026-06-30').map(x=>x.id)
assert.deepEqual(select({best:true}),['sample','recovered:'+example.status])
assert.deepEqual(select({once:true,subtopic:'Courses',period:'2026-03'}),['recovered:'+example.status])
assert.deepEqual(select({age:3}),[])
assert.deepEqual(select({age:6}),[])
assert.deepEqual(select({period:'2026-04'}),[])
assert.deepEqual(select({best:true,first:true}),[])
assert.deepEqual(select({unpublished:true}),['sample','unknown'])
assert.equal(selectBank(all,{}, {age:3},'2026-07-01').length,1)
assert.deepEqual(enrichBank(initial,before,'initial'),saved)
assert.deepEqual(initial,saved)
console.log('Local history: preview, duplicate prevention, conflicts, rollback, score, filters and calendar boundaries passed.')

// Validation séparée. Trois captures locales brutes, aucun téléchargement.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {bulletin,theme} from './bulletins.mjs'
import {init,passage} from './pilot72.mjs'
import {sha} from './indexes72.mjs'
import reference from '../../docs/radar-qualification-reference.json' with {type:'json'}
const path=process.argv[2]
if(!path)throw Error('Dossier local de captures requis')
globalThis.fetch=()=>{throw Error('Hors ligne')}
const names=['amf','cop','med']
const captures=['amf22.raw','xml3','amf27.raw'].map((name,i)=>{
  const body=readFileSync(join(path,name),'utf8')
  assert.equal(sha(body),reference.sha[i])
  return body
})
const facts=names.map((k,i)=>bulletin(k,captures[i]))
const result=reference.archives.map(([source,id,date,family,expected,target])=>{
  const item=facts[names.indexOf(source)].find(r=>r.id===id)
  const predicted=item?theme(item.title):null
  return {source,id,date,family,expected,target,found:!!item,predicted,missed:!!expected&&!predicted,
    falsePositive:!expected&&!!predicted,delay:'non mesurable'}
})
let now=Date.parse('2026-12-13T17:05:10Z')
const s=init(now,names)
await passage(s,{clock:()=>now,check(){},save(){},wait:n=>{now+=n},read(k){
  const i=names.indexOf(k)
  return {status:200,body:captures[i],age:[10572,null,10620][i],modified:'Sun, 13 Dec 2026 '+['14:05:30','01:41:12','14:08:01'][i]+' GMT'}
}})
assert.deepEqual(s.passes[0].errors,[])
assert.equal(s.lab.journal.length,0)
console.log(JSON.stringify({reference:sha(JSON.stringify(reference)),stock:s.passes[0].notices,
  proposals:s.lab.journal.length,bytes:Buffer.byteLength(JSON.stringify(s)),result},null,2))

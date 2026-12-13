import assert from 'node:assert/strict'
import scope from './scope72.json' with {type:'json'}
import {bulletin,permit} from './bulletins.mjs'
import {init,passage,report,frame} from './pilot72.mjs'
import {notice} from './etf-notice.mjs'
import {selection} from '../../src/pages/editorial-radar/selection.js'
globalThis.fetch=()=>{throw Error('Interdit')}
const start=Date.parse('2026-12-10T09:00:00Z'),hour=3600000
let t=start
const calls=[]
const issue=(id,title,modified='')=>'<RefActualite LienPublication="'+id+
  '" audience="Particuliers" datePremiereMiseEnLigne="2026-12-08" '+(modified?'dateMaj="'+modified+'"':'')+
  '><Titre>'+title+'</Titre></RefActualite>'
const doc=(time,items)=>'<IndexActualite><dc:date>'+new Date(time).toISOString()+'</dc:date>'+items+'</IndexActualite>'
const entry=(id,title,date,extra='')=>'<item><title>'+title+'</title><link>https://www.amf-france.org/fr/dossier/'+id+
  '?at_medium=RSS</link><description>'+extra+'</description><pubDate>'+new Date(date).toUTCString().replace('GMT','+0000')+'</pubDate></item>'
const rss=(k,items)=>'<rss><channel><link>'+scope.sources[k][2]+'</link>'+items+'</channel></rss>'
const mock={clock:()=>t,check(){},save(){},wait:n=>{t+=n},authorize:(k,url)=>permit(scope,scope.live,k,url),
  read(k,url){
    calls.push(url)
    const n=(t-start)/(6*hour)
    const modified=new Date(t).toUTCString()
    if(k==='cop')return {status:200,modified,body:doc(t,issue('A1',n<4?'Taux du LEP':'Nouveau taux du LEP',n<4?'':'2026-12-11'))}
    if(n===2)return {status:200,age:21601,modified,body:rss(k,entry('vieux','PEA',start))}
    const items=entry('1','ETF et PEA',start-hour)+
      (n>=1?entry('2','ETF et fiscalité',start+5*hour)+entry('3','PEA ancien',start-24*hour):'')
    return {status:200,modified,body:rss(k,items)}
  }}
for(const k of ['direct','status','revolut','dila','med','ecb','bourso']){
  const bad=init(start,[k])
  await passage(bad,mock)
  assert.equal(frame(bad,t).coverage,'partial')
  assert.equal(calls.length,0)
}
for(const config of [null,{}, {...scope,live:['cop']},{...scope,budget:{}},{...scope,sources:{}}])
  assert.throws(()=>permit(config,scope.live,'cop',scope.sources.cop[2]))
assert.throws(()=>permit(scope,scope.live,'amf',scope.sources.amf[2]+'?x=1'))
assert.throws(()=>bulletin('amf',rss('amf','')))
const s=init(start)
for(let i=0;i<12;i++){
  t=start+i*6*hour
  await passage(s,mock)
  const f=frame(s,t)
  if(i===0)assert.equal(f.rows.length,0)
  if(i===1)assert.equal(selection(f.rows,f.now).cards.length,1)
  if(i===2)assert.equal(f.coverage,'partial')
  if(i===3)assert.equal(f.coverage,'complete')
}
assert.equal(s.lab.journal.length,2)
assert.equal(s.lab.journal[1].stage,'correction')
assert.equal(s.lab.journal[1].dates.publication,'2026-12-08')
assert.equal(s.lab.journal[1].published,'2026-12-11')
assert.equal(calls.length,15)
const final=report(s,s.end).at(-1)
assert.equal(final.availability.cop.valid,3)
assert.equal(final.availability.amf.valid,11)
t=s.end
await assert.rejects(passage(JSON.parse(JSON.stringify(s)),mock),/fenêtre/)
assert.equal(calls.length,15)
const overlap=init(start,['amf','med'])
t=start
await passage(overlap,{...mock,authorize:undefined,read:k=>({status:200,modified:new Date(t).toUTCString(),
  body:rss(k,entry('1','PEA',start-hour,k))})})
assert.equal(overlap.passes[0].notices.med.duplicates,1)
assert.equal(Object.keys(overlap.bulletins).length,1)

// ISIN réel pour tester la clé. Données de test fictives, aucune décision concernant ces fonds.
const product={isin:'IE0002XZSHO1',share:'Acc',market:'XPAR',currency:'EUR'}
const base={...product,announced:'2026-12-01',effective:'2027-01-03',proofVerified:true}
const fee={kind:'fee',before:20,after:10,unit:'bps/year'}
for(const n of [fee,{kind:'pea',before:true,after:false},{kind:'pea',before:false,after:true},
  {kind:'benchmark',before:'indice A',after:'indice B'},{kind:'merger',destination:'FR001400U5Q4'},
  {kind:'liquidation',scope:'fund'}])assert.equal(notice(product,{...base,...n}),'candidat')
for(const error of [{share:'Dist'},{market:'XETR'},{currency:'USD'},{isin:'IE0002XZSHO0'},
  {announced:null},{effective:'2026-02-29'},{proofVerified:false},{unit:'%'},
  {kind:'liquidation',scope:'listing'},{kind:'merger'}])
  assert.equal(notice(product,{...base,...fee,...error}),'à vérifier')
for(const kind of ['aum','nav','weight','holdings','factsheet','performance'])
  assert.equal(notice(product,{...base,kind}),'technique')
assert.equal(notice(product,{...base,kind:'delisting'}),'radiation locale')
console.log('Deux canaux, 15 requêtes simulées, blocage préalable, révision, doublons, péremption, 6 candidats ETF fictifs.')

// Parcours mobile de l'index XML. Aucune adresse de détail n'est lue.
{
  const fresh=init(start),frames=[]
  for(let i=0;i<=9;i++){
    t=start+i*6*hour
    await passage(fresh,{...mock,read(k){
      if(k==='amf'&&i===9)return {status:503,body:''}
      const revised=i>=8
      const extra=i<4?'':issue('A00000',revised?'Rectification fictive du taux du Livret A':'Livret A fictif · 0,20 %',
        revised?'2026-12-12':'').replace('2026-12-08','2026-12-11')
      return {status:200,modified:new Date(t).toUTCString(),body:k==='cop'?
        doc(t,issue('A00001','Stock')+extra):rss('amf',entry('1','Stock',start-hour))}
    }})
    if([4,8,9].includes(i)){
      const f=frame(fresh,t)
      assert.equal(selection(f.rows,f.now,{},f.coverage).cards.length,1)
      frames.push(structuredClone(f))
    }
  }
  assert.equal(frames[2].coverage,'partial')
  assert.equal(frames[1].rows.at(-1).stage,'correction')
  if(process.argv[2]){
    const {writeFileSync}=await import('node:fs')
    writeFileSync(process.argv[2]+'/demo.json',JSON.stringify({schema:'radar-lab/1',frames}))
  }
}

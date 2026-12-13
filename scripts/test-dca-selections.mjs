import assert from 'node:assert/strict'
import {ALL_PROFILES,PROFILES,CONTROVERSIAL_PROFILES} from '../src/pages/dca-profiles/data.js'
import {prepareProfile,validateProfile,references,analyzeProfile} from '../src/pages/dca-profiles/engine.js'
import {assetKind,searchAssets,filterProfiles,readSaved,writeSaved,SAVED_KEY} from '../src/pages/dca-profiles/management.js'
import {buildTweetText,pickUnseenProfile} from '../src/pages/dca-profiles/lib.js'
assert.equal(PROFILES.length,100)
assert.equal(CONTROVERSIAL_PROFILES.length,50)
assert.equal(ALL_PROFILES.length,170)
assert.equal(new Set(ALL_PROFILES.map(p=>p.id)).size,170)
const prepared=ALL_PROFILES.map(prepareProfile)
assert.deepEqual(filterProfiles(prepared,{}).map(p=>p.id),PROFILES.map(p=>p.id))
assert.equal(CONTROVERSIAL_PROFILES.filter(p=>p.age>=19&&p.age<=30).length,40)
let differentFlows=0
const banned=/polémique|controversial|problématique|risqué|provocat|fictif|simulé|inventé|profil pédagogique|abonné.*envoy|concentr|recouvrement|diversification|ETF principal/i
for(const raw of CONTROVERSIAL_PROFILES){
 const p=prepareProfile(raw)
 assert.deepEqual(validateProfile(p),[],p.id)
 assert.equal(p.lines.reduce((s,l)=>s+l.weight,0),100,p.id)
 assert.equal(p.lines.reduce((s,l)=>s+l.amount,0),raw.monthly,p.id)
 assert(p.monthly>0&&p.monthly<=p.income,p.id)
 assert(p.lines.every(l=>Number.isInteger(l.amount)&&l.amount>0&&references[l.asset]?.isin===l.isin),p.id)
 assert(!p.lines.some(l=>/leveraged|daily.*2x|CFD|short/i.test(references[l.asset].name)),p.id)
 assert.equal(new Set(p.lines.map(l=>l.isin)).size,p.lines.length,p.id)
 assert(!p.family&&!p.location,p.id)
 if(p.lines.some(l=>Math.abs(l.weight-l.amount/p.monthly*100)>.01))differentFlows++
 const tweet=buildTweetText(p)
 assert(!banned.test(tweet),`${p.id}: public category or commentary`)
 assert(tweet.includes(p.job)&&tweet.includes(`${p.age} ans`)&&tweet.includes('💼 Son portefeuille'),p.id)
 assert(tweet.endsWith('Pas un conseil financier'))
 assert(tweet.includes("? 👇") && !tweet.includes("Que pensez-vous du DCA"))
 const analysis=analyzeProfile(p)
 assert.deepEqual(analysis.errors,[],p.id)
 for(const field of ['countries','sectors']){
  const neutral=p.lines.filter(l=>['btc','eth','gold','silver'].includes(l.asset)).reduce((s,l)=>s+l.weight,0)
  assert(analysis[field].neutralWeight>=neutral-1e-6,p.id)
 }
}
assert(differentFlows>=45)
assert(new Set(CONTROVERSIAL_PROFILES.map(p=>p.lines.map(l=>l.asset).sort().join('|'))).size>=48)
assert.equal(new Set(CONTROVERSIAL_PROFILES.map(p=>p.lines.map((l,i)=>`${l.asset}:${p.holdings[i]}:${l.amount}`).sort().join('|'))).size,50)
// Independent review of the prepared catalogue. An unfamiliar line must fail explicitly.
const reviewed={
 etf:'world europe sp500 nasdaq equalweight emerging allworld acwi dividend small quality emexchina momentum smallvalue minvol emsmall value multifactor IE00BFY0GT14 IE00BJ0KDQ92 IE00BFMXXD54 FR0011871110',
 thematic:'timber water robotics cybersecurity energy ai cloud healthcare semiconductors agribusiness infrastructure reit industrials discretionary utilities IE00BLCHJB90 FR0011869304 materials',
 equity:'airliquide lvmh deere costco walmart microsoft adobe schneider asml novo total pepsico amd nintendo disney nvidia apple alphabet vinci airbus sony sanofi tesla loreal palantir axa bnp coinbase amazon safran allianz renault michelin danone shell broadcom eli-lilly saintgobain legrand stockFR0000133308 hermes stockFR0010208488',
 etp:'btc eth', metal:'gold silver', crypto:'crypto-btc crypto-eth', savings:'fonds-euros livret-a',
}
const expectedKinds=new Map()
for(const [kind,ids] of Object.entries(reviewed))for(const id of ids.split(' ')){
 assert(!expectedKinds.has(id),id)
 expectedKinds.set(id,kind)
 assert.equal(assetKind(id),kind,id)
}
assert.deepEqual(new Set(prepared.flatMap(p=>p.lines.map(l=>l.asset))),new Set(expectedKinds.keys()))
assert.equal(assetKind('manual:inconnu'),'unknown')
assert.equal(assetKind('staples'),'thematic')
assert.equal(assetKind('IE000YU9K6K2'),'thematic')
assert.equal(assetKind('GB00B15KXQ89'),'etc')
assert.deepEqual(searchAssets('','crypto').sort(),['crypto-btc','crypto-eth','crypto-tao','crypto-xrp'])
assert.deepEqual(searchAssets('','savings').sort(),['compte-a-terme','fonds-euros','ldds','lep','liquidites','livret-a','pel'])
assert.deepEqual(searchAssets('','etp').sort(),['CH0454664001','DE000A27Z304','GB00BJYDH287','btc','eth'])
assert.deepEqual(searchAssets('','metal').sort(),['FR0013416716','IE00B4556L06','IE00B4LHWP62','IE00B579F325','JE00B1VS3770','gold','silver'])
const funds=searchAssets('','etf')
assert(funds.includes('robotics') && funds.includes('world'))
for(const id of searchAssets('')) {
 assert(['equity','etf','thematic','metal','crypto','savings','etp','etc'].includes(assetKind(id)),id)
 if(['crypto','savings','etp','metal','etc'].includes(assetKind(id)))assert(!funds.includes(id),id)
}
const {buildFilterIndex}=await import('./build-dca-filter-index.mjs')
const {default:index}=await import('../src/pages/dca-profiles/filter-index.json',{with:{type:'json'}})
assert.deepEqual(index,buildFilterIndex(),'Regenerate with node scripts/build-dca-filter-index.mjs')

// Exact ordered membership, including empty sets, mixed portfolios and multiple matches.
const used=prepared.filter((_,i)=>i%2===0).map(p=>p.id)
for(const selection of ["classic","controversial","flows"])for(const budget of ['','small','medium','large','high'])for(const lines of ['',2,3,4,5])for(const kind of ['',...Object.keys(reviewed)])for(const unused of [false,true]){
 const filters={selection,budget,lines,kind,unused}
 const pool=filterProfiles(prepared,filters,used)
 const expected=prepared.filter(p=>{
  const bracket=['small','medium','large','high'][[200,500,1000,Infinity].findIndex(max=>p.monthly<=max)]
  const types=p.lines.map(l=>expectedKinds.get(l.asset))
  return p.selection===selection && (!budget||budget===bracket) && (!lines||p.lines.length===lines)
   && (!kind||types.includes(kind)||(kind==='etf'&&types.includes('thematic'))) && (!unused||!used.includes(p.id))
 })
 assert.deepEqual(pool.map(p=>p.id),expected.map(p=>p.id),JSON.stringify(filters))
 const next=pickUnseenProfile(pool,'absent',new Set(),()=>0)
 assert(!next||pool.includes(next))
}
assert.deepEqual(filterProfiles(prepared,{selection:'controversial',unused:true},CONTROVERSIAL_PROFILES.map(p=>p.id)),[])
const storage={value:null,getItem(){return this.value},setItem(_k,v){this.value=v}}
const legacy=prepareProfile(PROFILES[0]);delete legacy.selection
storage.setItem(SAVED_KEY,JSON.stringify({version:2,items:[{id:'legacy',title:'Ancienne sauvegarde',profile:legacy,draft:'Texte conservé',field:'countries'}]}))
assert.equal(readSaved(storage)[0].profile.selection,'classic')
assert.equal(readSaved(storage)[0].draft,'Texte conservé')
const item={id:'new',title:'Nouvelle sauvegarde',profile:prepareProfile(CONTROVERSIAL_PROFILES[0]),draft:'Texte édité',field:'sectors'}
writeSaved(storage,[item]);assert.deepEqual(readSaved(storage),[item])
console.log('Profils DCA : chiffres, supports, exports neutres, 1 200 combinaisons de filtres/tirages et anciennes sauvegardes validés.')

import { createHash } from 'node:crypto'
import { publicationBasis, changedFields } from '../src/pages/dca-profiles/review.js'
const tweets=prepared.map(buildTweetText)
const hooks=tweets.slice(0,150).map(text=>text.split('\n').slice(0,3))
assert.equal(createHash('sha256').update(JSON.stringify(hooks)).digest('hex'),'f063097c2e2b607acd21158aff6efdbaa0ffe8dc1ec1f26760d828c1de5cb34f')
assert.equal(new Set(tweets.map(text=>text.split(' 👇')[0].split('\n').at(-1))).size,170)
assert(tweets.every(text=>text.includes('? 👇')&&!/profil fictif|undefined|\bNaN\b|\\n/i.test(text)))
const flows=filterProfiles(prepared,{selection:'flows'})
assert.equal(flows.length,20)
for(const profile of flows){
 assert.deepEqual(validateProfile(profile),[])
 assert(profile.lines.some(l=>l.weight>0 && l.amount===0))
 assert(profile.monthly>0 && profile.monthly<=profile.income)
 const tweet=buildTweetText(profile)
 assert(tweet.includes('Sans nouveau versement')&&!tweet.includes('→ 0 €'))
 assert(buildTweetText({...profile,lines:profile.lines.map(l=>({...l,amount:l.amount+1}))}).includes('Que pensez-vous du DCA'))
}
assert(tweets[0].includes('ETP Bitcoin'))
assert(!buildTweetText(flows[0]).includes('ETP Bitcoin'))
const original=publicationBasis(prepared[0])
assert.deepEqual(changedFields(publicationBasis({...prepared[0],exposureLimit:6}),original),[])
assert.deepEqual(changedFields(publicationBasis({...prepared[0],income:4400}),original),['présentation'])
assert.deepEqual(changedFields(publicationBasis({...prepared[0],lines:prepared[0].lines.map(l=>({...l,amount:0}))}),original),['versements'])

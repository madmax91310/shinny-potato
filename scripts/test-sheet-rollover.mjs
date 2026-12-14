import assert from 'node:assert/strict'
import { fromLevels, convertPeriods, sheetPeriods } from '../src/data/sheet-periods.js'
import { ETFS, ETF_PUBLICATION_DATA } from '../src/pages/etf-sheets/records.js'
import { publication } from '../src/pages/etf-sheets/publication.js'
import { getPresentationCopy } from '../src/pages/etf-sheets/editorial.js'
const levels={currency:'USD',field:'nav-total-return',points:[['2025-01',50],['2025-10',80],['2025-12',100],['2026-01',100]]}
assert.deepEqual(fromLevels({...levels,periodEnd:'2025-12'}).values,[null,null,null])
const jan=fromLevels({...levels,periodEnd:'2026-01'})
assert.deepEqual(jan.values,[0,25,100])
assert.equal(jan.asOf,'2026-01-31')
const fx=usd=>({rates:{EUR:1,USD:usd}})
assert.deepEqual(convertPeriods(jan,'EUR',{'2025-12':fx(1),'2026-01':fx(2)}).values,[-50,null,null])
assert.deepEqual(sheetPeriods('NEW000000001','Test',null),{})
const etf=getPresentationCopy(ETFS.find(x=>x.isin==='FR001400U5Q4'))
const d=ETF_PUBLICATION_DATA[etf.isin]
const now=new Date(d.checkedAt+'T12:00Z')
const check=period=>publication(etf,etf.listing,now,{...d,periods:{EUR:period}})
assert(check({...d.periods.EUR,values:[null,null,null]}).blocked)
assert(check({...d.periods.EUR,asOf:'1998-01-31'}).blocked)
assert(check({...d.periods.EUR,checkedAt:'2099-12-01'}).blocked)
assert(publication({...etf,isin:'NEW000000001'},etf.listing,now,d).blocked)
assert(!check(d.periods.EUR).blocked)
console.log('Changement de mois et d’année, zéro, conversion partielle, nouvelle part, preuves vides, périmées, futures et retour à la normale vérifiés.')
for(const change of [{conflict:true},{checkedAt:'2000-01-01'},{eligible:null}]) {
  assert.equal(publication(etf,etf.listing,now,{...d,pea:{...d.pea,...change}}).pea,'PEA à vérifier')
}

// Advance the validated inputs, never the timestamps in the real registry.
for(let step=0;step<6;step++){
  const today=new Date(Date.UTC(2026,11+step,10,12))
  const checkedAt=today.toISOString().slice(0,10)
  const asOf=new Date(Date.UTC(2026,11+step,0)).toISOString().slice(0,10)
  const fresh={...d,checkedAt,listings:d.listings.map(l=>({...l,checkedAt})),
    pea:{...d.pea,checkedAt},periods:{EUR:{...d.periods.EUR,checkedAt,asOf,values:[step,-step,step+1]}}}
  const run=(diff={})=>publication(etf,etf.listing,today,{...fresh,...diff})
  const m=run()
  assert(!m.blocked && m.note.includes(asOf.split('-').reverse().join('/')))
  assert.deepEqual(run(),m)
  assert(run({fee:fresh.fee+1}).blocked)
  assert(run({periods:{EUR:{...fresh.periods.EUR,values:'changed schema'}}}).blocked)
  assert(run({periods:{EUR:{...fresh.periods.EUR,values:[1,Infinity,3]}}}).blocked)
  assert(run({periods:{EUR:{...fresh.periods.EUR,currency:'USD'}}}).blocked)
  assert(run({inception:checkedAt}).blocked)
  const ago=n=>new Date(today.getTime()-86400000*n).toISOString().slice(0,10)
  for(const n of [93,94]){
    assert.equal(Boolean(run({checkedAt:ago(n)}).blocked),n>93)
    assert.equal(Boolean(run({listings:fresh.listings.map(l=>({...l,checkedAt:ago(n)}))}).blocked),n>93)
    const result=run({pea:{...fresh.pea,checkedAt:ago(n)}})
    if(n>93) assert.doesNotMatch(result.long.replace(etf.name,""),/\bPEA\b/)
    assert.equal(result.long.includes('🏦 PEA :'),n<=93)
  }
  for(const n of [7,8]) assert.equal(Boolean(run({aum:{...d.aum,checkedAt:ago(n),asOf:ago(10)}}).assets),n<=7)
  for(const n of [62,63]){
    assert.equal(Boolean(run({aum:{...d.aum,checkedAt,asOf:ago(n)}}).assets),n<=62)
    assert.equal(Boolean(run({holdings:{...d.holdings,asOf:ago(n)}}).rank),n<=62)
    assert.equal(Boolean(run({periods:{EUR:{...fresh.periods.EUR,asOf:ago(n)}}}).blocked),n>62)
  }
  assert.deepEqual(run(),m)
}
console.log('Six clôtures de novembre à avril, limites par champ, conflits et reprise OK')
for(const isin of ['IE00BD6FTQ80','IE00BM8R0J59']){
  const share=getPresentationCopy(ETFS.find(x=>x.isin===isin))
  const model=publication(share,share.listing,new Date('2026-12-13T12:00Z'))
  if(!model.blocked && !share.swapFee){
    assert.equal(model.long.includes('0,15 % par an pour le swap'),isin==='IE00BD6FTQ80')
    assert.ok(model.reservations.some(r=>r.includes('swap')))
    assert.ok(!model.long.includes('-0,02 % par an'))
  }
}
const japan=getPresentationCopy(ETFS.find(x=>x.isin==='LU1875395870'))
const yen=publication(japan,japan.listing,new Date('2026-12-13T12:00Z'))
if(!yen.blocked){
  assert.match(yen.structure,/Couverture de change/)
  assert.match(yen.long,/couverture en euros/)
  assert.doesNotMatch(yen.long,/parts non couvertes/)
}

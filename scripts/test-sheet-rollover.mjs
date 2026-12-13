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

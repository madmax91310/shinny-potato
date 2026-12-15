import assert from 'node:assert/strict'
import { imageDate } from '../../src/lib/imageDate.js'
import { renderFlowImage } from '../../src/pages/etf-flows/image.js'
import { parseFlow } from '../../src/lib/etf-flows.js'
import { portfolioCompanies } from '../../src/pages/dca-profiles/companies.js'

for (const date of [null, undefined, '', '2026-02-29']) assert.throws(() => imageDate(date))
assert.equal(imageDate('2028-02-29'), '29/02/2028')

function bars(...amounts) {
  const calls = []
  const ctx = {
    fillText(){}, measureText(){return {width:100}},
    fillRect(x,y,w,h){ if(h===26) calls.push([x,w]) }
  }
  globalThis.document = {createElement:()=>({getContext:()=>ctx})}
  try {
    const data = {start:'2025-01-01',end:'2025-01-02',currency:'EUR',universe:{label:'Test',productTypes:['ETF']}}
    renderFlowImage(data,amounts.map((amount,i)=>({label:'Test',amount,group:i?'sector':'asset'})))
    return calls
  } finally { delete globalThis.document }
}
const m = parseFlow('+1 MEUR').amount, md = parseFlow('+1 MdEUR').amount
assert.equal(md/m,1000)
assert.deepEqual(bars(m,md,-md,0,m),[[600,.53],[600,530],[70,530],[600,0],[600,.53]])
assert.deepEqual(bars(0),[[600,0]])
assert.deepEqual(bars(-.1,.1),[[70,530],[600,530]])
assert(Math.abs(bars(1,1e15)[0][1]*1e15-530)<1e-10)
for (const bad of [null,undefined,NaN,Infinity]) assert.throws(()=>bars(1,bad),/Montant/)

const isin='IE00B5BMR087', now=new Date('2026-01-10T12:00Z')
function analyze(weight,second) {
  const rows=[{name:'A',isin:'US0378331005',weightPct:60},{name:'B',isin:'US5949181045',weightPct:second}]
  const h={basis:'fund',asOf:'2026-01-09',complete:true,sourceUrl:'https://example.org/',rows}
  return portfolioCompanies([{asset:'fund',isin,weight}],{fund:{isin}},second?{fund:h}:{},now)
}
assert.equal(analyze(60,40).portfolioWeight,60)
assert.equal(analyze(100,40).coverage,100)
const gross=analyze(100,40.02789925)
assert.equal(gross.portfolioWeight,100)
assert(Math.abs(gross.coverage-100.02789925)<1e-10)
assert(!gross.complete)
for(const result of [analyze(100),analyze(100,43),analyze(101,40)]) assert.deepEqual(result.rows,[])
console.log('Flux, poids des supports, expositions et dates vérifiés.')

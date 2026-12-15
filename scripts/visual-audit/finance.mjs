import assert from 'node:assert/strict'
import { imageDate } from '../../src/lib/imageDate.js'
import { portfolioCompanies } from '../../src/pages/dca-profiles/companies.js'

for (const date of [null, undefined, '', '2026-02-29']) assert.throws(() => imageDate(date))
assert.equal(imageDate('2028-02-29'), '29/02/2028')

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
console.log('Poids des supports, expositions et dates vérifiés.')

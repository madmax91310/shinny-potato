import assert from 'node:assert/strict'
import {selectBank, daysSince} from '../src/pages/tweet-bank/lib.js'
import {groupTweetVariants} from '../src/lib/tweet-discovery.js'

const a = {id:'a', text:'Épargne', category:'Question dimanche', variantGroup:'pair', copyReady:true}
const b = {id:'b', text:'PEA ETF et diversification', variantGroup:'pair', copyReady:false}
const groups = groupTweetVariants([{...a,last_published:'2026-03-01'}, b])
const choose = (filters,today='2026-04-15') => selectBank(groups,{b:{favorite:true}},filters,today)
assert.equal(choose({state:'ready'},'2026-04-14').length,0)
for (const day of ['2026-04-15','2026-04-16']) {
  assert.equal(choose({state:'ready',search:'epargne'},day).length,1)
  assert.equal(choose({state:'ready',outside:true},day).length,0)
}
assert.equal(daysSince('2026-10-01','2026-11-15'),45)
assert.equal(choose({state:'reuse',favorite:true}).length,0)
assert.equal(choose({state:'review',topic:'Diversification',favorite:true})[0].variants[0].id,'b')
assert.equal(choose({unpublished:true}).length,0)
assert.equal(choose({first:true}).length,0)

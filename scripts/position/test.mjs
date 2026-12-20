import assert from 'node:assert/strict'
import {
  select,
  indicators,
  classify,
  calculate,
  parseAmount,
  examples,
} from '../../src/pages/france-100-menages/position/model.js'
import parseTweet from 'twitter-text/dist/parseTweet.js'
let thresholds = 0
for (const [id, item] of Object.entries(indicators)) {
  for (const period of Object.keys(item.periods)) {
    for (const group of select(id, period).options) {
      const series = select(id, period, group)
      const { values, ranks } = series
      assert.equal(values.length, ranks.length)
      values.forEach((v, i) => {
        const below = classify(series, v - 0.01),
          at = classify(series, v),
          above = classify(series, v + 0.01)
        assert.equal(below.high, ranks[i])
        assert.equal(below.low, ranks[i - 1] ?? 0)
        assert(at.equal && at.near && below.near && above.near)
        assert.equal(above.low, ranks[i])
        assert.equal(above.high, ranks[i + 1] ?? 100)
        thresholds++
      })
    }
  }
}
assert.equal(parseAmount('1 234 567,89'), 1234567.89)
for (const v of ['', '1,2,3', '3 50', '0x11', '12.456']) assert(Number.isNaN(parseAmount(v)))
assert.equal(classify(select('net'), -100).low, 0)
assert.equal(classify(select('salary'), 1e11).high, 100)
assert.equal(classify(select('salary', '2024', 'Femmes'), 2500).low, 60)
assert.equal(classify(select('salary', '2025', 'Hommes'), 2500).low, 50)
assert.equal(classify(select('net', undefined, 'Femmes'), 1), null)
const series = { ranks: [10, 50, 90], values: [1, 1, 3], step: 1 }
assert.match(classify(series, 1).text, /D1 \/ D5/)
assert.equal(classify({ ...series, values: [1, 3, 2] }, 3), null)
assert.equal(classify({ ...series, values: [1, null, 2] }, 1), null)
assert.equal(
  calculate(select('living'), { amount: '56154', adults: '2', children: '2' }).amountText,
  '26 740 €',
)
for (const [example, x] of Object.entries(examples)) {
  const r = calculate(select(x.id, undefined, x.group), { ...x, example })
  console.log(example, r.interval.text, parseTweet(r.tweet).weightedLength)
  assert(parseTweet(r.tweet).valid)
  if (example === 'couple') assert.deepEqual([r.interval.low, r.interval.high], [40, 50])
  if (example === 'salaire') assert.deepEqual([r.interval.low, r.interval.high], [60, 70])
}
console.log(thresholds, 'seuils vérifiés')

// Contrôle des primitives réellement dessinées, y compris les intervalles ouverts.
const {poster}=await import('../../src/pages/france-100-menages/position/poster.js')
let heads,boxes
const ctx={
  beginPath(){}, fill(){}, fillText(){}, measureText(){return {width:0}},
  arc(){heads++},roundRect(x,y,w,h){boxes.push({x,y,w,h})}
}
globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=>''})}
for(const [id,amount,expected] of [
  ['salary','2500',10],['salary','2497',0],['salary','2497,01',0],
  ['salary','7000',4],['salary','1000',10],['net','120000',10],
  ['net','-1',10],['net','148100',0],['living','25000',40]
]){
  heads=0
  boxes=[]
  poster(calculate(select(id),{amount,adults:'1',children:'0'}))
  if(id==='salary'){
    assert.equal(heads,100)
    assert.equal(boxes.filter(b=>b.w===48&&b.h===60).length,expected)
  }else{
    const bars=boxes.filter(b=>b.y===935)
    assert.equal(bars.length,expected?2:0)
    if(expected)assert.equal(bars[1].w,9.4*expected)
  }
}

import assert from 'node:assert/strict'
import { computeComparison, buildComparisonTweet } from '../src/pages/investment-calculator/comparison.js'
import { fmtEUR } from '../src/pages/investment-calculator/lib.js'

const inputs = { amount: 1000, startYm: '2020-01', endYm: '2025-12', mode: 'lump' }
const mixed = computeComparison(inputs, 'schneider', 'apple', 'lump', 'dca')
assert.ok(Math.abs(mixed.sides[0].result.totalInvested - mixed.sides[1].result.totalInvested) < 1e-8)
const text = buildComparisonTweet(mixed)
for (const side of mixed.sides) assert.ok(text.includes(fmtEUR(side.result.finalValue, side.asset.currency)))
assert.ok(text.includes('ne sont pas directement comparables'))
assert.ok(!text.includes('de plus pour'))

const modes = computeComparison({ ...inputs, mode: 'dca', amount: 100 }, 'bitcoin', 'bitcoin', 'lump', 'dca')
assert.equal(modes.sides[0].result.totalInvested, 7200)
assert.equal(modes.sides[1].result.totalInvested, 7200)
assert.ok(buildComparisonTweet(modes).includes('de plus pour'))

// An approximate balance needs an elision, including when both capitals round alike.
for (const [finalValue, phrase] of [[937.8, 'Perte d’environ'], [1063.6, 'Gain d’environ']]) {
  const sides = modes.sides.map(side => ({
    ...side, result: { ...side.result, totalInvested: 1000.4, finalValue },
  }))
  assert.ok(buildComparisonTweet({ ...modes, sides }).includes(phrase))
}

for (const currency of ['EUR', 'USD']) {
  const post = buildComparisonTweet(computeComparison({ ...inputs, currency }, 'cac40', 'silver', 'lump', 'dca'))
  assert.equal(post.match(/dividendes non réinvestis/g)?.length, 1)
  assert.ok(post.includes('ce n’est pas la performance d’un ETF'))
  assert.ok(post.includes('Futures COMEX continus, hors frais et renouvellement des contrats'))
  assert.ok(post.includes('Ce calcul ne représente pas un placement réel en argent.'))
}

const overridden = computeComparison({ ...inputs, overrideAssetId: 'apple', overridePriceRaw: '1' }, 'apple', 'microsoft', 'lump', 'lump')
assert.ok(overridden.sides[0].result.finalValue < 1000)
assert.ok(buildComparisonTweet(overridden).includes('📉 Perte'))
assert.ok(buildComparisonTweet(overridden).includes('saisi manuellement'))
assert.equal(overridden.sides[1].override, false)
console.log('Investment comparison: budgets, DCA/lump, result values, currencies, loss and override OK.')

// Same identity, two investment modes: a manual valuation belongs to the asset,
// regardless of its side or mode. Each month's purchases keep their observed price.
const { ASSETS } = await import('../src/data/calculator-history.js')
const { monthlyCurrencyFactor } = await import('../src/data/history-currency.js')
const { monthlyHistoryMethod, isNavTotalReturn } = await import('../src/lib/performance-conventions.js')
const { performanceBasis } = await import('../src/pages/tweet-midi/data/marketHistory.js')
const close = (a,b) => assert(Math.abs(a-b) < 1e-8, `${a} != ${b}`)
for (const currency of ['USD','EUR']) for (const pair of [['lump','dca'],['dca','lump']]) {
  const settings = { amount:100, mode:'dca', startYm:'2020-12', endYm:'2025-12', currency,
    overrideAssetId:'bitcoin', overridePriceRaw:'100000' }
  const result = computeComparison(settings,'bitcoin','bitcoin',...pair)
  const points = ASSETS.bitcoin.points.filter(p => p.date >= settings.startYm && p.date <= settings.endYm)
  const price = p => p.price * monthlyCurrencyFactor(p.date,'USD',currency)
  const finalPrice = 100000 * monthlyCurrencyFactor(settings.endYm,'USD',currency)
  for (const side of result.sides) {
    const units = side.mode === 'dca' ? points.reduce((sum,p) => sum+100/price(p),0) : 100*points.length/price(points[0])
    close(side.result.finalValue, units*finalPrice)
    assert.equal(side.override,true)
    assert.equal(side.result.totalInvested,100*points.length)
  }
  assert.equal(buildComparisonTweet(result).split('Valorisation au prix final saisi manuellement.').length-1,2)
}
// An override on the right must not leak to a different identity on the left.
const right = computeComparison({...inputs,overrideAssetId:'apple',overridePriceRaw:'1'},'microsoft','apple','lump','dca')
assert.equal(right.sides[0].override,false);assert.equal(right.sides[1].override,true)
let navCount=0
for(const [id,asset] of Object.entries(ASSETS)) if(isNavTotalReturn(asset)) {
  navCount++
  assert.match(monthlyHistoryMethod(asset),/liquidative/)
  assert.doesNotMatch(monthlyHistoryMethod(asset),/Cours|divisions/)
  assert.match(performanceBasis(id),/liquidative/)
}
assert(navCount>0)
assert.match(monthlyHistoryMethod(ASSETS.apple),/Cours ajustés.*dividendes/)
assert.match(monthlyHistoryMethod(ASSETS.etfVwce),/Cours ajustés de l’ETF.*frais du fonds inclus/)
console.log(`Financial regressions: same-asset overrides on both modes/sides, independent monthly FX and ${navCount} NAV method labels passed.`)

const worldBitcoin = computeComparison({...inputs, currency:'EUR'}, 'msciWorld','bitcoin','lump','dca')
const post = buildComparisonTweet(worldBitcoin)
assert.doesNotMatch(post, /Indice MSCI World · Indice MSCI World|UTC\. conversion/)
assert.match(post, /dividendes bruts réinvestis/)
assert.match(post, /Bitcoin · Au comptant, clôtures mensuelles UTC\./)
assert.match(post, /Conversion BCE/)
assert.match(post, /72 versements mensuels · environ 14\s€ par mois · total de 1\s000\s€/)
assert.equal(post.match(/Capital final/g).length, 2)
const equal = computeComparison({...inputs, currency:'USD'}, 'bitcoin','bitcoin','lump','lump')
assert.match(buildComparisonTweet(equal), /même montant arrondi/)
assert.doesNotMatch(buildComparisonTweet(equal), /de plus pour/)

// Les deux montants finaux sont comparés séparément du bilan de chaque placement.
const balances = (a,b) => buildComparisonTweet({
  ...worldBitcoin,
  sides: worldBitcoin.sides.map((side,i)=>({
    ...side, result:{...side.result, totalInvested:1000, finalValue:i ? b : a},
  })),
})
for (const [a,b,leader] of [[900,800,'A'],[800,900,'B']]) {
  const losses = balances(a,b)
  assert(losses.includes('de plus pour le placement '+leader))
  assert.equal(losses.match(/📉 Perte/g).length,2)
  assert.doesNotMatch(losses,/📈 Gain/)
}
assert.match(balances(999.99,1000),/même montant arrondi[\s\S]*Perte inférieure à 1\s€[\s\S]*Ni gain ni perte/)
assert.match(balances(1000.51,1000.49),/moins de 1\s€ de plus/)
assert.match(balances(1000.5,1000),/Gain inférieur à 1\s€ \(\+0,1 %\)/)
const tiny = computeComparison({...inputs, amount:1,currency:'USD'},'bitcoin','bitcoin','lump','dca')
assert.match(buildComparisonTweet(tiny),/72 versements mensuels de moins de 1\s\$/)
const gold = computeComparison({...inputs,currency:'USD'},'or','bitcoin','dca','dca')
assert.doesNotMatch(buildComparisonTweet(gold), /Source : Source/)

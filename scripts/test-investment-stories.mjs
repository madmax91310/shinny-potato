import assert from 'node:assert/strict'
import { ASSETS, LIVRET_A } from '../src/data/calculator-history.js'
import FX from '../src/data/monthly-fx.json' with { type: 'json' }
import { INFLATION_MONTHLY } from '../src/data/inflation-monthly.js'
import { derive, buildTweetText, fmtEUR } from '../src/pages/investment-calculator/lib.js'
import { compareCrisis, buildCrisisTweet } from '../src/pages/investment-calculator/crisis.js'
import { getComparativeAssetIssue } from '../src/pages/investment-calculator/videoExport.js'

const base = { assetId: 'msciWorld', mode: 'dca', startYear: 2020, startMonth: 1, amountRaw: '100', currency: 'EUR', overridePriceRaw: '' }
const close = (x, y) => assert(Math.abs(x - y) < 1e-7, x + ' ≠ ' + y)
function verify(asset, result, currency, mode, amount, text) {
  // Independent oracle from native USD levels and each month's EUR fixing.
  assert.equal(asset.currency,'USD')
  let shares=0
  const points=asset.points.filter(p => p.date >= result.months[0])
  assert.deepEqual(result.months,points.map(p => p.date))
  points.forEach(({date,price},i) => {
    const usd = currency === 'USD' ? 1 : FX.months[date].rates.USD
    if (!i || mode === 'dca') shares += amount * usd / price
    close(result.series[i], shares * price / usd)
    close(result.invested[i], amount * (mode === 'dca' ? i + 1 : 1))
  })
  assert(text.includes(fmtEUR(result.finalValue,currency)))
  assert(text.includes(fmtEUR(result.totalInvested,currency)))
  assert(text.includes('novembre 2026'))
  assert(!text.includes(currency === 'USD' ? '€' : '$'))
  assert.doesNotMatch(text,/aujourd’hui|point bas|annualisé|\btu\b|\nBCE\n/i)
  if (currency === 'EUR') assert.match(text,/BCE/)
}
const world=ASSETS.msciWorld, bitcoin=ASSETS.bitcoin
const originals=[world.points,bitcoin.points]
try {
  for (const asset of [world,bitcoin]) asset.points=asset.points.filter(p=>p.date<='2026-11')
  assert.equal(bitcoin.historyConvention,'spot-close')
  assert.equal(world.historyConvention,'index-gross')
  for (const s of [base, {...base,assetId:'bitcoin',mode:'lump',currency:'USD',amountRaw:'1000'},
    {...base,assetId:'bitcoin',mode:'lump',startYear:2026}]) {
    const d=derive(s), text=buildTweetText(s,d)
    verify(ASSETS[s.assetId],d.result,s.currency,s.mode,Number(s.amountRaw),text)
    if(s.assetId==='bitcoin') {
      assert.match(text,/au comptant/)
      assert.doesNotMatch(text,/ETP|moyenne|confinement/)
      if(s.startYear===2026) assert.match(text,/10 mois.*perdu 17\s€/)
      continue
    }
    assert.equal(d.result.months.length,83)
    assert.match(text,/mars 2020.*300\s€.*267\s€/)
    assert.match(text,/confinement/)
    let capital=0, interest=0, basket=0
    for (const [i,ym] of d.result.months.entries()) {
      // The first eligible fortnight is the first of the following month.
      const rate = Object.entries(LIVRET_A).filter(([date])=>date<=ym).sort().at(-1)[1]
      for(let half=0;half<2;half++) interest+=capital*rate/2400
      assert(capital+100<=22950)
      capital+=100
      if(ym.endsWith('-12')) {capital+=interest;interest=0}
      close(d.livretA.series[i],capital+interest)
      if(i) basket*=1+INFLATION_MONTHLY[ym]/100
      basket+=100
      if(d.inflation) close(d.inflation.series[i],basket)
    }
    assert.match(text,/4\s856\s€ d’écart/)
    console.log('World, Livret A, panier INSEE',d.result.finalValue,capital+interest,basket)
  }
  for(const currency of ['EUR','USD']) for(const mode of ['lump','dca']) for(const crisisId of ['covid','inflation']) {
    const c=compareCrisis({...base,currency,mode,amount:100,crisisId})
    const text=buildCrisisTweet(c)
    for(const entry of c.entries) verify(world,entry.result,currency,mode,100,text)
    if(crisisId==='inflation') assert.doesNotMatch(text,/Covid|confinement|2020/)
    if(crisisId==='covid' && mode==='dca') {
      const [a,b]=c.entries.map(e=>e.result)
      const gap=a.finalValue-b.finalValue
      const extra=a.totalInvested-b.totalInvested
      for(const value of [gap,extra,gap-extra]) assert(text.includes(fmtEUR(value,currency)))
    }
  }
  const last=FX.months['2026-11']
  try {
    world.points=world.points.slice(0,-1)
    const previous=derive(base)
    assert.match(buildTweetText(base,previous),/octobre 2026/)
    world.points=originals[0].filter(p=>p.date<='2026-11')
    delete FX.months['2026-11']
    assert.throws(()=>derive(base),/Change/)
    const blocked=compareCrisis({...base,amount:100,crisisId:'covid'})
    assert(!blocked.available && !buildCrisisTweet(blocked))
    assert.match(getComparativeAssetIssue('msciWorld','2020-01','dca','2026-11','EUR'),/Change/)
    assert.equal(derive({...base,currency:'USD'}).endYm,'2026-11')
  } finally { FX.months['2026-11']=last }
  const recovered=derive(base)
  assert.equal(recovered.endYm,'2026-11')
  const near={...base,mode:'lump',startYear:2026,startMonth:11}
  assert.match(buildTweetText(near,derive(near)),/à l’unité près/)
  assert(!derive({...base,amountRaw:'275'}).livretA)
  assert(derive({...base,mode:'lump',amountRaw:'22950'}).livretA)
  assert(!derive({...base,mode:'lump',amountRaw:'22951'}).livretA)
} finally { [world.points,bitcoin.points]=originals }

for (const assetId of ['or', 'ethereum']) {
  const state = { ...base, assetId, mode: 'lump' }
  const text = buildTweetText(state, derive(state))
  assert.equal(text.match(/BCE/g)?.length, 1)
  assert.match(text, /Hors frais et fiscalité\. Change BCE, sans couverture\./)
  if (assetId === 'or') assert.match(text, /au cours moyen de janvier 2020/)
}

import assert from 'node:assert/strict'
import { calculate, loan } from '../src/pages/france-100-menages/revenu/engine.js'
import { referencesDue, prepare, topics } from '../src/pages/france-100-menages/revenu/model.js'
import parseTweet from 'twitter-text/dist/parseTweet.js'
for (const [id, [, p]] of Object.entries(topics)) {
  const m = prepare(id, p)
  assert.equal(m.variants.length, 3)
  assert(parseTweet(m.tweet).valid)
}
const home = (patch) => calculate('home', { ...topics.home[1], ...patch })
for (const patch of [{ years: 0 }, { years: 1.5 }, { ratio: 0 }, { rate: -100 }, { deposit: 300001 }]) {
  assert.throws(() => home(patch))
}
assert.equal(home({ deposit: 300000 }).income, 0)
assert.equal(home({ price: 74000, rate: 0, insurance: 0, ratio: 20 }).income, 500)
assert.equal(home({ price: 74000.01, rate: 0, insurance: 0, ratio: 20 }).income, 501)
for (const rate of [0, -1, 3.5]) {
  const r = home({ fees: 15000, debt: 120, declining: 1, rate })
  assert.equal(r.amount, 265000)
  assert(r.profile[0] > r.profile.at(-1))
  assert(r.income * 0.35 >= r.peak + 120 && (r.income - 1) * 0.35 < r.peak + 120)
  let balance = r.amount
  for (const x of r.profile) balance = balance * (1 + (rate + 0.3) / 1200) - x
  assert(Math.abs(balance) < 1e-6)
}
assert.equal(loan(12000, 1, 0).peak, 1000)
for (const growth of [-5, 0, 3]) {
  for (const id of ['retire', 'capital']) {
    const p = { ...topics[id][1], growth, draw: growth }
    const r = calculate(id, p)
    let capital = p.initial
    for (let i = 0; i < 240; i++) capital = capital * (1 + growth / 100) ** (1 / 12) + r.effort
    assert(Math.abs(capital - r.achieved) < 1e-5)
    assert(r.income * 0.15 >= r.effort)
    if (id === 'retire')
      for (let i = 0; i < 240; i++) capital = capital * (1 + growth / 100) ** (1 / 12) - p.pension
    assert(capital >= (p.target ?? 0) - 1e-6)
  }
}
const met = calculate('capital', { ...topics.capital[1], target: 1000, ratio: 0 })
assert.equal(met.effort, 0)
assert.equal(met.income, null)
const rent = calculate('rent', { ...topics.rent[1], annual: 1200, other: 200, margin: 50 })
assert.equal(rent.income, 1900)
assert.equal(rent.dossier, 2700)
console.log('7 scénarios, échéanciers, capitalisation et retraits vérifiés')

const fixture = { rules: {}, rate: { period: '2026-10' } }
assert.equal(referencesDue(fixture, new Date(2027, 0, 14)), false)
assert.equal(referencesDue(fixture, new Date(2027, 0, 15)), true)
assert.equal(referencesDue({ ...fixture, warning: true }, new Date(2026, 11, 20)), true)

// Contrôle indépendant des 28 résultats par actualisation et accumulation mois par mois.
for (const [id, [, p, key]] of Object.entries(topics)) {
  const { a, variants } = prepare(id, p)
  for (const result of [a, ...variants]) {
    const value = result.label ? Number.parseInt(result.label.replace(/\s/g, ''), 10) : p[key]
    const q = { ...p, [key]: value }
    let required
    if (id === 'home' || id === 'car') {
      let discounted = 0
      for (let i = 1; i <= 12 * q.years; i++) discounted += (1 + q.rate / 1200) ** -i
      const principal = q.price - q.deposit + (q.fees ?? 0)
      const charge = principal / discounted + principal * (q.insurance ?? 0) / 1200
      assert.equal(result.profile.length, q.years * 12)
      for (const x of result.profile) assert(Math.abs(x - charge) < 1e-7)
      required = (charge + (q.debt ?? q.policy + q.service + q.fuel)) / (q.ratio / 100)
    } else if (['capital', 'retire'].includes(id)) {
      const ending = (payment) => {
        let balance = q.initial
        for (let i = 0; i < q.years * 12; i++) balance = balance * (1 + q.growth / 100) ** (1 / 12) + payment
        if (id === 'capital') return balance - q.target
        for (let i = 0; i < q.duration * 12; i++) balance = balance * (1 + q.draw / 100) ** (1 / 12) - q.pension
        return balance
      }
      assert(ending(result.effort) >= 0 && ending(result.effort - 1) < 0)
      required = result.effort / (q.ratio / 100)
    } else {
      const annual = 12 * (q.expenses + q.margin + q.saving + (q.rent ?? 0) + (q.charges ?? 0) - q.other) + q.annual
      required = annual / 12
    }
    assert.equal(result.income, Math.ceil(required), id + ' ' + value)
  }
}

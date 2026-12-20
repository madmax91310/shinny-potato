import assert from 'node:assert/strict'
import { ideas } from '../src/pages/humour/data.js'
import { compose, savings } from '../src/pages/humour/lib.js'
import { HOME_TOOLS, LIBRARY } from '../src/tools.js'

for (const list of [HOME_TOOLS, LIBRARY.flatMap(group => group.tools)]) {
  assert.equal(list.filter(item => item.to === '/humour-boursier').length, 1)
}
const [coffee, stock, passive] = ideas
for (const rate of [0, 5, 9]) {
  const { paid, total, gain } = savings(40, rate)
  let balance = 0
  for (let month = 0; month < 504; month++) balance = balance * (1 + rate / 100) ** (1 / 12) + 40
  assert.equal(paid, 20160)
  assert.ok(Math.abs(total - balance) < 1e-6)
  assert.equal(gain, total - paid)
}
assert.equal(compose(coffee).total, '66 386 €')
assert.equal(compose(coffee, { rate: 0 }).total, '20 160 €')
const roundTrip = compose(stock)
assert.equal(roundTrip.low, '50 €')
assert.equal(roundTrip.price, '100 €')
assert.equal(compose(stock, { price: 101 }).low, '50,50 €')
assert.equal(roundTrip.gain, '0 €')
assert.equal(roundTrip.bill, '320 €')
assert.equal(compose(passive).views, '4 380')
assert.equal(compose(ideas[3]).target, '135 €')
assert.equal(compose(ideas[3]).extra, '35 €')
assert.equal(compose(ideas[8]).saving, '50 centimes')
assert.equal(compose(ideas[11]).mean, '75 €')
assert.equal(compose(ideas[12]).loss, '13 €')
const garage = compose(ideas[18])
assert.deepEqual([garage.before, garage.after, garage.end], ['75 %', '80 %', '7 500 €'])
assert.equal(ideas.length, 20)
assert.equal(new Set(ideas.map(i => i.id)).size, 20)
assert.equal(new Set(ideas.map(i => compose(i).alt)).size, 20)
assert.equal(new Set(ideas.map(i => compose(i).tweet)).size, ideas.length)
for (const idea of ideas) {
  const scene = compose(idea)
  assert.ok(scene.tweet.length <= 280)
  assert.doesNotMatch(scene.tweet + scene.alt, /NaN|undefined|Infinity|[{}]/)
  for (const [key, , fallback, min, max, step = 1] of idea.fields) {
    for (const value of [NaN, Infinity, null, '', '12']) {
      assert.equal(compose(idea, { [key]: value }).values[key], fallback)
    }
    assert.equal(compose(idea, { [key]: min - 1 }).values[key], min)
    assert.equal(compose(idea, { [key]: max + 1 }).values[key], max)
    for (let value = min; value <= max; value += step) {
      const current = compose(idea, { [key]: value })
      assert.ok(current.tweet.length <= 280)
      assert.doesNotMatch(current.tweet + current.alt, /NaN|undefined|Infinity/)
      if (value !== fallback) {
        assert.notEqual(current.tweet, compose(idea).tweet)
        assert.notEqual(current.alt, compose(idea).alt)
      }
    }
  }
}
console.log('Humour boursier — catalogue, simulations, paramètres et textes vérifiés.')

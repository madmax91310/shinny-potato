import assert from 'node:assert/strict'
import {
  generate,
  rank,
  sources,
  topics,
} from '../src/pages/france-cartes/lib.js'
import { refresh, validate } from '../src/pages/france-cartes/cache.js'
import { borrowing, defaults } from '../src/pages/france-cartes/extra.js'
const now = Date.parse(sources.decile.fetched)
const make = (id, data = sources, params = defaults) =>
  generate(id, 200000, now, 'classement', '91', data, params)
const loan = borrowing()
assert.equal(loan.monthly, 700)
assert.equal(borrowing({ ...defaults, rate: 0, insurance: 0 }).capital, 210000)
assert(!borrowing({ ...defaults, debt: 700 }))
assert(!borrowing({ ...defaults, rate: -1 }))
assert(borrowing({ ...defaults, rate: 4 }).capital < loan.capital)
let balance = loan.capital
for (let n = 0; n < 300; n++)
  balance = balance * (1 + 0.035 / 12) - (700 - (loan.capital * 0.002) / 12)
assert(Math.abs(balance) < 1e-6)
const cards = ['decile', 'loyer', 'credit', 'evolution', 'owners']
assert.deepEqual(Object.keys(topics).slice(9,14), cards)
for (const id of cards) {
  const card = make(id)
  const expected = []
  for (const row of card.rows) {
    const c = row.code
    const d = sources.decile.data[c],
      l = sources.loyer.data[c],
      a = sources.evolution.series[card.year].data[c],
      h = sources.evolution.series
    let value
    if (id === 'owners' && sources.owners.data[c]) {
      const r = sources.owners.data[c]
      const total = ['100', '211', '212_222', '221', '300'].reduce(
        (t, k) => t + r[k],
        0,
      )
      assert(Math.abs(total - r._T) < 0.01)
      value = (100 * r['100']) / r._T
    }
    if (id === 'decile' && d) {
      assert(d.annual >= d.median)
      value = d.annual / 12
    }
    if (id === 'loyer' && l) {
      assert(l.used >= 0.9 * l.total)
      value = (l.amount / l.used) * 52
    }
    if (id === 'credit' && a?.median) value = loan.capital / a.median
    if (id === 'evolution') {
      const before = h[card.year - 5].data[c]?.median,
        after = h[card.year].data[c]?.median
      if (before && after) value = ((after - before) * 100) / before
    }
    if (value == null) assert.equal(row.raw, null)
    else {
      assert(Math.abs(value - row.raw) < 1e-7)
      expected.push([c, value])
    }
  }
  for (const sign of [-1, 1]) {
    const sorted = expected.sort(
      (a, b) => sign * (a[1] - b[1]) || a[0].localeCompare(b[0]),
    )
    assert.deepEqual(
      rank(card.rows, sign).map((r) => r.code),
      sorted.map((r) => r[0]),
    )
  }
  assert(card.tweet.includes('Épargnant Libre'))
  assert.equal(card.tweet.split('📊').length, 2)
  const bad = structuredClone(sources)
  delete bad[card.sourceKey].published
  assert(!make(id, bad).tweet)
}
const data = structuredClone(sources)
delete data.loyer.weight.published
assert(!make('loyer', data).tweet)
delete data.decile.national
assert(
  !make('decile', data).tweet.includes('En France métropolitaine, ce seuil'),
)
data.evolution.data['91'].after = null
assert.equal(make('credit', data).rows.find((r) => r.code === '91').raw, null)
for (const factor of [0.8, 1.2]) {
  for (const row of Object.values(data.evolution.data))
    if (row.before && row.after) row.after = row.before * factor
  const m = make('evolution', data)
  assert(!m.tweet.includes('augmenté'))
  assert(m.tweet.includes('ex æquo'))
}
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
}
let remote = {}
globalThis.fetch = async (url) => ({
  ok: true,
  json: async () =>
    url.endsWith('status.json')
      ? Object.fromEntries(
          Object.entries(remote).map(([k, v]) => [
            k,
            { sha256: v.sha256, checked: v.fetched },
          ]),
        )
      : remote[url.split('/').pop().split('.')[0]],
})
for (const k of ['dvf', 'ircom', 'filosofi', 'insee']) remote[k] = sources[k]
const old = await refresh(now)
for (const id of cards) assert.equal(make(id, old).tweet, make(id).tweet)
const next = structuredClone(sources.decile)
next.year++
next.url = next.url.replace(
  '_' + sources.decile.year + '_',
  '_' + next.year + '_',
)
next.sha256 = 'd'.repeat(64)
next.data['91'].annual += 120
remote.decile = next
const live = await refresh(now)
assert.equal(live.decile.year, next.year)
assert(make('decile', live).credits.includes('Filosofi ' + next.year))
remote.decile = { ...next, sha256: 'c'.repeat(64), data: {} }
const fallback = await refresh(now)
assert(fallback.decile.warning)
assert.equal(fallback.decile.sha256, next.sha256)
remote.decile = { ...next, sha256: 'e'.repeat(64) }
assert.equal((await refresh(now)).decile.sha256, 'e'.repeat(64))
const history = structuredClone(sources.evolution)
history.data['91'].before++
assert.throws(() =>
  validate(
    'evolution',
    history,
    { checked: history.fetched, sha256: history.sha256 },
    now,
  ),
)
console.log(
  'Classements complets, calculs, blocages et transitions simulées vérifiés.',
)

for (const surface of [60, undefined, 53]) {
  remote.loyer = { ...sources.loyer, sha256: 'b'.repeat(64), surface }
  assert(!make('loyer', remote).tweet)
  const safe = await refresh(now)
  assert.equal(safe.loyer.surface, 52)
  assert(safe.loyer.warning)
}
remote.loyer = sources.loyer
assert(!(await refresh(now)).loyer.warning)
globalThis.fetch = async () => ({ ok: false, status: 404 })
assert.equal((await refresh(now)).loyer.surface, 52)
for (const id of cards) assert(!make(id).tweet.includes('avant arrondi'))
assert(Math.abs(loan.capital - 135320.55) < 0.005)
const slightDrop = structuredClone(sources)
for (const row of Object.values(slightDrop.evolution.data))
  if (row.before && row.after) row.after = row.before * 0.999
const rounded = make('evolution', slightDrop)
assert(rounded.rows.every((r) => r.raw == null || Object.is(r.value, 0)))
assert(rounded.tweet.includes('0 %') && !rounded.tweet.includes('-0 %'))

const oldBundle = structuredClone(sources)
delete oldBundle.owners
oldBundle.evolution.method = 'appartement-annexes-v1'
oldBundle.evolution.sha256 = '9'.repeat(64)
remote = oldBundle
globalThis.fetch = async (url) => ({
  ok: true,
  json: async () =>
    url.endsWith('status.json')
      ? Object.fromEntries(
          Object.entries(remote).map(([k, v]) => [
            k,
            { sha256: v.sha256, checked: v.fetched },
          ]),
        )
      : remote[url.split('/').pop().split('.')[0]],
})
const safeBundle = await refresh(now)
assert(safeBundle.owners.warning && safeBundle.evolution.warning)
for (const id of ['appartement', 'prix', 'credit', 'evolution'])
  assert.equal(make(id, safeBundle).tweet, make(id).tweet)
remote = structuredClone(sources)
remote.owners.fileHash = '3'.repeat(64)
remote.owners.sha256 = '4'.repeat(64)
assert((await refresh(now)).loyer.warning)
remote = sources
assert(!(await refresh(now)).loyer.warning)
for (const r of make('appartement').rows) {
  const c = r.code
  const median =
    sources.evolution.series[sources.evolution.year].data[c]?.median
  if (median) {
    assert.equal(r.raw, 200000 / median)
    assert.equal(
      make('prix').rows.find((x) => x.code === c).raw,
      (median * 60) / 1000,
    )
    assert.equal(
      make('credit').rows.find((x) => x.code === c).raw,
      loan.capital / median,
    )
  }
}

// Dossiers départementaux, CA3, DGFiP et Insee T3. Inclure les extrêmes, pas seulement la métropole.
const checks = {
  // année, couverture, Ain, Paris, Essonne, minimum, maximum
  livret: [2025,96,8270,8223,7102,4448,9535],
  fonciere: [2025,101,1485.32,2490.25,2807.84,1067.76,3674.5],
  patrimoine: [2023,97,10.4,23.2,9.1,7.3,23.2],
  prive: [2024,101,2484,3836,2888,2142,4217],
  ecart: [2024,101,-15,-17.8,-11.9,-20.2,-5.1],
  retraites: [2023,100,26.1,18.8,21.2,8.4,40.6],
  chomage: [2026,100,6,6.5,7.8,4.6,27.1],
  secondaires: [2023,100,5.4,9.9,1.9,1.4,45.2],
  vacants: [2023,100,7.7,9.9,6.6,3.1,15.3],
  voitures: [2023,100,47.5,3.8,34.1,3.8,47.5],
}
assert.deepEqual(Object.keys(topics).slice(14), Object.keys(checks))
const stamp = Date.parse(sources.chomage.fetched)
for (const [id, expected] of Object.entries(checks)) {
  const m = generate(id, 200000, stamp)
  const sorted = rank(m.rows,1)
  assert.deepEqual([m.year,m.count,...['01','75','91'].map(code=>m.rows.find(r=>r.code===code).raw),
    sorted[0].raw, sorted.at(-1).raw],expected,id)
  assert(m.tweet.includes(String(m.period)) && m.caption.includes(String(m.period)))
  for (const r of m.rows.filter(r=>r.raw===null))
    assert(!generate(id,200000,stamp,'local',r.code).tweet)
}
assert.deepEqual(['2A','2B','42','69'].map(c=>make('livret').rows.find(r=>r.code===c).raw),[7198,6510,8204,8016])
assert.match(make('retraites').tweet,/42 départements sur 100/)
assert.match(make('prive').tweet,/5 départements sur 101/)
assert.match(make('chomage').tweet,/T3 2026/)
assert.match(make('ecart').tweet,/-20,2 %/)
store.clear()
const fetchFixture = globalThis.fetch
globalThis.fetch = async () => ({ok:false,status:404})
const unavailable = await refresh(stamp)
assert(!unavailable.chomage.checked)
assert.equal(unavailable.chomage.fetched,sources.chomage.fetched)
globalThis.fetch = fetchFixture
remote = structuredClone(sources)
delete remote.chomage
const legacy = await refresh(stamp)
for (const id of Object.keys(topics)) {
  assert.equal(generate(id,200000,stamp,'classement','75',legacy).tweet,generate(id,200000,stamp).tweet)
}
const revised = structuredClone(sources.chomage)
revised.sha256 = 'a'.repeat(64)
revised.data['91'].rate = 0
remote.chomage = revised
const saved = await refresh(stamp)
assert.equal(make('chomage',saved).rows.find(r=>r.code==='91').raw,0)
remote.chomage = {...revised,sha256:'c'.repeat(64),fetched:'2026-12-21',data:{...revised.data,'91':{percent:5}}}
const broken = await refresh(stamp+86400000)
assert(broken.chomage.warning)
assert.equal(broken.chomage.checked,revised.fetched)
assert.equal(broken.chomage.data['91'].rate,0)
assert(!broken.insee.warning)
assert.throws(()=>validate('chomage',{...revised,quarter:1},{checked:revised.fetched,sha256:revised.sha256},stamp))
console.log('24 sujets • données départementales, seuils, 404, ancien cache et révision partielle OK')

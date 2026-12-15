import {
  REGULATORY as R,
  regulatoryNumber as n,
  regulatoryMoney as money,
} from '../src/data/regulatory-data.js'
import assert from 'node:assert/strict'
import { TERMES } from '../src/data/financial-lexicon.js'
import { FICHE_LEXIQUE_EDITORIAL } from '../src/pages/tweet-midi/data/ficheLexiqueEditorial.js'
import {
  FICHE_LEXIQUE_SUBJECTS,
  getFicheLexiqueText,
  getFicheLexiqueSections,
} from '../src/pages/tweet-midi/data/ficheLexique.js'

import { notions, titles } from '../src/pages/tweet-midi/data/ficheLexiqueCatalogue.js'
import { sourcesFor } from '../src/pages/tweet-midi/data/ficheLexiqueSources.js'
import { publications } from '../src/pages/tweet-midi/data/ficheLexiqueEditorial.js'

const ids = notions.map((t) => t.id)
assert.deepEqual(
  ids.slice(0, TERMES.length),
  TERMES.map((t) => t.id),
)
assert.equal(new Set(ids).size, 64)
for (const catalogue of [titles, FICHE_LEXIQUE_EDITORIAL])
  assert.deepEqual(Object.keys(catalogue).sort(), [...ids].sort())
assert.deepEqual(FICHE_LEXIQUE_SUBJECTS.flatMap((g) => g.items.map((t) => t.id)).sort(), [...ids].sort())
const openings = new Set()
for (const id of ids) {
  const text = getFicheLexiqueText(id)
  assert(text.length > 300 && text.length < 4000, id)
  assert.doesNotMatch(
    text,
    /undefined|\bNaN\b|https?:|@|(?<!\p{L})(tu|ton|toi|tes|ta)(?!\p{L})|\d[%€]|Je vous explique|^La définition|À retenir/iu,
    id,
  )
  assert.doesNotMatch(text, /\n{3}|[ \t]+\n|\r|^\s|\s$/)
  const sections = getFicheLexiqueSections(id)
  assert(sections.length >= 3 && sections.every((s) => s.contenu.trim()), id)
  assert.equal(text, sections.map((s) => s.contenu).join('\n\n'))
  const original = FICHE_LEXIQUE_EDITORIAL[id]
  const body = id === 'ratio-sharpe' ? original.slice(1) : original
  assert.equal(text.slice(text.indexOf('\n\n') + 2), body.join('\n\n'), id)
  assert.match(sections[0].contenu, /(?:vous|vos|votre|regardez|comparez|vérifiez).*👇$/i, id)
  openings.add(sections[0].contenu)
  const sources = sourcesFor(id)
  assert(sources.length && sources.every((s) => s.date && new URL(s.url).protocol === 'https:'), id)
}
assert.equal(openings.size, ids.length)
assert.deepEqual(publications(R, null)['livret-a'], [])
assert.deepEqual(publications({ ...R, ctoTotal: undefined }).cto, [])
assert(publications(R, { rate: 3.25 })['livret-a'].join(' ').includes('325,00 €'))
assert.deepEqual(
  publications({ ...R, lddsCeiling: 13000 })['assurance-vie'],
  FICHE_LEXIQUE_EDITORIAL['assurance-vie'],
)

// Le contenu doit expliquer l'assiette, les délais et les résultats nets.
const pea = getFicheLexiqueText('pea')
for (const rule of [/premier versement/, /retrait partiel/, /retrait total/i, /ne constitue pas un retrait/])
  assert.match(pea, rule)
for (const value of [
  n('peaCeiling') + ' €',
  n('peaTotal') + ' %',
  n('peaIncome') + ' %',
  n('peaSocial') + ' %',
  money((5000 * R.peaSocial) / 100) + ' €',
  money(15000 - (5000 * R.peaSocial) / 100) + ' €',
])
  assert(pea.includes(value))
const cto = getFicheLexiqueText('cto')
assert(cto.includes(money((300 * R.ctoTotal) / 100) + ' €'))
assert(cto.includes(money(1300 - (300 * R.ctoTotal) / 100) + ' €'))
const av = getFicheLexiqueText('assurance-vie')
assert.equal(av.split('\n')[0], '🇫🇷 Si vous avez une assurance-vie ou que vous envisagez d’en ouvrir une, prenez deux minutes pour lire ce qui suit 👇')
function checkAllowances(text, values) {
  const format = (amount) => amount.toLocaleString('fr-FR').replaceAll('\u202f', ' ')
  const expected = [
    format(values.avSingleAllowance) + ' € pour une personne seule',
    format(values.avCoupleAllowance) + ' € pour un couple marié ou pacsé imposé ensemble',
  ].join('\n')
  assert(text.includes('impôt sur le revenu. Il s’apprécie tous contrats confondus.\n\n' + expected))
}
checkAllowances(av, R)
const changed = { ...R, avSingleAllowance: 4321, avCoupleAllowance: 8642 }
const updated = publications(changed)['assurance-vie'].join('\n\n')
checkAllowances(updated, changed)
assert.throws(() => checkAllowances(updated.replace('4 321 €', '4 320 €'), changed), assert.AssertionError)
assert.match(av, /Les prélèvements sociaux restent applicables/)
assert.doesNotMatch(av, /27 septembre 2017|%|500 € de gains|150 000 €|3 000 € de retrait/)
assert.match(av, /enveloppe d’épargne souscrite auprès d’un assureur/)
assert.deepEqual(publications(R, { rate: 3, expiresAt: '2000-01-01' })['livret-a'], [])
assert.match(getFicheLexiqueText('per'), /tranche à 30 %.*300 €/)
assert(getFicheLexiqueText('ldds').includes(money((R.lddsCeiling * R.lddsRate) / 100) + ' €'))
assert.match(getFicheLexiqueText('ratio-sharpe'), /0,5.*0,25/s)
assert.match(getFicheLexiqueText('lmnp'), /5 000 € de base imposable/)
assert.match(getFicheLexiqueText('lmnp'), /ne peut pas créer de déficit/)
assert.match(getFicheLexiqueText('lmnp'), /15 février 2025/)
assert.match(getFicheLexiqueText('plus-value-imposable'), /110 €.*100 € de plus-value/s)
assert.match(getFicheLexiqueText('plus-value-immobiliere'), /22 ans.*30 ans/s)
assert.match(getFicheLexiqueText('plus-value-immobiliere'), /7 240 €/)
assert.match(getFicheLexiqueText('abattement-pea'), /exonération.*pas d’un abattement/)
assert.match(
  FICHE_LEXIQUE_SUBJECTS.flatMap((g) => g.items).find((t) => t.id === 'abattement-pea').label,
  /exonération/,
)
assert.equal(getFicheLexiqueText('inconnu'), '')
assert.deepEqual(getFicheLexiqueSections('inconnu'), [])
const dca = getFicheLexiqueText('dca')
assert.match(
  dca,
  /300 €.*100 €.*3 parts.*75 €.*4.*50 €.*6.*100 €.*16 parts.*75 €.*1 600 €.*19 au total.*950 €.*hors frais/s,
)
assert.match(
  getFicheLexiqueText('diversification'),
  /World.*S&P 500.*Nasdaq-100.*Apple et Nvidia.*6 %.*volontaire/s,
)
assert.match(
  getFicheLexiqueText('drawdown'),
  /10 000 €.*5 000 €.*50 %.*2 500 €.*100 %.*25 %.*maximal.*50 %.*rien ne garantit/s,
)
assert.match(getFicheLexiqueText('per-boursier'), /ratio cours.bénéfice.*plan d’épargne retraite/s)


for (const [id, topic] of Object.entries({
  pea: 'plan d’épargne en actions',
  cto: 'compte-titres ordinaire',
  'assurance-vie': 'L’assurance-vie',
  per: 'plan d’épargne retraite',
  'livret-a': 'compte d’épargne',
  ldds: 'livret de développement durable et solidaire',
  'pee-perco': 'épargne salariale',
  etf: 'Exchange Traded Fund',
})) {
  const introduction = getFicheLexiqueSections(id).find(({ contenu }) => contenu.includes('.'))
  assert(introduction.contenu.split('.')[0].includes(topic), id)
}
assert.match(av, /fonds en euros.*unités de compte.*arbitrage.*abattement/is)
assert.match(av, /5 000 € sur un fonds.*3 000 € sur un ETF.*2 000 € sur des SCPI/s)
for (const missing of [null, undefined, NaN, Infinity]) {
  assert.deepEqual(publications(R, { rate: missing })['livret-a'], [])
  for (const [id, key] of Object.entries({
    pea: 'peaSocial',
    'assurance-vie': 'avSingleAllowance',
    ldds: 'lddsCeiling',
    per: 'perTotal',
    lmnp: 'lmnpAllowance',
  })) {
    assert.deepEqual(publications({ ...R, [key]: missing })[id], [], key)
  }
}
assert(publications({ ...R, peaSocial: 20 }).pea.join(' ').includes('14 000,00 €'))
console.log(ids.length, 'publications, sources et variations vérifiées')

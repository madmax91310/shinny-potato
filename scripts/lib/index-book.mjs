import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {holdingsReconciliationDetails} from '../../src/data/holdings-reconciliation.js'
import sources from '../dca-complete-holdings-sources.json' with {type:'json'}
import legacy from '../index-legacy-books.json' with {type:'json'}

export const snapshotMethod = 'same-snapshot-equity-country-of-risk-and-sector'
const fields = ['countries','sectors']
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const sha = value => /^[a-f0-9]{64}$/.test(value ?? '')
export function validDate(date, today = new Date().toISOString().slice(0,10)) {
  return /^\d{4}-\d\d-\d\d$/.test(date) && date <= today && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0,10) === date
}

export function checkBook(book, isin, fund) {
  if (!validDate(book?.asOf) || book.sourcePartial || book.complete !== true || book.basis !== 'fund' ||
      !book.rows?.length || !sha(book.sha256)) throw Error('Livre incomplet ou date invalide')
  const facts = book.compositionFacts
  const url = sources[isin]?.url
  if (!url?.startsWith('https://www.blackrock.com/')) {
    if (facts?.method === snapshotMethod) throw Error('Source BlackRock non configurée')
    return
  }
  const route = new URL(url)
  const product = route.searchParams.get('portfolioId')
  const accounting = holdingsReconciliationDetails(book)
  if (!accounting || (sources[isin].currency && sources[isin].currency !== fund.currency) || product !== String(fund.productId) || !fund.currency ||
      accounting.selectedWeightPct > 100.5) throw Error('Produit ou rapprochement NAV invalide')
  if (book.sourceUrl !== url) {
    route.searchParams.set('component','holdings.all')
    route.searchParams.set('asOfDate',book.asOf.replaceAll('-',''))
    if (book.sourceUrl !== route.href || book.identitySourceUrl !== url || !sha(book.identitySha256))
      throw Error('URL ou preuve de la part datée invalide')
  }
  if (facts && facts.method !== snapshotMethod) throw Error('Méthode BlackRock incohérente')
  // Only the exact pre-migration records can omit binding fields.
  if (!book.subjectIsin && legacy[isin] === digest(book)) return
  if (book.subjectIsin !== isin || book.productId !== product || book.currency !== fund.currency)
    throw Error('Part, produit ou devise incompatible')
  if (!facts) return
  if (facts.basis !== 'fund' || facts.asOf !== book.asOf || accounting.selectedWeightPct > 100)
    throw Error('Base, date ou poids de répartition incompatible')
  for (const field of fields) {
    const block = facts[field]
    if (!['subjectIsin','productId','currency','basis','asOf','sourceUrl','sha256'].every(k => block?.[k] === book[k]))
      throw Error('Preuve de répartition incompatible avec le livre')
    const labels = new Set()
    let sum = 0
    for (const {name,weightPct} of block.rows) {
      if (typeof name !== 'string' || /^(?:-|unknown|other|)$/i.test(name.trim()) || labels.has(name) ||
          (name === 'Non classé' && (field !== 'sectors' || !['IE00BF4RFH31','IE00BKM4GZ66','IE00BMG6Z448'].includes(isin))) ||
          !Number.isFinite(weightPct) || weightPct <= 0) throw Error('Classification ou poids invalide')
      labels.add(name)
      sum += weightPct
    }
    if (Math.abs(sum-accounting.selectedWeightPct)>1e-8) throw Error('Poids différents du livre')
  }
}

export function recoveryDates(book,fund,previous) {
  const d = book?.asOf, c = fund?.countries?.asOf, s = fund?.sectors?.asOf
  if (!validDate(d) || book.compositionFacts || (d === c && d === s)) return []
  // Only dates explicitly published by the issuer, newest first. An
  // identical prior qualification cannot advance the financial clock.
  return [...new Set([d, ...(c === s ? [c] : [])])]
    .filter(date => validDate(date) && date <= d && (!previous || date > previous)).sort().reverse()
}

export function selectBook(book,fund,previous,recovered) {
  for (const date of recoveryDates(book,fund,previous)) {
    const candidate = recovered?.[date]
    if (!candidate) continue
    if (candidate.asOf !== date) throw Error('Date retournée incompatible')
    if (date === book.asOf && (!isDeepStrictEqual(candidate.rows,book.rows) ||
        !isDeepStrictEqual(candidate.navReconciliation,book.navReconciliation)))
      throw Error('Conflit avec le livre à date égale')
    if (candidate.compositionFacts || (date === fund.countries?.asOf && date === fund.sectors?.asOf))
      return candidate
  }
  return book
}

// Called only for the same share and asOf. A new check of an unchanged
// physical portfolio may renew its evidence, never its financial date.
export function sameDateDecision(candidate, previous) {
  const economic = row => [row.top, row.identifiedWeight, row.visualFacts.countries, row.visualFacts.sectors]
  if (!isDeepStrictEqual(economic(candidate), economic(previous))) return 'conflict'
  const {refresh, checkedAt, asOf} = candidate
  if (refresh?.status === 'validated' && refresh.asOf === asOf &&
      refresh.lastSuccessAt === checkedAt && refresh.checkedAt === checkedAt &&
      Date.parse(checkedAt) > Date.parse(previous.checkedAt) &&
      candidate.allocationSourceUrl && sha(candidate.allocationSha256)) return 'confirmed'
  return 'retained'
}

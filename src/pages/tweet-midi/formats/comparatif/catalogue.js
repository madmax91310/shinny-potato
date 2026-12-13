import { DEFAULT_THEMES } from '../../../../data/etf-themes.js'
import { ETFS } from '../../../../data/etf-cards.js'
import { AUTOMATED_ETF } from '../../../../data/automated-etf.js'
import { getInstrumentFacts } from '../../../../data/instrument-facts.js'
import { getInstrumentListings, getPreferredInstrumentListing } from '../../../../data/instrument-listings.js'
import { getInstrumentPeaStatus } from '../../../../data/instruments.js'
import { PEA_REVIEWS_BY_ISIN } from '../../../../data/instrument-pea.js'
import { comparisonProductType } from '../../../etf-tweets/lib/comparisonPolicy.js'

// Observations documentaires absentes des registres automatiques. Ne jamais prolonger
// une observation de rendement au-delà de sa période ou identifier la part par ticker.
const evidence = {
  IE000DQLYVB9: { inception: '2025-05-29', asOf: '2026-11-30', checkedAt: '2026-12-13',
    url: 'https://www.blackrock.com/fr/particuliers/literature/fact-sheet/spea-ishares-s-p-500-swap-pea-ucits-etf-fund-fact-sheet-fr-fr.pdf' },
  FR0011871128: { feeIssue: 'Frais écartés. La fiche du 30/06/2026 indique 0,11 % de gestion et autres coûts administratifs ou d’exploitation. L’API Amundi indique un TER de 0,12 % le 13/12/2026. Même ISIN, dates et périmètres à rapprocher.',
    url: 'https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871128/FRA/FRA/RETAIL/ETF/20260630', asOf: '2026-06-30', checkedAt: '2026-12-13' },
}
export const alias = id => id === 'nasdaq-equal-selection' ? 'nasdaq-equal-weight' : id
export const themes = DEFAULT_THEMES.filter(t => t.id === alias(t.id)).map(t => ({
  ...t, nom: t.id === 'selection-emergents-5' ? 'Marchés développés, émergents et États-Unis' : t.nom,
  ids: t.etfs.map(e => e.isin),
}))
export const themeById = new Map(themes.map(t => [t.id, t]))
const date = value => String(value ?? '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')
const source = value => value?.startsWith('https://') && !/[?&](?:api.?key|token)=/i.test(value) ? value : null

function part(card) {
  const { isin, name } = card
  const listing = getPreferredInstrumentListing(isin)
  const record = AUTOMATED_ETF[isin] ?? {}
  const c = record.characteristics ?? {}
  const facts = getInstrumentFacts(isin)
  const doc = evidence[isin]
  const index = c.index || facts.benchmark
  const method = c.replicationMethod ?? facts.replicationMethod
  const income = c.distribution ?? facts.distribution
  const incomeLabel = /accum|capitalis/i.test(income) ? 'Capitalisation' : /distri|versant/i.test(income) ? 'Distribution' : null
  const replication = /synth|swap/i.test(method) ? 'Swap' : /phys/i.test(method) ? 'Physique' : null
  const hedge = c.currencyHedge ?? facts.currencyHedge
  const ticker = listing?.ticker
  const us = record.countries?.rows?.find(r => r.name === 'United States')?.weightPct
  const launch = date(doc?.inception ?? c.inceptionDate)
  const urls = [
    ['Émetteur', record.sourceUrl, c.checkedAt],
    ['Cotation', listing?.sourceUrl, listing?.checkedAt],
    ['Caractéristiques', c.sourceUrl, c.checkedAt],
    ['Indice', facts.characteristicsSource?.url, facts.characteristicsSource?.checkedAt],
    ['PEA', PEA_REVIEWS_BY_ISIN[isin]?.sourceUrl, PEA_REVIEWS_BY_ISIN[isin]?.checkedAt],
    ['Performance', record.performance?.sourceUrl ?? record.sourceUrl, record.performance?.checkedAt],
    ['Pays', record.countries?.sourceUrl ?? record.sourceUrl, record.countries?.asOf],
    ['Fiche au ' + doc?.asOf, doc?.url, doc?.checkedAt],
  ].filter(([,url,d]) => source(url) && d)
  return {
    isin, name, listing, ticker, index, replication, income: incomeLabel, hedge,
    kind: comparisonProductType({ isin, nom: name, isCopperEtc: isin === 'GB00B15KXQ89' }),
    provider: record.provider ?? name.split(' ')[0], swap: c.annualSwapRatePct,
    currency: record.currency, pea: getInstrumentPeaStatus(isin),
    fee: !Number.isFinite(c.annualSwapRatePct) && !doc?.feeIssue && c.checkedAt && Number.isFinite(c.terPct) && c.terPct >= 0 ? c.terPct : null,
    feeIssue: doc?.feeIssue, checked: c.checkedAt, urls, launch,
    allocation: record.assetAllocation, perf: record.performance, us, asOf: record.countries?.asOf, aum: record.aum,
    search: [name, record.provider, isin, index, facts.benchmark, ...getInstrumentListings(isin).map(l => l.ticker)].join(' '),
  }
}
export const catalogue = new Map(ETFS.map(card => [card.isin, part(card)]))
export const options = [...catalogue.values()].map(f => ({
  id: f.isin, isin: f.isin, label: f.name, search: f.search, group: f.provider,
  detail: [f.ticker, f.listing?.currency, f.income, f.index].filter(Boolean).join(' · '),
  badges: f.pea === true ? ['PEA'] : [],
}))
export const subjects = themes.map(t => ({
  id: t.id, label: t.emoji + ' ' + t.nom, group: t.group ?? 'Sélections',
  search: t.ids.map(i => catalogue.get(i)?.search).join(' '),
  detail: t.ids.map(i => catalogue.get(i)?.ticker).join(' · '),
}))

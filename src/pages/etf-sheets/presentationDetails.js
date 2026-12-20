import { AUTOMATED_ETF } from '../../data/automated-etf.js'
import { getInstrumentFacts } from '../../data/instrument-facts.js'
import { frenchCharacteristic, frenchLocation } from '../../data/french-characteristics.js'
import { holdingConcentration } from '../../data/exposure-observations.js'
import { multiAssetAllocationLines } from '../../data/lifestrategy.js'

const date = value => value.split('-').reverse().join('/')
const dated = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '')
const pct = value => `${value.toLocaleString('fr-FR', {maximumFractionDigits:2})} %`
const synthetic = facts => /swap|synthet|indirect|hybrid/i.test(facts.replicationMethod ?? '')
const clean = value => (value ?? '').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim()
const normalized = value => clean(value).toLocaleLowerCase('fr-FR').replace(/[^\p{L}\p{N}]/gu,'')
const excluded = /cash|derivative|liquidit|^autres$|^others?$|unassigned/i
const names = {
  'TG THERAPEUTICS INC': 'TG Therapeutics Inc',
  'TG Therapeutics Inc.': 'TG Therapeutics Inc.',
  'CARETRUST REIT INC': 'CareTrust REIT Inc',
  'CareTrust REIT Inc.': 'CareTrust REIT Inc.',
  'SAMSUNG ELECTRONIC CO LTD':'Samsung Electronics','DUPONT DE NEMOURS INC':'DuPont de Nemours','COINBASE GLOBAL CLASS A':'Coinbase (classe A)', 'CIRCLE INTERNET GROUP INC CLASS A':'Circle (classe A)', 'TAIWAN SEMICONDUCTOR MANUFACTURING':'TSMC', 'APPLE INC':'Apple', 'MICROSOFT CORP':'Microsoft', 'NVIDIA CORP':'Nvidia', 'AMAZON COM INC':'Amazon', 'AMAZON.COM INC':'Amazon', 'META PLATFORMS INC CLASS A':'Meta Platforms (classe A)', 'ALPHABET INC CLASS A':'Alphabet (classe A)', 'ALPHABET INC CLASS C':'Alphabet (classe C)'}
export const holdingName = name => {
  const value = clean(name)
  // Display only: retain legal suffixes and share classes for unmapped companies.
  // The observation's source name and security identity are never rewritten.
  return names[value] ?? (/^[^a-z]*[A-Z]/.test(value) ? value.toLocaleLowerCase('en').replace(/\b[\p{L}]/gu, c => c.toLocaleUpperCase('en')).replace(/\b(IBM|SAP|ASML|TSMC|HSBC|LVMH|ABB|BHP|AMD|ETF|REIT|PLC|AG|SE|SA)\b/gi, word => word.toUpperCase()).replace(/\b(Class|Cl) ([abc])\b/gi, (_m, _cl, share) => `(classe ${share.toUpperCase()})`) : value)
}

// Les titres du panier de substitution ne décrivent pas l'exposition d'un swap.
function qualifiedComposition(record, facts) {
  const observation = record?.holdings
  const usable = observation && (['index','tracked-index'].includes(observation.basis) || (!synthetic(facts) && observation.basis === 'fund'))
  return usable ? holdingConcentration(record) : null
}

export function presentationComposition(record, facts, { forPost = false } = {}) {
  const composition = qualifiedComposition(record, facts)
  if (!composition || (forPost && composition.weight < 50)) return ''
  const scope = composition.basis === 'index' ? 'de l’indice suivi' : 'du fonds'
  if (forPost) {
    const [first, second, third] = composition.top.map(row => holdingName(row.name))
    // Les noms de certains titres incluent leur date d’échéance.
    if (/\b(?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})\b/.test([first, second, third].join(' '))) return ''
    return `À elles trois, ${first}, ${second} et ${third} pèsent ${pct(composition.weight)} ${scope}.`
  }
  const positions = composition.top.map(row => `${holdingName(row.name)} (${pct(row.weightPct)})`).join(', ')
  return `Au ${date(composition.asOf)}, ${positions} forment les trois premières lignes publiées ${scope}. Elles représentent ensemble ${pct(composition.weight)}.`
}

export function presentationCountries(record, facts) {
  const observation = record?.countries
  if (!dated(observation?.asOf) || !observation.rows?.length) return ''
  if (synthetic(facts) && !['index','tracked-index'].includes(observation.basis)) return ''
  const rows = observation.rows.filter(row => row.name && !excluded.test(row.name) && Number.isFinite(row.weightPct) && row.weightPct > 0 && row.weightPct <= 100)
    .sort((a,b) => b.weightPct-a.weightPct).slice(0,3)
  if (!rows.length) return ''
  const scope = ['index','tracked-index'].includes(observation.basis) ? 'de l’indice' : 'du fonds'
  return `Répartition par pays publiée ${scope} au ${date(observation.asOf)} : ${rows.map(row => `${frenchCharacteristic(row.name)} ${pct(row.weightPct)}`).join(' · ')}.`
}

export function completePresentation(copy) {
  const facts = getInstrumentFacts(copy.isin)
  const record = AUTOMATED_ETF[copy.isin]
  const active = /active|sans indice|comparaison/i.test(facts.replicationMethod+' '+facts.benchmark)
  const benchmark = clean(record?.characteristics?.index || facts.benchmark)
  const intro = benchmark && !active && !normalized(copy.whatIs).includes(normalized(benchmark).replace(/index(?:usd|eur)?$/,''))
    ? `Indice suivi : ${benchmark}.\n\n` : ''
  const description = synthetic(facts) ? copy.whatIs.replace(/Tu détiens /g, 'Tu t’exposes à ') : copy.whatIs
  const swap = synthetic(facts) && !/swap|contrat d’échange/i.test(description) ? 'Le fonds utilise un swap : il échange tout ou partie de la performance de son panier de titres contre celle de l’indice. Ce panier de substitution peut donc contenir d’autres entreprises que l’indice suivi.' : ''
  const allocation = multiAssetAllocationLines(copy.isin).join('\n')
  const composition = presentationComposition(record, facts)
  const paragraphs = [intro+description, swap, presentationCountries(record,facts), composition, allocation]
  const postAllocation = multiAssetAllocationLines(copy.isin, { includeDate: false }).join('\n')
  const holdingsSource = record?.holdings?.sourceUrl ?? record?.sourceUrl
  const postComposition = holdingsSource && copy.category !== 'Obligataires'
    ? presentationComposition(record, facts, { forPost: true }) : ''
  const postExplanation = [description, postComposition, postAllocation]
  const count = record?.metrics?.numHoldings
  const positions = Number.isInteger(count?.value) && count.value > 0 && dated(count.asOf) && count.sourceUrl && (!facts.positionsAsOf || count.asOf>=facts.positionsAsOf)
    ? `${count.value.toLocaleString('fr-FR')} positions hors liquidités et dérivés au ${date(count.asOf)}`
    : /\d/.test(copy.positions ?? '') && facts.positionsAsOf ? copy.positions : null
  const hedge = facts.currencyHedge === true ? 'Couverture de change' : facts.currencyHedge === false ? 'Sans couverture de change' : null
  // Le domicile est une donnée de structure, la devise de part une unité comptable.
  const location = [facts.domicile && frenchCharacteristic(facts.domicile),facts.replicationMethod && frenchCharacteristic(facts.replicationMethod)].filter(Boolean).join(' · ')
  const duration = record?.metrics?.modelOad
  const riskMetric = Number.isFinite(duration?.value) && duration.value >= 0 && dated(duration.asOf) && duration.sourceUrl
    ? `Duration effective : ${duration.value.toLocaleString('fr-FR',{maximumFractionDigits:2})} ans au ${date(duration.asOf)}. Elle mesure la sensibilité aux taux, pas une durée minimale de détention.` : ''
  const swapFee = record?.characteristics?.annualSwapRatePct
  return {...copy,presentationCompleted:true,riskMetric,whatIs:paragraphs.filter(Boolean).join('\n\n'),positions,
    postWhatIs:postExplanation.filter(Boolean).join('\n\n'),
    aum:copy.aum,domicile:facts.domicile??null,replicationMethod:facts.replicationMethod??null,location:location || (copy.location ? frenchLocation(copy.location) : null),
    shareCurrency:record?.currency ?? null,currencyHedge:hedge,
    feeLabel:Number.isFinite(swapFee)?'Frais de gestion annuels':'Frais annuels',
    swapFee:Number.isFinite(swapFee)?`${pct(swapFee)} par an, en plus des frais de gestion`:null,
  }
}

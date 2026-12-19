import {dwsEqualWeight} from './lib/dws-equal-weight.mjs'
import {producerContract} from './producer-result-contract.mjs'
// Compact derived data. Full portfolios stay in the canonical holdings register.
import { writeFileSync } from 'node:fs'
import {indexQualificationReport}from './index-qualification-report.mjs'
import { SHEETS } from '../src/data/index-factsheets.js'
import { INSTRUMENT_FACTS_BY_ISIN } from '../src/data/instrument-facts.js'
import { INSTRUMENTS_BY_ISIN } from '../src/data/instruments.js'
import { AUTOMATED_ETF } from '../src/data/automated-etf.js'
import holdings from '../src/data/dca-complete-holdings.json' with { type: 'json' }
import holdingsStatus from '../src/data/dca-holdings-status.json' with { type: 'json' }
import observations from '../src/data/index-company-observations.json' with { type: 'json' }
import qualified from '../src/data/index-company-qualified.json' with { type: 'json' }
import config from './index-company-sources.json' with { type: 'json' }
import identities from '../src/data/index-company-identities.json' with { type: 'json' }
import { calculateConcentration, retainQualifiedComposition, qualifyPhysicalProxyIdentity } from '../src/data/index-concentration-core.js'
import {nativeIndexCompanyView,retainIndexCompanyView} from './lib/native-index-company-view.mjs'
import { emImiCompanyConcentration } from './lib/em-imi-company-concentration.mjs'

const expectedIndexIds = [...new Set([...SHEETS.map(d=>d.id),...config.additionalIndices.map(d=>d.id),...Object.keys(config.physicalProxies),...Object.keys(config.nativeReferences??{})])]
const contractReportAt=process.argv.indexOf('--report')
const individualContract=contractReportAt>=0?producerContract('index-company-qualification','index-company-qualification-observations',expectedIndexIds.map(id=>({id:'qualification:'+id,instrument:id,fields:['company-composition'],selected:true}))):null
if(individualContract)individualContract.start(process.argv[contractReportAt+1])
const output = {}
const labelRows = rows => rows.map(row => [row.label ?? row.name, row.weightPct])
const missing = reason => ({ available: false, reason })
const officialSpCompositions = new Set(['sp-global-dividend-aristocrats', 'sp-euro-dividend-aristocrats'])
const embeddedAllocationMethods = new Map([
  ['same-snapshot-equity-country-of-risk-and-sector', 'Pays de risque et secteurs agrégés avec les poids du même portefeuille daté ; les montants hors actions ne sont pas renormalisés.'],
  ['same-dws-holdings-payload-allocations', 'Pays d’enregistrement et secteurs dérivés de la même réponse DWS que les positions, avec la ventilation nette publiée.'],
  ['same-date-state-street-published-allocations', 'Pays et secteurs publiés par State Street à la date du fichier de positions.'],
])
for (const definition of [...SHEETS, ...config.additionalIndices.map(c => ({ ...c, title: c.name }))]) {
  const id = definition.id, extra = config.additionalIndices.find(row => row.id === id)
  const original = extra ? observations[id]?.facts : definition.indexFacts
  output[id] = missing('Les principales lignes disponibles ne certifient pas les dix premières entreprises après regroupement. Aucune composition complète qualifiée pour cet indice exact.')
  if(config.nativeReferences?.[id]) {
    output[id]=nativeIndexCompanyView(definition,config.nativeReferences[id],holdings,holdingsStatus,identities)
    continue
  }
  const native = extra && observations[id]?.companyFund
  if (native) {
    const result = native.classificationAsOf === native.asOf && native.basis === 'physical-creation-basket'
      ? calculateConcentration(native, identities) : missing('Portefeuille et classification incompatibles : qualification suspendue')
    output[id] = { ...result, asOf: native.asOf, checkedAt: native.checkedAt, sourceUrl: native.sourceUrl,
      sourceLabel: native.sourceLabel, sourceProductCode: native.sourceProductCode, sourceBasis: native.basis, sha256: native.sha256,
      approximation: true, method: native.method, identitySourceUrl: native.identitySourceUrl,
      identityCheckedAt: native.identityCheckedAt, classificationSourceUrl: native.classificationSourceUrl,
      classificationAsOf: native.classificationAsOf, indexIdentitySourceUrl: native.indexIdentitySourceUrl,
      refresh: observations[id]?.companyStatus,
      visualFacts: { asOf: native.asOf, countries: native.countries, sectors: native.sectors,
        holdings: result.available ? result.top.map(row => [row.name, row.weightPct]) : [],
        source: { url: native.sourceUrl, checkedAt: native.checkedAt, sha256: native.sha256 },
        constituents: null, targetConstituents: null } }
    continue
  }
  // Index tables first: the three one-security-per-company universes are qualified
  // by their own index rules; every line also needs its reviewed ISIN.
  if (extra && original) {
    const rows = original.holdings.map(([name, weightPct]) => ({ name, weightPct, isin: config.reviewedSecurityLabels[name] }))
    const record = { rows, asOf: original.asOf, sourceUrl: original.source.url, checkedAt: original.source.checkedAt, sha256: original.source.sha256,
      complete: false, topCompaniesCertified: extra.singleSecurityPerCompany === true }
    const result = calculateConcentration(record, identities)
    output[id] = { ...result, asOf: original.asOf, checkedAt: original.source.checkedAt, sourceUrl: original.source.url, sourceLabel: original.source.label,
      approximation: false, method: extra.method, methodologyUrl: extra.methodologyUrl, refresh: observations[id]?.status }
    output[id].visualFacts = original
    if (id === 'msci-korea') output[id].reason = 'La fiche MSCI Korea publie dix titres, soit neuf entreprises après regroupement des deux catégories Samsung Electronics. Le dixième émetteur ne peut pas être déterminé. MSCI Korea 20/35 est un autre indice.'
    continue
  }
  const proxy = config.physicalProxies[id]
  if (!proxy) continue
  const full = holdings[proxy.isin], fund = AUTOMATED_ETF[proxy.isin]
  const observed = fund?.characteristics
  const facts = INSTRUMENT_FACTS_BY_ISIN[proxy.isin] ?? { benchmark: observed?.index, replicationMethod: observed?.productStructure ?? observed?.replicationMethod, characteristicsSource: { url: fund?.sourceUrl, checkedAt: observed?.checkedAt } }
  try {
    const replication = qualifyPhysicalProxyIdentity(observed, proxy)
    if (facts?.benchmark !== proxy.benchmark || !/^(Physical|Physique|Physisch|Direct Replication \(physically\))/.test(facts.replicationMethod ?? '')) throw new Error('Benchmark exact ou réplication physique non confirmé')
    if (full?.basis !== 'fund' || full.complete !== true) throw new Error('Composition physique complète absente')
    if (full.rows.some(row => INSTRUMENT_FACTS_BY_ISIN[row.isin]?.replicationMethod)) throw new Error('Fonds sous-jacent présent : transparisation de même date exigée')
    // A single composition date for all three bands and the concentration visual.
    const embedded = full.compositionFacts
    const allocationFields = ['countries', 'sectors']
    const sameProof = (url, sha256) => Boolean(url && sha256 && allocationFields.every(key =>
      embedded?.[key]?.sourceUrl === url && embedded[key].sha256 === sha256))
    const boundToBook = embedded?.method === 'same-snapshot-equity-country-of-risk-and-sector' ||
      (embedded?.method === 'same-dws-holdings-payload-allocations' && sameProof(full.sourceUrl, full.sha256)) ||
      (embedded?.method === 'same-date-state-street-published-allocations' && sameProof(full.identitySourceUrl, full.identitySha256))
    const embeddedMethod = boundToBook && embedded.asOf === full.asOf && embedded.basis === 'fund' && embeddedAllocationMethods.get(embedded.method)
    const allocations = embeddedMethod ? embedded : fund
    if (!allocationFields.every(key => allocations?.[key]?.asOf === full.asOf && allocations[key].rows?.length)) {
      const date = block => block?.asOf ?? 'absente'
      throw new Error(`Dates des positions, pays et secteurs incompatibles (positions ${full.asOf}, pays ${date(allocations?.countries)}, secteurs ${date(allocations?.sectors)}) ; aucun mélange de photographies`)
    }
    const record = { ...full, checkedAt: full.checkedAt ?? holdingsStatus[proxy.isin]?.lastSuccessAt }
    const result = id === 'msci-em-imi' && proxy.isin === 'IE00BKM4GZ66'
      ? emImiCompanyConcentration(record, identities)
      : id === 'msci-em-ex-china' && proxy.isin === 'IE00BMG6Z448'
        ? emImiCompanyConcentration(record, identities, true) : id === 'sp500-equal-weight' && proxy.isin === 'IE00BLNMYC90' && embeddedMethod
        && embedded.method === 'same-dws-holdings-payload-allocations'
        ? dwsEqualWeight(record, identities) : calculateConcentration(record, identities)
    if (!result.available) throw new Error(result.reason)
    output[id] = { ...result, sourceRowCount: full.rows.length, asOf: full.asOf, checkedAt: record.checkedAt,
      sourceUrl: full.sourceUrl, sourceLabel: INSTRUMENTS_BY_ISIN[proxy.isin]?.name ?? proxy.isin, sourceIsin: proxy.isin,
      identitySourceUrl: facts.characteristicsSource.url, identityCheckedAt: facts.characteristicsSource.checkedAt,
      observedIdentitySourceUrl: fund.sourceUrl, observedIdentityCheckedAt: observed.checkedAt,
      productStructure: replication.structure, replicationMethodology: replication.methodology,
      approximation: true, method: `Positions d’un ETF physique suivant exactement ${proxy.benchmark}. Poids publiés rapportés à l’actif total, sans renormalisation. Liquidités et écarts de réplication inclus dans le reste.${embeddedMethod ? ' ' + embeddedMethod : ''}${result.unidentifiedHolding ? ' Le poids des lignes non cotées sans ISIN reste dans le solde. Il est inférieur à l’écart entre les 10e et 11e émetteurs identifiés.' : ''}`,
      ...(embeddedMethod && embedded.countries.sourceUrl ? {
        allocationSourceUrl: embedded.countries.sourceUrl, allocationSha256: embedded.countries.sha256,
      } : {}),
      refresh: holdingsStatus[proxy.isin],
      visualFacts: { asOf: full.asOf, countries: labelRows(allocations.countries.rows), sectors: labelRows(allocations.sectors.rows),
        holdings: result.top.map(row => [row.name, row.weightPct]), source: { url: full.sourceUrl, checkedAt: record.checkedAt },
        // A fund's security count is never presented as the index's count.
        constituents: null, targetConstituents: null }
    }
  } catch (error) { output[id] = missing(error.message) }
}
// The index producer promotes the three observations together. Fail before
// writing the qualified file, including on revalidation after a rebase.
if (process.argv.includes('--apply') || process.argv.includes('--check-logos')) {
  const { SHEETS: catalogue } = await import('../src/pages/factsheet-tweets/data.js')
  const { checkFactsheetLogos } = await import('./check-factsheet-logos.mjs')
  const { companyLogoIdentity } = await import('../src/pages/factsheet-tweets/companyLogos.js')
  for (const [id, candidate] of Object.entries(output)) {
    const previous = qualified[id]?.companies
    if (!candidate.available) continue
    const ranks = rows => new Map((rows ?? []).map((r, i) => [r.id, i + 1]))
    const before = ranks(previous?.top), after = ranks(candidate.top)
    for (const issuer of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(issuer) !== after.get(issuer))
        console.log(id, issuer, before.get(issuer) ?? 'entrée', '→', after.get(issuer) ?? 'sortie')
    }
    for (const [i, row] of candidate.top.entries()) {
      if (!companyLogoIdentity({ id }, row.name, row.securities)?.file)
        console.warn(id, candidate.asOf, 'composition', i + 1, row.name, row.securities, 'à vérifier')
    }
  }
  checkFactsheetLogos(catalogue, 'public', console.warn)
}
const failures = []
for (const [id, candidate] of Object.entries(output)) {
  const saved = qualified[id]?.companies
  const previous = officialSpCompositions.has(id) && saved?.approximation ? undefined : saved
  output[id] = candidate.sourceBasis==='qualified-native-index'||previous?.sourceBasis==='qualified-native-index'
    ? retainIndexCompanyView(candidate,previous) : retainQualifiedComposition(candidate, previous)
  if (!candidate.available && previous?.available) failures.push({ id, field: 'company-composition', error: candidate.reason })
  if(candidate.available&&output[id].retained&&output[id].refresh?.status==='failed')
    failures.push({id,field:'company-composition',error:output[id].refresh.error})
  if (process.argv.includes('--apply') && candidate.available && !output[id].retained &&
      (!previous || candidate.asOf >= previous.asOf || output[id].sourcePromotion)) {
    const record = qualified[id] ??= {}
    record.companies = output[id]
    ;(record.companiesHistory ??= {})[candidate.asOf] ??= candidate
  }
}
if (process.argv.includes('--apply')) writeFileSync(new URL('../src/data/index-company-qualified.json', import.meta.url), JSON.stringify(qualified, null, 2) + '\n')
const reportAt = process.argv.indexOf('--report')
if (reportAt >= 0) writeFileSync(process.argv[reportAt + 1], JSON.stringify(individualContract.finish(indexQualificationReport(output,failures,new Date().toISOString(),expectedIndexIds))) + '\n')
writeFileSync(new URL('../src/data/index-company-compositions.json', import.meta.url), JSON.stringify(output) + '\n')
console.log(`Concentration: ${Object.values(output).filter(row => row.available).length}/${Object.keys(output).length} indices qualifiés`)

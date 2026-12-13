import { angles } from './angles.js'
import { indexObservation, sortedRows, sumRows, sectorLabel, sectorMethodLabel, companyLabel, countryLabel } from './editorial.js'

const number = (value, digits = 2) => value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const pct = value => `${value > 0 ? '+' : ''}${number(value)} %`
const weight = value => value > 0 && value < .005 ? '< 0,01 %' : `${number(value, Number.isInteger(value) ? 0 : 2)} %`
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('/') : value

// A ranking of securities cannot prove the tenth issuer after grouping share classes.
// Keep a separately dated issuer ranking only when the index itself is documented.
function verifiedCompanies(sheet, c) {
  if (c?.status !== 'available' || c.approximation || c.top?.length !== 10 || !Number.isFinite(c.topWeight)
    || !c.top.every(row => Number.isFinite(row.weightPct)) || sheet.holdings !== sheet.indexFacts?.holdings) return null
  return c
}

function positions(lines, sheet, concentration) {
  const rows = sortedRows(sheet.holdings).slice(0, 10)
  if (!rows.length) return
  const issuers = rows.map(([name]) => companyLabel(name).replace(/ \(classe [AC]\)| \(préférentielles\)| (PN|ON)$/g, ''))
  const distinct = new Set(issuers).size === rows.length
  const noun = distinct ? 'entreprises' : 'lignes'
  lines.push('', rows.length === 1 ? '🏆 La première position' : `🏆 Les ${rows.length} premières ${noun}`)
  rows.forEach(([name, value], i) => lines.push(`${i + 1}. ${companyLabel(name)} : ${weight(value)}`))
  lines.push('', rows.length === 1 ? `Cette première ligne représente ${weight(rows[0][1])} de l’indice.`
    : `Ces ${rows.length} ${noun} représentent ${weight(sumRows(rows))} de l’indice.`)
  if (!distinct) lines.push('Plusieurs catégories d’actions d’une même entreprise figurent dans ce classement.')
  const c = verifiedCompanies(sheet, concentration)
  if (c && (!distinct || rows.length < 10 || c.asOf !== sheet.indexFacts.asOf)) {
    lines.push('', `Par entreprise au ${date(c.asOf)}, toutes catégories d’actions regroupées, les dix premières pèsent ${weight(c.topWeight)}.`)
    for (const row of c.top) lines.push(`• ${companyLabel(row.name)} : ${weight(row.weightPct)}`)
  }
}

export function buildFactsheetTweet(sheet, concentration) {
  const angle = angles[sheet.id]
  const article = /^(EURO|iShares)/i.test(sheet.index) ? 'de l’' : 'du '
  const lines = [`🔎 Dans les coulisses ${article}${sheet.index}`, '',
    angle?.hook ?? `Que contient votre ETF quand il suit ${sheet.index} ?`, '']
  const count = sheet.constituents ?? sheet.indexFacts?.targetConstituents
  const badge = Number.isFinite(count) ? ` · ${number(count, 0)} ${sheet.constituents == null ? 'sociétés visées' : 'titres'}` : ''
  const countries = sortedRows(sheet.countries)
  const named = countries.filter(([name]) => !/autres|others/i.test(name)).slice(0, 5)
  const sectors = sortedRows(sheet.sectors).filter(([name]) => !/autres|others/i.test(name)).slice(0, 4)
  const transition = sheet.id === 'world' ? 'Voyons ensemble ce qu’il contient'
    : named.length === 1 ? 'Regardons quelles activités dominent ce marché'
    : sectors.length === 1 ? 'Où sont établies les entreprises du secteur ?'
    : sheet.methodologyPanels?.length ? 'Voici ce que donne la sélection' : 'Regardons les poids dans le détail'
  lines.push(`${transition} 👇`, '', `Composition de l’indice${sheet.snapshot ? ' au ' + date(sheet.snapshot) : ''}${badge}`)
  if (named.length) {
    lines.push('', named.length === 1 ? '🌍 Pays' : '🌍 Les principaux pays')
    for (const [name, value] of named) lines.push(`${countryLabel(name)} : ${weight(value)}`)
    const rest = sumRows(countries) - sumRows(named)
    if (rest > .005) lines.push(`Autres pays publiés : ${weight(rest)}`)
  }
  if (sectors.length) {
    lines.push('', sectors.length === 1 ? '🏢 Secteur' : '🏢 Les principaux secteurs')
    for (const [name, value] of sectors) lines.push(`${sectorLabel(name)} : ${weight(value)}`)
    if (sheet.indexFacts?.sectorMethod) lines.push(`Classification de la fiche : ${sectorMethodLabel(sheet.indexFacts.sectorMethod)}.`)
  }
  positions(lines, sheet, concentration)
  lines.push('', '💡 Ce qu’il faut savoir', indexObservation(sheet))
  const first = sortedRows(sheet.holdings)[0]
  if (sheet.id === 'world' && first) lines.push('', `Sur 100 € qui suivent l’indice, ${number(first[1])} € correspondent ainsi à ${companyLabel(first[0])}.`)
  for (const [title, text] of sheet.methodologyPanels ?? []) lines.push('', `🔎 ${title.charAt(0) + title.slice(1).toLowerCase()}`, text)

  const p = sheet.performance
  const target = p.kind === 'ETF' ? `de l’ETF ${sheet.isin}` : 'de l’indice'
  const years = [...(sheet.returns ?? [])].filter(([, value]) => Number.isFinite(value)).sort(([a],[b]) => a-b)
  if (years.length) {
    lines.push('', `📊 Les performances ${target} par année`, `${p.detail.replace(/\.$/, '')}.`)
    if (p.currencyNote) lines.push(p.currencyNote)
    for (const [year, value] of years) lines.push(`${year} : ${pct(value)}`)
  }
  const annualized = [[5, p.annualizedFiveYear], [10, p.tenYear]].filter(([, value]) => Number.isFinite(value))
  if (annualized.length) {
    lines.push('', `📈 Performances annualisées ${target} au ${date(p.date)}`)
    for (const [period, value] of annualized) lines.push(`Sur ${period} ans : ${pct(value)} par an`)
  }
  if (p.historyNote) lines.push('', `⚠️ ${p.historyNote.replace('Les poids sont ceux de l’indice au 31 août 2026 ; les rendements', 'Les rendements')}`)
  lines.push('', `💬 ${angle?.question ?? `Quelle place réserveriez-vous à ${sheet.index} dans votre portefeuille ?`}`)
  return lines.join('\n')
}

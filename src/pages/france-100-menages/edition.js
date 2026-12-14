import { containsSource, publication } from './publication.js'
import bank from './editions.json' with { type: 'json' }
import sources from './references.json' with { type: 'json' }
import review from '../../data/france-edition-review.json' with { type: 'json' }
import { HOUSEHOLD_STATISTICS } from '../../data/household-statistics.js'

export const format = (n, digits) =>
  n
    .toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits ?? 2 })
    .replaceAll('\u202f', ' ')
export const catalog = bank
export const archive = HOUSEHOLD_STATISTICS.find((r) => r.id === 'bills-on-time')
const related = { N01: ['E12', 'E13'], N12: ['E02'], N04: ['E05', 'E21', 'E22'], P18: ['E02', 'E03'] }
export function needsReview(item, observations = HOUSEHOLD_STATISTICS, changes = review) {
  const keys = [item.source]
  if (['E10', 'E11', 'E26', 'E29'].includes(item.code)) keys.push('X')
  const links = { N01: 'N10', N10: 'N01', E13: 'P01', E19: 'E05', E23: 'E04', E25: 'E07', P02: 'E13' }
  if (links[item.code] && changes[links[item.code]]) return 'Preuve à revoir • ' + changes[links[item.code]]
  if (changes[item.code]) return 'Preuve à revoir • ' + changes[item.code]
  if (keys.some((key) => changes[key]))
    return 'La publication source a changé. Vérification du tableau nécessaire.'
  for (const entry of bank) {
    if (
      !entry.evidence ||
      !keys.includes(entry.source) ||
      (entry.code !== item.code && !related[item.code]?.includes(entry.code))
    )
      continue
    const observed = observations.find((r) => r.id === entry.id)?.automatedEvidence
    for (const [field, value] of Object.entries(entry.evidence)) {
      if (observed?.[field] !== value)
        return (
          entry.title +
          ' • ' +
          field +
          ' (fiche ' +
          value +
          ', collecte ' +
          (observed?.[field] ?? 'absente') +
          ').'
        )
    }
  }
  return ''
}

import { comparisons, indicator, metrics } from './comparisons.js'
import { simulate } from './scenarios.js'
export { loan } from './scenarios.js'
function history(item, start, end) {
  const i = item.years.indexOf(start),
    j = item.years.indexOf(end)
  if (i < 0 || j <= i) throw Error('Période non comparable')
  const years = item.years.slice(i, j + 1),
    values = item.values.map((row) => row.slice(i, j + 1))
  if (values.some((row) => row.length !== years.length || !row.every(Number.isFinite)))
    throw Error('Observation manquante')
  const [first] = values,
    a = first[0],
    b = first.at(-1),
    period = start + '–' + end
  let { method, caption, heading, table } = item,
    text
  const f = format
  const points = (d) =>
    Math.abs(d) < 1e-8
      ? 'stable'
      : (d > 0 ? '+' : '−') + f(Math.abs(d)) + ' point' + (Math.abs(d) >= 2 ? 's' : '')
  if (item.code === 'P04' || item.code === 'P07') {
    if (a <= 0) throw Error('Base non positive')
    if (item.code === 'P04') caption += ' • indice 100 en 1996'
    const rate = ((b - a) * 100) / a
    const change = (rate > 0 ? '+' : '') + f(rate, 1)
    method =
      'Variation sur les indices ou montants publiés • (' +
      f(b) +
      ' / ' +
      f(a) +
      ' − 1) × 100 = ' +
      change +
      ' %.'
  } else if (item.code !== 'N08') {
    heading =
      comparisons[item.code].title ??
      (item.labels.length === 1
        ? item.labels[0]
        : item.code === 'P68'
          ? 'Pension et réversion'
          : 'Le poids des pensions')
    const rows = values.map((row, index) => {
      const a = row[0],
        b = row.at(-1)
      return (
        item.labels[index] +
        ' • ' +
        f(a) +
        ' ' +
        item.unit +
        ' en ' +
        start +
        ' et ' +
        f(b) +
        ' ' +
        item.unit +
        ' en ' +
        end +
        ' (' +
        (item.unit === '%' ? points(b - a) : (b > a ? '+' : '') + f(b - a) + ' €') +
        ')'
      )
    })
    const scope =
      item.source === 'L'
        ? 'Ménages en France hors Mayotte, en début d’année.'
        : item.code === 'P69'
          ? 'Les écarts comparent deux taux de croissance annuels.'
          : item.source === 'V' && item.unit === '€'
            ? 'France métropolitaine, en euros constants de 2024.'
            : item.source === 'X'
              ? 'Personnes en logement ordinaire en France métropolitaine.'
              : item.source === 'H'
                ? 'Ménages en logement ordinaire en France hors Mayotte.'
                : item.source === '2416972'
                  ? 'Pensions brutes mensuelles en euros courants.'
                  : item.code === 'P70'
                    ? 'Les données de 2023 sont provisoires.'
                    : 'Seuil fixé à 60 % du niveau de vie médian.'
    text =
      item.hook +
      '\n\n' +
      rows.join('\n') +
      '\n\n' +
      (item.code === 'P70' && end !== 2023 ? 'Part du produit intérieur brut de chaque pays.' : scope)
    if (item.code === 'P70') table = 'Eurostat • pensions en part du PIB'
    if (['P67', 'P68'].includes(item.code)) table = 'Tableau 2 • résidents France • ' + heading
    if (item.code === 'P84') table = 'Figure 3 • intensité de la pauvreté'
    if (item.code === 'P70' && end !== 2023) item.status = 'Édition citée'
    method =
      'Écart entre les deux observations publiées en ' +
      (item.unit === '%'
        ? 'points de pourcentage'
        : item.source === 'V'
          ? 'euros de 2024'
          : 'euros courants') +
      '. ' +
      (item.source === '2416972' ? 'Les années 2018 et 2019 sont fragiles selon la Drees.' : '')
  }
  return { period, years, values, text, method, table, heading, caption }
}
export function edition(item, year, finish, options = {}) {
  const { code } = item
  if (code === 'E27' || item.id === archive.id) throw Error('E27 suspendu')
  const original = bank.find((x) => x.code === code)
  if (
    !original ||
    !item.period?.trim() ||
    !sources[item.source] ||
    (item.source !== 'M' &&
      (!Array.isArray(item.values) ||
        item.values.length !== original.values.length ||
        !item.values.length ||
        !item.values.flat().every(Number.isFinite)))
  )
    throw Error('Chiffres manquants ou référence absente')
  if (item.source !== 'M' && code !== 'N05' && !item.years && item.values.some((x) => typeof x !== 'number'))
    throw Error('Observation non numérique')
  if (
    item.unit === '%' &&
    !['P62', 'P69', 'P73', 'P03'].includes(code) &&
    item.values.flat().some((x) => x < 0 || x > 100)
  )
    throw Error('Part hors limites')
  if (code === 'P18' && item.values.length !== 9) throw Error('Décile manquant')
  if (['P69', 'P43', 'N10', 'P47', 'P40'].includes(code) && item.values.length !== 2)
    throw Error('Paire manquante')
  if (code === 'P40' && !/^S1 \d{4}$/.test(item.period)) throw Error('Premier semestre attendu')
  if (code === 'P43' && !/^T[1-4] \d{4}$/.test(item.period)) throw Error('Trimestre attendu')
  if (
    item.years &&
    (item.years.some((y, i) => !Number.isInteger(y) || (i && y <= item.years[i - 1])) ||
      item.values.some((row) => !Array.isArray(row) || row.length !== item.years.length))
  )
    throw Error('Série incomplète')
  if (!item.years && !options.history && (year != null || finish != null))
    throw Error('Période non comparable')
  if (options.mode != null && !metrics[code]?.includes(options.mode)) throw Error('Indicateur inconnu')
  const mode = options.mode ?? metrics[code]?.[0]
  const extra = options.history ? comparisons[code] : null
  if (options.history && !extra) throw Error('Comparaison indisponible')
  const result = { ...item, ...extra, mode }
  if (extra) result.title = item.title
  if (item.source === 'M') Object.assign(result, simulate(code, options))
  else {
    Object.assign(result, indicator(item, mode))
    if (result.years)
      Object.assign(result, history(result, year ?? result.years[0], finish ?? result.years.at(-1)))
    if (code === 'N01') {
      result.table = 'Figure 4 • Ensemble • D1 à D9, P95 et P99'
      result.method =
        'Comparaison stricte avec les seuils publiés, sans interpolation de rang. Net avant impôt, en équivalent temps plein. Alternants, stagiaires et contrats aidés inclus, hors agriculture et particuliers employeurs.'
    }
  }
  if (!result.values.length || result.values.flat().some((v) => typeof v !== 'string' && !Number.isFinite(v)))
    throw Error('Observation manquante')
  if (
    ['P18', 'N12', 'N10', 'N02', 'P58'].includes(code) &&
    result.values.some((n, i) => i && n <= result.values[i - 1])
  )
    throw Error('Seuils incohérents')
  if (code === 'N10') {
    const lower = bank.find((x) => x.code === 'N01')
    if (
      lower.period !== result.period ||
      lower.source !== result.source ||
      !(lower.values[8] < result.values[0])
    )
      throw Error('Centiles incompatibles avec les déciles')
  }
  if (code === 'P69' && !result.years) {
    const series = comparisons.P69
    const i = series.years.indexOf(Number(result.period))
    if (i < 0) throw Error('Année incompatible avec la série de pensions')
  }
  result.text = publication(result, format, bank)
  if (!result.text?.trim() || containsSource(result.text) || /NaN|undefined|Infinity/.test(result.text))
    throw Error('Texte à vérifier avant publication')
  result.reference = sources[result.source]
  return result
}
export function filename(data) {
  const context = JSON.stringify([
    data.source,
    data.reference.published,
    data.table,
    data.period,
    data.heading,
    data.note,
    data.columns,
    data.delta,
    data.focus,
    data.caption,
    data.labels,
    data.values,
    data.parameters,
    data.mode,
    data.unit,
    data.text,
  ])
  let hash = 2166136261
  for (const char of context) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return [
    'france-en-chiffres',
    data.code,
    (hash >>> 0).toString(16),
    data.period.replaceAll(/[^0-9A-Za-z]+/g, '-'),
  ].join('-')
}

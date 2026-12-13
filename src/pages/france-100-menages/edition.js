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
  const [first, second] = values,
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
  if (item.code === 'N08') {
    const c = second[0],
      d = second.at(-1)
    const lead = (a, c) =>
      a === c
        ? 'les deux placements étaient à égalité'
        : a > c
          ? 'l’assurance-vie arrivait en tête'
          : 'l’épargne logement arrivait en tête'
    const intro =
      a === c || b === d
        ? `En ${start}, ${lead(a, c)}. En ${end}, ${lead(b, d)}.`
        : a < c && b > d
          ? `En ${start}, les ménages étaient plus nombreux à avoir un PEL ou un CEL qu’une assurance-vie. En ${end}, c’était l’inverse.`
          : `Entre l’assurance-vie et l’épargne logement, quel placement était le plus répandu en ${start} ? Et en ${end} ?`
    text = `${intro}

Voici la part des ménages qui en détenaient en France métropolitaine, d’après l’Insee 👇

Assurance-vie • ${f(a)} % → ${f(b)} % (${points(b - a)})
Épargne logement • ${f(c)} % → ${f(d)} % (${points(d - c)})

Un ménage peut avoir les deux. L’Insee ne dit pas combien ont fermé un PEL pour alimenter leur assurance-vie.`
  } else if (item.code === 'P04' || item.code === 'P07') {
    if (a <= 0) throw Error('Base non positive')
    const rate = ((b - a) * 100) / a,
      change = (rate > 0 ? '+' : '') + f(rate, 1)
    if (item.code === 'P07') {
      text = `💶 Combien valait une heure au Smic en ${start} ? En moyenne ${f(a, 2)} € bruts, contre ${f(b, 2)} € en ${end}.

Sur une semaine de 35 heures, ça représente ${f(35 * Math.abs(b - a), 2)} € bruts d’écart.

Le Smic peut changer plusieurs fois dans l’année. L’Insee compare ici les moyennes annuelles en France hors Mayotte. La variation de ${change} % est en euros courants, sans correction de la hausse des prix.`
    } else {
      caption += ' • indice 100 en 1996'
      text = `💶 Entre ${start} et ${end}, le salaire ${item.mode === 'Moyenne' ? 'moyen' : 'médian'} du privé a-t-il progressé plus vite que les prix en France ?

${change} % une fois l’inflation déduite. L’indice de l’Insee passe de ${f(a, 1)} à ${f(b, 1)}, avec une base de 100 en 1996.

${item.mode === 'Moyenne' ? 'Les hausses des salaires les plus élevés peuvent tirer la moyenne vers le haut.' : 'On regarde le milieu du classement à deux dates. La personne qui occupait cette place en ' + start + ' a très bien pu décrocher une promotion depuis.'} Les montants sont nets avant impôt, en équivalent temps plein.`
    }
    method =
      'Variation sur les indices ou montants publiés • (' +
      f(b) +
      ' / ' +
      f(a) +
      ' − 1) × 100 = ' +
      change +
      ' %.'
  } else {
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
            ? 'Montants en euros constants de 2024.'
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
      (item.code === 'P70' && end !== 2023 ? 'Source Eurostat.' : scope)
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
  const mode = options.mode ?? metrics[code]?.[0]
  const extra = options.history ? comparisons[code] : null
  if (options.history && !extra) throw Error('Comparaison indisponible')
  const result = { ...item, ...extra, mode }
  if (extra) result.title = item.title
  if (item.source === 'M') Object.assign(result, simulate(code, options))
  else {
    const figures = item.values.flat().filter((v) => typeof v === 'number')
    result.text = item.text.replace(/\{v(\d+)\}/g, (_, index) => {
      if (!Number.isFinite(figures[index])) throw Error('Chiffre manquant')
      return format(figures[index])
    })
    Object.assign(result, indicator(item, mode, format))
    if (result.years)
      Object.assign(result, history(result, year ?? result.years[0], finish ?? result.years.at(-1)))
    if (code === 'N01') {
      const v = result.values
      if (v.length !== 9 || !v.every((x, j) => x > 0 && (!j || x > v[j - 1])))
        throw Error('Seuils manquants ou incohérents')
      const sample = 3000,
        idx = v.filter((n) => sample > n).length
      const rank = idx
        ? 'vous faisiez partie des ' + (100 - idx * 10) + ' % les mieux payés'
        : 'vous ne dépassiez pas le premier seuil'
      result.text = `💶 Avec 3 000 € nets par mois, ${rank} du privé en France en ${result.period}.

Et pour atteindre le seuil des 10 % les mieux payés ? Il fallait ${format(v[8])} € par mois.

Voici comment lire les chiffres de l’Insee 👇

${v.map((x, j) => (j + 1) * 10 + ' % gagnent moins de ' + format(x) + ' €').join('\n')}

Pour vous situer, prenez votre salaire net avant impôt sur le revenu, en équivalent temps plein. À 80 %, divisez votre net par 0,8 pour avoir un ordre de grandeur.`
      result.method =
        'Comparaison stricte avec les neuf seuils publiés, sans interpolation de rang. L’Insee inclut les alternants, les stagiaires et les contrats aidés. L’agriculture et les salariés des particuliers employeurs sont hors champ.'
    }
  }
  if (!result.values.length || result.values.flat().some((v) => typeof v !== 'string' && !Number.isFinite(v)))
    throw Error('Observation manquante')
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

import ircom from './ircom.json' with { type: 'json' }
import filo from './filosofi.json' with { type: 'json' }
import geo from './geo.json' with { type: 'json' }
import dvf from './dvf.json' with { type: 'json' }
import insee from './insee.json' with { type: 'json' }
import policy from '../../data/freshness-policy.json' with { type: 'json' }

export const topics = {
  niveau: 'Niveau de vie médian',
  pauvrete: 'Taux de pauvreté',
  appartement: 'Surface • Appartements',
  maison: 'Surface • Maisons',
  prix: 'Prix de 60 m² • Appartements',
  salaires: 'Traitements et salaires par foyer',
  pensions: 'Pensions et retraites par foyer',
  impot: 'Foyers imposés',
  communes: 'Habitants des petites communes',
}
const rules = policy.franceCartes
export const fmt = (n) => n.toLocaleString('fr-FR').replaceAll('\u202f', ' ')
export const surface = (amount, median) => (median > 0 ? amount / median : null)
export function rank(rows, direction) {
  const sorted = rows
    .filter((r) => r.raw != null)
    .sort((a, b) => direction * (a.raw - b.raw) || a.code.localeCompare(b.code))
  let place = 0
  return sorted.map((r, i) => {
    if (sorted[i - 1]?.raw !== r.raw) place = i + 1
    return { ...r, place, tie: sorted[i + 1]?.raw === r.raw || place !== i + 1 }
  })
}
const themes = {
  salaires: {
    tax: true,
    title: 'Quels traitements et salaires déclarés ?',
    subtitle: 'Moyenne annuelle par foyer fiscal concerné',
    unit: 'k€',
    cuts: [28, 31, 34, 37, 40],
    measure: (r) => r.pay / r.employees,
    label: 'le montant moyen est le',
    note: 'Rubrique fiscale « Traitements et salaires » avant déduction forfaitaire, par foyer déclarant ces revenus. Cette moyenne diffère du salaire net individuel.',
  },
  pensions: {
    tax: true,
    title: 'Quelles pensions déclarées ?',
    subtitle: 'Retraites et pensions • moyenne annuelle par foyer concerné',
    unit: 'k€',
    cuts: [21, 23, 25, 27, 29],
    measure: (r) => r.pensions / r.retired,
    label: 'le montant moyen est le',
    note: 'Retraites, pensions et rentes de la rubrique fiscale avant déduction forfaitaire, par foyer fiscal concerné. Un foyer peut réunir plusieurs bénéficiaires.',
  },
  impot: {
    tax: true,
    title: 'Quels foyers paient l’impôt sur le revenu ?',
    subtitle: 'Part des foyers fiscaux imposés',
    unit: '%',
    cuts: [30, 37, 44, 51, 58],
    measure: (r) => (100 * r.taxed) / r.homes,
    label: 'la part des foyers imposés est la',
    note: 'Nombre de foyers fiscaux imposés rapporté au nombre de foyers fiscaux du département.',
  },
  niveau: {
    title: 'Quel niveau de vie médian ?',
    subtitle: 'Revenu disponible annuel par unité de consommation',
    unit: 'k€',
    cuts: [21, 23, 25, 27, 29],
    measure: (r) => r.MED_SL / 1000,
    label: 'le niveau de vie médian est le',
    note: 'La moitié des personnes vit sous ce niveau de vie annuel. Il tient compte de la composition du ménage.',
  },
  pauvrete: {
    title: 'Quel taux de pauvreté ?',
    subtitle: 'Part sous 60 % du niveau de vie médian national',
    unit: '%',
    cuts: [10, 13, 16, 19, 22],
    measure: (r) => r.PR_MD60,
    label: 'le taux de pauvreté est le',
    note: 'Le seuil correspond à 60 % du niveau de vie médian national.',
  },
  communes: {
    title: 'Qui vit dans une petite commune ?',
    subtitle: 'Part des habitants en commune de moins de 2 000 habitants',
    unit: '%',
    cuts: [5, 15, 25, 35, 45],
    measure: (r) => (100 * r.small) / r.total,
    label: 'la part des habitants en petite commune est la',
    note: 'Population municipale des communes de moins de 2 000 habitants rapportée à celle du département.',
  },
}
const family = (id) =>
  themes[id]?.tax
    ? 'fiscalité'
    : id === 'communes'
      ? 'population'
      : themes[id]
        ? 'revenus'
        : 'immobilier'
export function generate(id, budget, now = Date.now()) {
  const theme = themes[id],
    social = family(id) === 'revenus',
    price = id === 'prix',
    area = !theme && !price,
    house = id === 'maison'
  const kind = house ? 'Maison' : 'Appartement',
    source = theme?.tax ? ircom : social ? filo : theme ? insee : dvf
  const { year, fetched } = source
  const expires = Math.min(
    Date.parse(fetched) + rules.checkDays * 86400000,
    Date.UTC(
      year + (theme?.tax ? 3 : theme ? 4 : 2),
      (theme ? rules.populationExpiryMonth : rules.dvfExpiryMonth) - 1,
    ),
  )
  const unit = theme?.unit ?? (price ? 'k€' : 'm²')
  const amount = fmt(budget) + ' €'
  const title =
    theme?.title ??
    (price ? 'Combien coûtent 60 m² ?' : `Combien de m² pour ${amount} ?`)
  const subtitle =
    (theme?.subtitle ?? kind + 's • prix médian au m²') + ' • ' + year
  const rows = Object.entries(geo)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, g]) => {
      const info = theme ? source.data[code] : source.data[code]?.[kind]
      const raw = !info
        ? null
        : theme
          ? theme.measure(info)
          : price
            ? info.median && (info.median * 60) / 1000
            : surface(budget, info.median)
      return {
        code,
        ...g,
        info,
        raw,
        value: raw == null ? 'ND' : Math.round(raw),
      }
    })
  const high = rank(rows, -1),
    low = rank(rows, 1)
  const count = high.length
  const error =
    area && (!Number.isInteger(budget) || budget < 10000 || budget > 800000)
      ? 'Saisissez un budget entier entre 10 000 et 800 000 €.'
      : now >= expires
        ? 'Données à actualiser. Export suspendu.'
        : count < rules.minimumDepartments
          ? 'Couverture insuffisante pour un classement national.'
          : ''
  const producer = theme?.tax
    ? 'DGFiP, IRCOM'
    : social
      ? 'Insee, Filosofi'
      : theme
        ? 'Insee, recensement'
        : 'DGFiP, DVF via data.gouv.fr'
  const short = rows.filter((r) => r.info && r.raw === null).map((r) => r.code)
  const coverage = theme?.tax
    ? '101 départements sur 101.'
    : `${count} départements sur 101. ` +
      (social
        ? 'Guadeloupe, Martinique, Guyane et Mayotte non couvertes.'
        : theme
          ? 'Mayotte hors champ.'
          : 'Bas-Rhin, Haut-Rhin, Moselle et Mayotte hors DVF.' +
            (short.length
              ? ' Moins de 50 ventes retenues dans les départements ' +
                short.join(', ') +
                '.'
              : ''))
  const description =
    title +
    ' ' +
    subtitle +
    '. Par code départemental en ' +
    unit +
    ' (ND = indisponible). ' +
    rows.map((r) => r.code + ' ' + r.value).join(', ')
  const cuts =
    theme?.cuts ??
    (price
      ? [90, 120, 150, 180, 240]
      : [40, 60, 80, 100, 120].map((x) => Math.round((x * budget) / 200000)))
  const base = {
    rows,
    count,
    expires,
    error,
    title,
    subtitle,
    producer,
    coverage,
    description,
    unit,
    cuts,
    year,
    fetched,
    area,
    tax: theme?.tax,
    method: theme?.note,
    url:
      source.url ??
      'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees',
  }
  if (error) return { ...base, tweet: '' }
  const list = (arr) =>
    arr
      .filter((r) => r.place <= 5)
      .map(
        (r) =>
          r.place +
          '. ' +
          r.name +
          ' — ' +
          r.value +
          ' ' +
          unit +
          (r.tie ? ' (ex æquo)' : ''),
      )
      .join('\n')
  const heading = area
    ? `Avec ${amount}, quelle surface ${house ? 'de maison' : 'd’appartement'} pouvez-vous acheter dans votre département ?`
    : (theme?.title ??
      'Quel budget prévoir pour un appartement de 60 m² dans votre département ?')
  const diff = high[0].value - low[0].value
  const gap =
    `Entre ${article(high[0])} et ${article(low[0])}, ` +
    (area ? 'le même budget représente ' : 'l’écart représente ') +
    diff +
    ' ' +
    (unit === '%' ? 'points' : unit) +
    (area ? ' de différence' : '') +
    '.'
  const label = (word) =>
    area
      ? 'où vous pouvez acheter le ' + word + ' grand'
      : theme
        ? 'où ' +
          theme.label +
          ' ' +
          word +
          (['communes', 'impot'].includes(id) ? ' élevée' : ' élevé')
        : 'où ces 60 m² coûtent le ' + word + ' cher'
  const note = theme
    ? theme.note + ' Données de ' + year + '.'
    : `Estimation hors frais et travaux, d’après les prix médians au m² de ${year}. Ventes simples uniquement, sans garantie d’offre disponible.`
  const inverse = price || id === 'pauvrete'
  return {
    ...base,
    tweet: `🇫🇷 ${heading}

${gap}

${inverse ? '🔴' : '🟢'} Les 5 départements ${label('plus')}

${list(high)}

${inverse ? '🟢' : '🔴'} Les 5 départements ${label('moins')}

${list(low)}

${note} Source ${producer}. ${coverage}

${area ? 'Et chez vous, combien de mètres carrés pouvez-vous acheter avec ce budget ?' : 'Et chez vous, quel chiffre vous surprend le plus ?'} 👇`,
  }
}
function article({ name, code }) {
  if (['75', '976'].includes(code)) return name
  if (/^(La |Le |Les )/.test(name)) return name[0].toLowerCase() + name.slice(1)
  if (
    [
      '04',
      '05',
      '06',
      '08',
      '13',
      '22',
      '40',
      '64',
      '65',
      '66',
      '78',
      '88',
      '92',
    ].includes(code)
  )
    return 'les ' + name
  if (/^[AEIOUYÉ]/.test(name)) return 'l’' + name
  return (
    ([
      '14',
      '15',
      '18',
      '25',
      '29',
      '30',
      '32',
      '39',
      '41',
      '45',
      '46',
      '47',
      '49',
      '56',
      '59',
      '62',
      '63',
      '67',
      '68',
      '69',
      '81',
      '82',
      '83',
      '84',
      '90',
      '94',
      '95',
    ].includes(code)
      ? 'le '
      : 'la ') + name
  )
}
export function suggestions(history, now) {
  const monday = new Date(now)
  monday.setUTCHours(0, 0, 0, 0)
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  const week = +monday
  const used = Object.keys(topics).filter((id) => history[id] >= week)
  const pool = Object.keys(topics).filter(
    (id) => !history[id] && !generate(id, 200000, now).error,
  )
  const result = []
  for (const group of ['immobilier', 'fiscalité', 'revenus', 'population']) {
    const choices = pool.filter((id) => family(id) === group)
    if (choices.length && !used.some((id) => family(id) === group))
      result.push(choices[Math.floor(week / 604800000) % choices.length])
  }
  const last = (id) =>
    Math.max(
      0,
      ...Object.keys(history)
        .filter((item) => family(item) === family(id))
        .map((item) => history[item]),
    )
  return result
    .sort(
      (a, b) =>
        last(a) - last(b) ||
        generate(b, 200000, now).year - generate(a, 200000, now).year,
    )
    .slice(0, Math.max(0, 2 - used.length))
}

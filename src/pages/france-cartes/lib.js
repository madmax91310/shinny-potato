import { indicator, newTopics, snapshots } from './indicateurs.js'
import chomage from './chomage.json' with { type: 'json' }
import owners from './owners.json' with { type: 'json' }
import decile from './decile.json' with { type: 'json' }
import loyer from './loyer.json' with { type: 'json' }
import evolution from './evolution.json' with { type: 'json' }
import { extraTheme, extraTopics, keys, defaults } from './extra.js'
import { producers, attribution, composeTweet } from './credits.js'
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
  ...extraTopics,
  ...newTopics,
}
// Agrégat publié par l’Insee, jamais calculé sur les médianes départementales.
const national = {
  2023: {
    annual: 25840,
    published: '2026-05-05',
    url: 'https://www.insee.fr/fr/statistiques/8984748',
  },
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
    return {
      ...r,
      place,
      tie: sorted[i + 1]?.raw === r.raw || place !== i + 1,
    }
  })
}
const themes = {
  salaires: {
    tax: true,
    title: 'Traitements et salaires déclarés',
    subtitle: 'Moyenne annuelle par foyer fiscal concerné',
    unit: 'k€',
    cuts: [28, 31, 34, 37, 40],
    measure: (r) => r.pay / r.employees,
    note: 'Rubrique fiscale « Traitements et salaires » avant déduction forfaitaire, par foyer déclarant ces revenus. Cette moyenne diffère du salaire net individuel.',
  },
  pensions: {
    tax: true,
    title: 'Pensions déclarées',
    subtitle: 'Retraites et pensions • moyenne annuelle par foyer concerné',
    unit: 'k€',
    cuts: [21, 23, 25, 27, 29],
    measure: (r) => r.pensions / r.retired,
    note: 'Retraites, pensions et rentes de la rubrique fiscale avant déduction forfaitaire, par foyer fiscal concerné. Un foyer peut réunir plusieurs bénéficiaires.',
  },
  impot: {
    tax: true,
    title: 'Impôt sur le revenu',
    subtitle: 'Part des foyers fiscaux imposés',
    unit: '%',
    cuts: [30, 37, 44, 51, 58],
    measure: (r) => (100 * r.taxed) / r.homes,
    note: 'Nombre de foyers fiscaux imposés rapporté au nombre de foyers fiscaux du département.',
  },
  niveau: {
    title: 'Quel niveau de vie médian ?',
    subtitle: 'Revenu disponible annuel par unité de consommation',
    unit: 'k€',
    cuts: [21, 23, 25, 27, 29],
    measure: (r) => r.MED_SL / 1000,
    note: 'Revenu disponible annuel du ménage par unité de consommation. La moitié des personnes se situe sous la médiane.',
  },
  pauvrete: {
    title: 'Quel taux de pauvreté ?',
    subtitle: 'Part sous 60 % du niveau de vie médian national',
    unit: '%',
    cuts: [10, 13, 16, 19, 22],
    measure: (r) => r.PR_MD60,
    note: 'Part des personnes sous 60 % du niveau de vie médian national.',
  },
  communes: {
    title: 'Vivre dans une petite commune',
    subtitle: 'Part des habitants en commune de moins de 2 000 habitants',
    unit: '%',
    cuts: [5, 15, 25, 35, 45],
    measure: (r) => (100 * r.small) / r.total,
    note: 'Population municipale des communes de moins de 2 000 habitants rapportée à celle du département. Une part arrondie à 0 % peut être positive.',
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
export const sources = {
  dvf,
  ircom,
  filosofi: filo,
  insee,
  decile,
  loyer,
  evolution,
  owners,
  chomage,
}
export function generate(
  id,
  budget,
  now = Date.now(),
  angle = 'classement',
  department = '75',
  datasets = sources,
  params = defaults,
) {
  const metric = indicator(id, snapshots[id] ?? datasets.chomage ?? {})
  const extra = metric ?? extraTheme(id, datasets[keys[id]] ?? {}, now, params)
  const theme = extra ?? themes[id],
    social = family(id) === 'revenus',
    price = id === 'prix',
    area = !theme && !price,
    house = id === 'maison'
  const kind = house ? 'Maison' : 'Appartement',
    sourceKey =
      (metric ? id : keys[id]) ??
      (theme?.tax ? 'ircom' : social ? 'filosofi' : theme ? 'insee' : 'dvf'),
    source = snapshots[id] ?? datasets[sourceKey] ?? { data: {} }
  const apartment = id === 'appartement' || price
  const { year, fetched } = source
  const period = metric?.period ?? year
  const expires = snapshots[id] ? Date.parse(source.reviewBy) : Math.min(
    id === 'chomage' ? Date.UTC(year, source.quarter * 3, 1 + 190) : Infinity,
    Date.parse(source.checked ?? fetched) + rules.checkDays * 86400000,
    Date.UTC(
      year +
        (['loyer', 'evolution', 'credit'].includes(id)
          ? 2
          : theme?.tax
            ? 3
            : theme
              ? 4
              : 2),
      (theme ? rules.populationExpiryMonth : rules.dvfExpiryMonth) - 1,
    ),
  )
  const unit = theme?.unit ?? (price ? 'k€' : 'm²')
  const amount = fmt(budget) + ' €'
  const title =
    theme?.title ??
    (price ? 'Combien coûtent 60 m² ?' : `Combien de m² pour ${amount} ?`)
  const subtitle =
    (theme?.subtitle ??
      kind +
        (apartment
          ? 's • annexes éventuelles incluses • prix médian au m²'
          : 's • ventes simples • prix médian au m²')) +
    ' • ' +
    period
  const rows = Object.entries(geo)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, g]) => {
      const record = source.data[code]
      const info = theme
        ? record
        : apartment && record
          ? {
              n: record.n1,
              median: record.n1 >= 50 && record.after > 0 ? record.after : null,
            }
          : record?.[kind]
      const raw = info == null
        ? null
        : theme
          ? id === 'niveau' &&
            !(Number.isFinite(info.MED_SL) && info.MED_SL > 0)
            ? null
            : theme.measure(info)
          : price
            ? info.median && (info.median * 60) / 1000
            : surface(budget, info.median)
      return {
        code,
        ...g,
        info,
        reason: info == null
          ? Object.hasOwn((sources[sourceKey] ?? source).data, code)
            ? 'Données absentes'
            : 'Hors source'
          : raw === null
            ? info.n < 50
              ? 'Échantillon insuffisant'
              : 'Données absentes'
            : '',
        raw,
        value: raw == null ? 'ND' : metric && unit === '%' ? raw : Math.round(raw) + 0, // Normaliser −0 après arrondi.
      }
    })
  const high = rank(rows, -1),
    low = rank(rows, 1)
  const count = high.length
  const error = extra?.invalid
    ? 'Vérifiez les hypothèses du crédit et la mensualité disponible.'
    : area && (!Number.isInteger(budget) || budget < 10000 || budget > 800000)
      ? 'Saisissez un budget entier entre 10 000 et 800 000 €.'
      : now >= expires
        ? 'Données à actualiser. Export suspendu.'
        : count < rules.minimumDepartments
          ? 'Couverture insuffisante pour un classement national.'
          : ''
  const producer = producers[sourceKey]
  const short = rows.filter((r) => r.info && r.raw === null).map((r) => r.code)
  const coverage = extra
    ? count +
      ' départements sur 101' + (count === 101 ? '.' : '. Hors classement (ND) • ' +
      rows
        .filter((r) => r.raw == null)
        .map((r) => r.code)
        .join(', ') +
      '.')
    : theme?.tax
      ? count + ' départements sur 101.'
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
    (metric ? '. Codes en ' : '. Par code départemental en ') +
    unit +
    ' (ND = indisponible). ' +
    rows.map((r) => r.code + ' ' + String(r.value).replace('.', ',')).join(extra ? ',' : ', ')
  const cuts =
    theme?.cuts ??
    (price
      ? [90, 120, 150, 180, 240]
      : [40, 60, 80, 100, 120].map((x) => Math.round((x * budget) / 200000)))
  const reference =
    id === 'niveau' &&
    count === 97 &&
    high.every((r) => r.code.length === 2 || r.code === '974')
      ? national[year]
      : undefined
  const credits = attribution(sourceKey, source, reference, id)
  const base = {
    signed: id === 'evolution' || id === 'ecart',
    decimal: !!metric && unit === '%',
    caption: metric ? subtitle : '',
    snapshot: !!snapshots[id],
    period,
    reference,
    detail: apartment
      ? (r) =>
          fmt(r.n) +
          ' ventes' +
          (r.median
            ? ' • ' + fmt(r.median) + ' €/m²'
            : ' • Échantillon insuffisant')
      : extra?.detail,
    secondary:
      id === 'credit' || apartment
        ? undefined
        : (source.weight ?? source.series?.[year - 5]),
    credits,
    rows,
    sourceKey,
    checked: source.checked ?? fetched,
    warning: source.warning,
    revision: source.sha256,
    published: source.published,
    count,
    expires,
    error: credits
      ? error
      : 'Attribution incomplète pour ' +
        topics[id] +
        '. Vérifiez la source et sa date de mise à jour. Export suspendu.',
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
    method: extra
      ? theme.note +
        ' Le classement utilise les valeurs non arrondies. Deux chiffres identiques à l’affichage peuvent différer avant arrondi.'
      : apartment
        ? 'DVF • Un appartement avec ses dépendances éventuelles sur une parcelle et une disposition. Prix global compté une seule fois, divisé par la surface de l’appartement. Ventes mixtes et ambiguës exclues. Médiane dès 50 ventes.'
        : theme?.note,
    url:
      source.url ??
      'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees',
  }
  if (base.error) return { ...base, tweet: '' }
  // La carte conserve ses unités compactes. Le texte utilise les euros de Filosofi.
  const value = (r) => (id === 'niveau' ? r.info.MED_SL : id === 'fonciere' ? r.raw : r.value)
  const textUnit = id === 'niveau' ? '€' : unit
  const quantity = (r) =>
    (base.signed && value(r) > 0 ? '+' : '') +
    fmt(value(r)) +
    ' ' +
    textUnit
  const extremes = price ? [low, high] : [high, low]
  const [a, b] = extremes.map((side) => side[0])
  const selected = extremes[0].find((r) => r.code === department)
  if (angle === 'local' && !selected)
    return {
      ...base,
      error: 'Choisissez un département avec une valeur disponible.',
      tweet: '',
    }

  const gap = value(high[0]) - value(low[0])
  const gapLabel =
    fmt(Number(gap.toFixed(2))) +
    ' ' +
    (unit === '%' ? 'point' + (gap > 1 ? 's' : '') : textUnit) +
    ' de différence'
  const here = (r) => quantity(r) + ' ' + place(r)
  const [subject, question, upper, lower, note, ending] =
    extra?.words ??
    {
      niveau: [
        'Niveau de vie médian annuel',
        'Quel est le niveau de vie médian dans votre département ?',
        'où le niveau de vie médian est le plus élevé',
        'où il est le plus faible',
        'Ce montant tient compte des revenus du ménage, des prestations sociales, des impôts et de la composition du foyer.',
        'Et vous, le chiffre de votre département vous surprend-il ? 👇',
      ],
      appartement: [
        'Surface estimée d’un appartement pour ' + amount,
        'Quelle surface d’appartement peut-on envisager avec ' + amount + ' ?',
        'où la surface estimée est la plus grande',
        'où elle est la plus petite',
        'Le budget est divisé par le prix médian du m² des appartements.',
        'Et chez vous, quelle surface voyez-vous dans les annonces à ce prix ? 👇',
      ],
      maison: [
        'Surface estimée d’une maison pour ' + amount,
        'Quelle surface de maison peut-on envisager avec ' +
          amount +
          ' dans votre département ?',
        'où la surface estimée est la plus grande',
        'où elle est la plus petite',
        'La surface estimée correspond au budget divisé par le prix médian du m² des maisons.',
        'Quelle surface de maison trouve-t-on pour ce budget près de chez vous ? 👇',
      ],
      prix: [
        'Prix estimé d’un appartement de 60 m²',
        'Combien coûte un appartement de 60 m² dans votre département ?',
        'où le budget estimé est le plus bas',
        'où il est le plus élevé',
        'On multiplie le prix médian du m² des appartements par 60.',
        'Quel budget prévoiriez-vous pour un 60 m² près de chez vous ? 👇',
      ],
      salaires: [
        'Traitements et salaires déclarés par foyer',
        'Combien les foyers de votre département déclarent-ils en traitements et salaires sur un an ?',
        'où la moyenne est la plus élevée',
        'où elle est la plus faible',
        'La moyenne porte sur les foyers fiscaux qui déclarent ces revenus, avant déduction forfaitaire. Un même foyer peut déclarer plusieurs salaires.',
        'La moyenne de votre département correspond-elle à ce que vous imaginiez ? 👇',
      ],
      pensions: [
        'Pensions et retraites déclarées par foyer',
        'Quel montant de pensions et de retraites les foyers déclarent-ils chaque année ?',
        'où la moyenne est la plus élevée',
        'où elle est la plus faible',
        'La moyenne inclut les retraites, pensions et rentes avant déduction forfaitaire. Un foyer fiscal concerné peut réunir plusieurs bénéficiaires.',
        'Et chez vous, quel montant moyen lisez-vous sur la carte ? 👇',
      ],
      impot: [
        'Part des foyers fiscaux imposés',
        'Quelle part des foyers fiscaux est imposée sur le revenu dans votre département ?',
        'où cette part est la plus élevée',
        'où elle est la plus faible',
        'On rapporte le nombre de foyers imposés à l’ensemble des foyers fiscaux du département. Un foyer correspond à une déclaration.',
        'Chez vous, cette part dépasse-t-elle un foyer sur deux ? 👇',
      ],
      pauvrete: [
        'Taux de pauvreté',
        'Quelle part de la population vit sous le seuil de pauvreté dans votre département ?',
        'où le taux de pauvreté est le plus élevé',
        'où il est le plus faible',
        'Le seuil de pauvreté correspond à 60 % du niveau de vie médian national. On compte les personnes dont le niveau de vie est inférieur à ce seuil.',
        'Quel est le taux de pauvreté dans votre département ? 👇',
      ],
      communes: [
        'Part de la population vivant dans une commune de moins de 2 000 habitants',
        'Dans votre département, quelle part de la population vit dans une commune de moins de 2 000 habitants ?',
        'où cette part est la plus élevée',
        'où elle est la plus faible',
        'On compte les habitants de ces communes parmi tous ceux du département. Une part arrondie à 0 % peut être positive.',
        'Dans votre département, ces communes regroupent-elles la majorité des habitants ? 👇',
      ],
    }[id]
  const comparison =
    extra?.comparison ??
    (reference
      ? `À titre de comparaison, le niveau de vie médian en France métropolitaine et à La Réunion s'établit à ${fmt(reference.annual)} € par an, soit ${fmt(Math.round(reference.annual / 12))} € par mois.`
      : '')
  const rounded = Math.round(gap / 1000) * 1000
  const annualGap =
    rounded > gap && rounded - gap <= gap * 0.05
      ? 'Près de ' + fmt(rounded) + ' € de différence'
      : gapLabel
  const difference = id === 'niveau' ? annualGap + ' par an !' : gapLabel + ' !'
  const prefix =
    angle !== 'classement' || !theme || reference
      ? ''
      : theme.tax
        ? 'Revenus de ' + year + ' • '
        : 'En ' + year + ' • '
  const explanation = theme
    ? note
    : apartment
      ? `${note} Le prix comprend les dépendances éventuelles. Estimation sur les ventes de ${year}, hors frais et travaux, sans garantie d’offre.`
      : `${note} Estimation sur les ventes simples de ${year}, hors frais et travaux, sans garantie d’offre. Avec les dépendances, le classement peut changer.`
  const range =
    id === 'niveau'
      ? `De ${here(b)} à ${here(a)}${gap >= 10000 ? ', les écarts sont considérables.' : '.'}`
      : `${here(a)} contre ${here(b)}.`
  const sample = (r) =>
    `${r.name} — ${fmt(Math.round(r.info.median))} €/m² sur ${fmt(r.info.n)} ventes`
  const context = extra
    ? count + ' départements comparés sur 101.'
    : theme
      ? ''
      : [a, b].map(sample).join('\n')
  const paragraphs = []
  if (angle === 'local') {
    const near = extremes[0]
      .filter((r) => r.code !== department)
      .sort(
        (a, b) =>
          Math.abs(a.raw - selected.raw) - Math.abs(b.raw - selected.raw),
      )
      .slice(0, 2)
    const neighbors = near.map((r) => r.name + ' — ' + quantity(r)).join('\n')
    paragraphs.push(
      `📍 ${subject} ${place(selected)} en ${period} • ${quantity(selected)}`,
      `Rang ${selected.place}${selected.tie ? ' ex æquo' : ''} parmi les départements étudiés, ${price ? 'du moins cher au plus cher' : 'de la valeur la plus élevée à la plus faible'}.`,
      theme ? '' : sample(selected),
      'Les deux valeurs les plus proches\n\n' + neighbors,
      `Entre ${article(a)} et ${article(b)}, on observe ${gapLabel}.`,
    )
  } else if (angle === 'duel') {
    paragraphs.push(
      `${subject} en ${period} • ${gapLabel} entre ${article(a)} et ${article(b)}.`,
      range,
      context,
    )
  } else {
    if (extra) {
      const intro = metric ? `${id === "chomage" ? "Au" : "En"} ${period}, ${here(a)} contre ${here(b)}.` : {
        decile: `En ${year}, pour entrer dans les 10 % les plus aisés, une personne seule devait disposer de ${quantity(a)} par mois ${place(a)}. Le seuil était de ${quantity(b)} ${place(b)}.`,
        loyer: `Au 3ᵉ trimestre ${year}, le loyer mensuel estimé atteignait ${here(a)}, contre ${here(b)}. Charges comprises.`,
        credit: `À mensualité égale, vous pourriez acheter ${here(a)}, contre ${here(b)}, aux prix de ${year}.`,
        evolution: `De ${year - 5} à ${year}, le prix médian au m² a varié de ${here(a)}, contre ${here(b)}.`,
        owners: `En ${year}, les propriétaires représentaient ${quantity(a)} des ménages ${place(a)}, contre ${here(b)}.`,
      }[id]
      const double =
        id === 'decile' &&
        b.raw > 0 &&
        a.raw > 2 * b.raw &&
        a.value > 2 * b.value
      const delta =
        gap === 0
          ? a.raw === b.raw
            ? 'Tous les départements sont à égalité.'
            : 'Les valeurs sont identiques après arrondi.'
          : double
            ? 'C’est plus du double ! Soit ' + gapLabel + ' !'
            : difference
      paragraphs.push('🇫🇷 ' + question, intro, delta, context)
    } else
      paragraphs.push('🇫🇷 ' + question, prefix + range, difference, context)
    const numbers = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣']
    for (const [i, side] of extremes.entries()) {
      const first = side.filter((r) => r.place <= 5)
      const markers = i ? numbers : ['🥇', '🥈', '🥉', '4️⃣', '5️⃣']
      paragraphs.push(
        `${i ? '🔴' : '🟢'} Les ${first.length} départements ${i ? lower : upper}`,
        first
          .map(
            (r) =>
              `${markers[r.place - 1]} ${r.name} — ${quantity(r)}${r.tie ? ' (ex æquo)' : ''}`,
          )
          .join('\n'),
      )
    }
  }
  if (id === 'prive' || id === 'retraites') {
    const salary = id === 'prive'
    const above = high.filter(r => r.raw > (salary ? 3000 : 100 / 3))
    const statement = salary
      ? 'le salaire net mensuel moyen dépasse 3 000 € en équivalent temps plein'
      : 'les retraités représentent plus du tiers des personnes de 15 ans ou plus'
    paragraphs.push(above.length
      ? `Dans ${above.length} départements sur ${count}, ${statement}.` +
        (above.length <= 6 ? ' ' + above.map(r => r.name).join(', ') + '.' : '')
      : 'Aucun département étudié ne dépasse ce seuil.')
  }
  if (extra && angle === 'local') paragraphs.push(context)
  paragraphs.push(comparison, '💡 ' + explanation, ending)
  const body = paragraphs.filter(Boolean).join('\n\n')
  return { ...base, body, tweet: composeTweet(body, credits) }
}
function place(r) {
  if (['75', '976'].includes(r.code)) return 'à ' + r.name
  if (
    [
      '70',
      '971',
      '972',
      '973',
      '2A',
      '2B',
      '33',
      '24',
      '21',
      '85',
      '48',
      '23',
      '07',
    ].includes(r.code)
  )
    return 'en ' + r.name
  if (r.code === '974') return 'à La Réunion'
  return 'dans ' + article(r)
}
function article({ name, code }) {
  if (['75', '976'].includes(code)) return name
  if (code === '974') return name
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
export const angles = {
  classement: 'Classement',
  duel: 'Deux chiffres',
  local: 'Focus local',
}
export function weekOf(now) {
  const date = new Date(now)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return +date
}
const groups = [
  ['appartement', 'maison', 'prix', 'credit', 'evolution', 'loyer', 'secondaires', 'vacants'],
  ['salaires', 'pensions', 'niveau', 'decile', 'prive', 'ecart', 'patrimoine', 'livret'],
  ['impot', 'pauvrete', 'communes', 'owners', 'voitures', 'retraites', 'chomage', 'fonciere'],
]
export function suggestions(
  history,
  now,
  renewal = 0,
  datasets = sources,
  details = {},
) {
  const week = weekOf(now),
    n = Math.floor(week / 604800000),
    seed = n + renewal
  const used = Object.keys(topics).filter((id) => history[id] >= week)
  const result = []
  const seenAngles = new Set(used.map((id) => details[id]?.angle))
  const seenDepartments = new Set(
    Object.values(details).map((d) => d?.department),
  )
  for (let i = 0; i < groups.length && result.length + used.length < 2; i++) {
    const group = groups[(seed + i) % groups.length]
    if (group.some((id) => used.includes(id))) continue
    const rotate = (xs, k) =>
      xs.slice(k % xs.length).concat(xs.slice(0, k % xs.length))
    const candidates = rotate(group, Math.floor(n / 3) + renewal).sort(
      (a, b) => (history[a] || 0) - (history[b] || 0),
    )
    const valid = candidates
      .map((id) => ({
        id,
        m: generate(id, 200000, now, 'classement', '75', datasets),
      }))
      .filter(({ m }) => !m.error)
    if (!valid.length) continue
    const { id, m } = valid[renewal % valid.length]
    const order = rotate(Object.keys(angles), Math.floor(n / 2) + i + renewal)
    const recent = Object.keys(history).sort(
      (a, b) => history[b] - history[a],
    )[0]
    const lastAngle = details[id]?.previous?.choice?.angle
    if (lastAngle)
      order.sort((a, b) => Number(a === lastAngle) - Number(b === lastAngle))
    const angle =
      order.find(
        (a) =>
          !seenAngles.has(a) &&
          a !== details[id]?.angle &&
          (result.length > 0 || a !== details[recent]?.angle),
      ) ??
      order.find((a) => !seenAngles.has(a) && a !== details[id]?.angle) ??
      order.find((a) => !seenAngles.has(a))
    seenAngles.add(angle)
    const places = rotate(
      m.rows.filter((r) => r.raw !== null),
      seed * 7 + i * 19,
    )
    const department = (
      places.find((r) => !seenDepartments.has(r.code)) ?? places[0]
    ).code
    seenDepartments.add(department)
    result.push({ id, angle, department })
  }
  return result
}

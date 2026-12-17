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
export const sources = { dvf, ircom, filosofi: filo, insee }
export function generate(
  id,
  budget,
  now = Date.now(),
  angle = 'classement',
  department = '75',
  datasets = sources,
) {
  const theme = themes[id],
    social = family(id) === 'revenus',
    price = id === 'prix',
    area = !theme && !price,
    house = id === 'maison'
  const kind = house ? 'Maison' : 'Appartement',
    sourceKey = theme?.tax
      ? 'ircom'
      : social
        ? 'filosofi'
        : theme
          ? 'insee'
          : 'dvf',
    source = datasets[sourceKey]
  const { year, fetched } = source
  const expires = Math.min(
    Date.parse(source.checked ?? fetched) + rules.checkDays * 86400000,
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
    (theme?.subtitle ?? kind + 's • ventes simples • prix médian au m²') +
    ' • ' +
    year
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
        reason: !info
          ? Object.hasOwn(sources[sourceKey].data, code)
            ? 'Données absentes'
            : 'Hors source'
          : raw === null
            ? info.n < 50
              ? 'Échantillon insuffisant'
              : 'Données absentes'
            : '',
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
    sourceKey,
    checked: source.checked ?? fetched,
    warning: source.warning,
    revision: source.sha256,
    published: source.published,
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
          fmt(r.value) +
          ' ' +
          unit +
          (r.tie ? ' (ex æquo)' : ''),
      )
      .join('\n')
  const selected = rows.find((r) => r.code === department)
  const quantity = (r) => fmt(r.value) + ' ' + unit
  const pair = !price ? [high[0], low[0]] : [low[0], high[0]]
  const [a, b] = pair
  const local = angle === 'local'
  if (local && selected?.raw == null)
    return {
      ...base,
      error: 'Choisissez un département avec une valeur disponible.',
      tweet: '',
    }
  const diff = high[0].value - low[0].value
  const gap =
    fmt(diff) +
    ' ' +
    (unit === '%' ? 'point' + (diff > 1 ? 's' : '') : unit) +
    ' de différence'
  const note = theme
    ? theme.note
    : 'Estimation au prix médian du m², hors frais et travaux, sans garantie d’offre. Avec les dépendances, le classement peut changer.'
  const footer = `${theme ? '' : 'Ventes simples • '}${year} • ${producer} • ${count}/101 départements`
  const sides = labels[id] ?? [
    'Les plus grandes surfaces théoriques',
    'Les plus petites surfaces théoriques',
  ]
  const sections = price ? [low, high] : [high, low]
  const lists = sections.map((s, i) => sides[i] + '\n' + list(s)).join('\n\n')
  const geoValue = (r) => quantity(r) + ' ' + place(r)
  const x = geoValue(a),
    y = geoValue(b)
  const ratio = area ? fmt(Math.round((a.raw / b.raw) * 10) / 10) : null
  const sample = (r) =>
    `${r.name} • ${fmt(Math.round(r.info.median))} €/m² sur ${fmt(r.info.n)} ventes`
  const stories = {
    appartement: [
      `🇫🇷 ${y}, ${x}. Le budget est le même.`,
      `Avec ${amount}, la surface estimée d’un appartement est environ ${ratio} fois plus grande ${place(a)} ${/^[aeiou]/.test(place(b)) || place(b).startsWith('à') ? 'qu’' : 'que '}${place(b)}.`,
      `${gap} pour un appartement à ${amount}.`,
      'Et chez vous, quelle surface voyez-vous dans les annonces à ce prix ? 👇',
    ],
    maison: [
      `Pour une maison, ${amount} représentent environ ${x} contre ${y}.`,
      'Le calcul porte sur la surface bâtie de la maison.',
      `Maison • Entre ${article(a)} et ${article(b)}, ${gap} avec ${amount}.`,
      'Quelle surface de maison trouve-t-on pour ce budget près de chez vous ?',
    ],
    prix: [
      `Un appartement de 60 m² à ${x} ou à ${y} ?`,
      'La carte donne un ordre de grandeur pour la même surface dans chaque département couvert.',
      `${gap} pour 60 m² entre ces deux départements.`,
      'Quel budget faudrait-il pour un 60 m² chez vous ?',
    ],
    salaires: [
      `Traitements et salaires déclarés par foyer • ${x}, ${y}.`,
      'Deux salaires peuvent figurer sur une seule déclaration. Où se situe la moyenne de votre département ?',
      `Sur un an, ${gap} en moyenne par foyer pour les traitements et salaires.`,
      'Quelle moyenne annuelle voyez-vous chez vous ?',
    ],
    pensions: [
      `Les foyers déclarent en moyenne ${x} en pensions et retraites, contre ${y}.`,
      'Combien les foyers concernés déclarent-ils sur un an dans votre département ?',
      `Pensions et retraites • ${gap} par foyer sur une année.`,
      'Quel montant moyen lisez-vous sur la carte près de chez vous ?',
    ],
    impot: [
      `${x} contre ${y} • c’est la part des foyers fiscaux imposés.`,
      'Dans quels départements cette part dépasse-t-elle un foyer sur deux ?',
      `Impôt sur le revenu • ${gap} entre ${article(a)} et ${article(b)}.`,
      'Chez vous, plus ou moins de la moitié des foyers sont-ils imposés ?',
    ],
    niveau: [
      `Le niveau de vie médian annuel atteint ${x} et ${y}.`,
      'Pour comparer deux ménages, la carte tient compte du nombre de personnes et de leur âge.',
      `${gap} de niveau de vie médian annuel entre ces deux départements.`,
      'Quelle médiane annuelle lisez-vous dans votre département ?',
    ],
    pauvrete: [
      `${x}, ${y}. C’est la part de la population sous le seuil de pauvreté.`,
      'Dans quels départements cette part dépasse-t-elle une personne sur cinq ?',
      `Taux de pauvreté • ${gap} entre ${article(a)} et ${article(b)}.`,
      'Quelle part de la population vit sous ce seuil chez vous ?',
    ],
    communes: [
      `Les communes de moins de 2 000 habitants regroupent ${quantity(a)} de la population ${place(a)}, contre ${y}.`,
      'Dans quels départements ces communes regroupent-elles la majorité des habitants ?',
      `Petites communes • ${gap} entre ${article(a)} et ${article(b)}.`,
      'Chez vous, quelle part des habitants vit dans ces petites communes ?',
    ],
  }
  const [opening, lead, duel, ending] = stories[id]
  const evidence = theme ? '' : '\n\n' + pair.map(sample).join('\n')
  let body = `${opening}\n\n${lead}${area ? ' Soit ' + gap + '.' : ''}${evidence}\n\n${lists}`
  if (angle === 'duel') {
    const details = theme
      ? theme.subtitle +
        '\n' +
        pair.map((r) => r.name + ' — ' + quantity(r)).join('\n')
      : x + ' contre ' + y + '.' + evidence
    body = duel + '\n\n' + details
  }
  if (local) {
    const rankRow = sections[0].find((r) => r.code === department)
    const near = sections[0]
      .filter((r) => r.code !== department)
      .sort(
        (a, b) =>
          Math.abs(a.raw - selected.raw) - Math.abs(b.raw - selected.raw),
      )
      .slice(0, 2)
    const value = quantity(selected)
    const localLine = {
      appartement: `Avec ${amount}, on estime la surface d’un appartement à ${value}`,
      maison: `Avec ${amount}, la surface estimée d’une maison atteint ${value}`,
      prix: `Pour 60 m² en appartement, comptez environ ${value}`,
      salaires: `${value} de traitements et salaires par an en moyenne par foyer concerné`,
      pensions: `Pensions et retraites déclarées, ${value} par an en moyenne par foyer concerné`,
      impot: `${value} des foyers fiscaux sont imposés`,
      niveau: `La médiane annuelle du niveau de vie atteint ${value}`,
      pauvrete: `${value} des personnes vivent sous le seuil de pauvreté`,
      communes: `Part des habitants en commune de moins de 2 000 habitants • ${value}`,
    }
    const position = `Rang ${rankRow.place} sur ${count}${rankRow.tie ? ' (ex æquo)' : ''}, ${price ? 'du moins cher au plus cher' : 'de la valeur la plus élevée à la plus faible'}.`
    body =
      `📍 ${selected.name} • ${localLine[id]}.\n\n${theme ? '' : sample(selected) + '\n'}${position}\n\nLes deux valeurs les plus proches\n` +
      near.map((r) => r.name + ' — ' + quantity(r)).join('\n')
  }
  const rounding = angle === 'duel' ? '' : ' Classement avant arrondi.'
  return {
    ...base,
    tweet: `${body}\n\n${note}${rounding}\n${footer}\n\n${ending}`,
  }
}
const labels = {
  prix: ['Les budgets les plus bas', 'Les budgets les plus élevés'],
  niveau: ['Les médianes les plus élevées', 'Les médianes les plus basses'],
  ...Object.fromEntries(
    ['impot', 'pauvrete', 'communes'].map((k) => [
      k,
      ['Les parts les plus élevées', 'Les parts les plus faibles'],
    ]),
  ),
  ...Object.fromEntries(
    ['salaires', 'pensions'].map((k) => [
      k,
      ['Les moyennes les plus élevées', 'Les moyennes les plus basses'],
    ]),
  ),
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
  ['appartement', 'maison', 'prix'],
  ['salaires', 'pensions', 'niveau'],
  ['impot', 'pauvrete', 'communes'],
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

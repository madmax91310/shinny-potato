import snapshot from './snapshot.json' with { type: 'json' }
export const observations = Object.fromEntries(
  Object.entries(snapshot).flatMap(([table, source]) =>
    Object.entries(source.rows).map(([id, row]) => [id, { ...row, table, source }]),
  ),
)
export const labels = {
  bread: 'Baguette au kilo',
  smic: 'Smic horaire brut',
  ipc: 'IPC général',
  TOTAL: 'IPCH général',
  CP01: 'Alimentation et boissons sans alcool',
  CP041: 'Loyers effectifs',
  housing: 'Prix des logements',
  CP045: 'Électricité, gaz et combustibles',
  CP0722: 'Carburants et lubrifiants',
  CP0723: 'Entretien et réparation',
  CP073: 'Transport de passagers',
  CP03: 'Habillement et chaussures',
  CP11: 'Restaurants et hébergement',
  birth: 'Naissances vivantes',
  saving: 'Taux d’épargne brut',
  mir: 'Crédit immobilier en janvier',
  wage: 'Salaire minimum brut au 1ᵉʳ janvier',
}
export const groups = {
  clock: ['bread', 'smic'],
  auto: ['CP0723', 'CP0722', 'TOTAL'],
  basket: ['CP01', 'TOTAL'],
  summary: ['CP01', 'CP041', 'CP045', 'CP073'],
}
export const topics = {
  clock: 'Baguette et temps de travail',
  auto: 'Budget automobile',
  basket: 'Panier de courses',
  summary: 'Synthèse à la carte',
  ...labels,
}
export const selectable = Object.keys(labels).filter(
  (id) => id.startsWith('CP') || id === 'TOTAL' || id === 'housing',
)
export function idsFor(mode, selection = groups.summary) {
  return mode === 'summary' ? selection : (groups[mode] ?? [mode])
}
export function yearsFor(ids, data = observations) {
  if (!ids.length) return []
  return Object.keys(data[ids[0]]?.values ?? {})
    .map(Number)
    .filter((y) => y < new Date().getUTCFullYear() && ids.every((id) => Number.isFinite(data[id]?.values[y])))
}
export const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format
export const euro = (n) => number(n) + ' €'
const signed = (n) => (n >= 0.005 ? '+' : '') + number(Math.abs(n) < 0.005 ? 0 : n).replace('-', '−')
export const percent = (n) => signed(n) + ' %'
export function readings(x, y, i, j) {
  if (![x, y].every(Number.isFinite)) throw Error('Valeur absente')
  const nominal = x === 0 ? null : 100 * (y / x - 1)
  if (![i, j].every((v) => Number.isFinite(v) && v > 0)) return { nominal }
  const equivalent = (x * j) / i
  return { nominal, equivalent, real: equivalent === 0 ? null : 100 * (y / equivalent - 1) }
}
const indexExamples = {
  ipc: ['🛒', 'de dépenses', 'L’IPC suit les prix payés par les ménages en France.', 'basket'],
  TOTAL: ['🧾', 'de dépenses', 'L’IPCH sert à comparer l’inflation entre pays européens.', 'basket'],
  CP01: ['🍎', 'de courses', 'Le panier comprend les aliments et les boissons sans alcool.', 'basket'],
  CP041: ['🏠', 'de loyer', 'Ce sont les loyers effectivement payés par les locataires.', 'house'],
  housing: ['🏡', 'dans l’immobilier', 'Achats des ménages dans le neuf et l’ancien.', 'house'],
  CP045: [
    '💡',
    'd’énergie à la maison',
    'Électricité, gaz et autres combustibles du logement sont réunis ici.',
    'bulb',
  ],
  CP0722: ['⛽', 'à la pompe', 'Cet indice inclut aussi les lubrifiants des véhicules personnels.', 'car'],
  CP0723: [
    '🔧',
    'chez le garagiste',
    'L’indice couvre l’entretien et les réparations des véhicules personnels.',
    'car',
  ],
  CP073: ['🚆', 'de transport', 'Cet indice porte sur les services de transport de passagers.', 'train'],
  CP03: ['👕', 'de vêtements et chaussures', 'Quel budget consacrez-vous à votre garde-robe ?', 'shirt'],
  CP11: ['🍽️', 'au restaurant et à l’hôtel', 'Cet indice regroupe la restauration et l’hébergement.', 'meal'],
}
const plural = (n) => (Math.abs(n) >= 2 ? 's' : '')
const points = (n) => number(Math.abs(n)) + ' point' + plural(n)
const minutesText = (n) => n + ' minute' + plural(n)
const french = (s) => s.replace(/(?<=\d) (?=€|%|ans?\b|minutes?\b|points?\b|kg\b)/gu, '\u00a0')
const kind = (n) => (Math.abs(n) < 0.005 ? 0 : Math.sign(n))
function difference(n, suffix, flat) {
  return kind(n) ? euro(Math.abs(n)) + ' de ' + (n > 0 ? 'plus' : 'moins') + suffix : flat
}
function priceHeading(rows, span) {
  const moves = rows.map((r) => kind(r.delta))
  const direction = moves.every((n) => n > 0) ? 'Hausse' : moves.every((n) => n < 0) ? 'Baisse' : 'Évolution'
  return direction + ' des prix en France sur ' + span
}

const sources = { ipc: 'Insee', smic: 'Insee et Dares', bread: 'Insee', mir: 'Banque de France via BCE' }
export function compare({ mode, a, b, selection = groups.summary }, data = observations) {
  const ids = idsFor(mode, selection)
  if (
    mode === 'summary' &&
    (ids.length < 3 ||
      ids.length > 5 ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !selectable.includes(id)))
  )
    throw Error('Choisissez de 3 à 5 indices distincts.')
  const years = yearsFor(ids, data)
  if (a >= b) throw Error('Le départ doit précéder l’arrivée.')
  if (ids.includes('bread') && [a, b].includes(2020))
    throw Error('Prix du pain indisponible en 2020 • cinq mois manquent.')
  if (![a, b].every((y) => years.includes(y)))
    throw Error('Année indisponible ou incomplète pour cette sélection.')
  if (ids.some((id) => data[id].source.warning))
    throw Error('Source à vérifier. Export suspendu pour cette sélection.')
  const rows = ids.map((id) => {
    const { values } = data[id],
      x = values[a],
      y = values[b]
    const rate = ['mir', 'saving'].includes(id)
    if (!rate && (id === 'birth' ? x < 0 || y < 0 : x <= 0 || y <= 0)) throw Error('Niveau incompatible')
    const delta = rate ? y - x : readings(x, y).nominal
    return {
      id,
      label: labels[id],
      x,
      y,
      delta,
      change: rate
        ? signed(delta) + ' point' + plural(delta)
        : delta === null
          ? 'non calculable'
          : percent(delta),
    }
  })
  const [first, second] = rows
  const period = a + ' → ' + b
  const span = b - a + ' an' + plural(b - a)
  const evidence = [...ids]
  let source = sources[mode] ?? 'Eurostat'
  const title = topics[mode]
  let body,
    description,
    minutes,
    details = '',
    values,
    scope
  const card = {
    icon: 'coins',
    heading: [title, period],
    question: 'Quelle évolution en ' + span + ' ?',
    answer: first.change,
    credit: source,
  }
  const { x, y, change, delta } = first
  const bars = (names) => rows.map((r, i) => ({ ...r, label: names?.[i] ?? r.label }))
  if (mode === 'auto' || mode === 'basket') {
    const auto = mode === 'auto'
    const amount = (100 * y) / x
    const gap = 100 * (y / x - second.y / second.x)
    const annual = Math.sign(amount - 100) * Math.round(52 * Math.abs(amount - 100))
    const double = delta >= 90 && delta < 100 && kind(100 - delta) > 0
    const names = auto
      ? ['Entretien et réparations', 'Carburants et lubrifiants', 'Inflation générale']
      : ['Alimentation et boissons sans alcool', 'Inflation générale']
    const lines = bars(names)
    const emojis = auto ? ['🔧', '⛽', '🛒'] : ['🍎', '📈']
    const list = lines.map((r, i) => emojis[i] + ' ' + r.label + ' ' + r.change).join('\n')
    scope = 'France • IPCH annuels'
    values = [euro(amount), euro((100 * second.y) / second.x)]
    Object.assign(card, {
      icon: auto ? 'car' : 'basket',
      heading: [auto ? '100 € chez le garagiste' : '100 € de courses', 'en ' + a + ','],
      question: 'ça fait combien en ' + b + ' ?',
      answer: values[0],
      section: priceHeading(rows, span),
      bars: lines,
      credit: 'Simulation · Eurostat (IPCH)',
    })
    if (auto) {
      const estimate = (500 * y) / x
      const opening =
        double && delta > second.delta
          ? `En ${span}, le prix de l’entretien de votre voiture a quasiment doublé.\n\nEt dire qu’on se plaint surtout du prix à la pompe… 😅`
          : `En ${span}, ${change} pour l’entretien et les réparations de votre voiture. Et à la pompe ?`
      const rounded = Math.round(estimate)
      const bill = Math.abs(estimate - rounded) < 0.005 ? euro(rounded) : 'près de ' + euro(rounded)
      const ending =
        delta >= 50
          ? 'Ça commence à faire cher le petit bruit suspect quand on démarre la voiture…'
          : 'Quel poste pèse le plus dans votre budget auto ?'
      body = `🚗 ${opening}\n\n🇫🇷 Entre ${a} et ${b}, en France\n\n${list}\n\nAutrement dit, une facture de 500 € chez le garagiste en ${a} représenterait ${bill} en ${b}.\n\n${ending}`
      card.conclusion = double
        ? 'Au garage, la facture a presque doublé.'
        : difference(amount - 100, ' au garage.', 'Même montant au garage.')
    } else {
      const extra = annual
        ? `💸 ${euro(Math.abs(annual))} de dépenses ${annual > 0 ? 'supplémentaires' : 'en moins'} par an.`
        : 'le même budget annuel à un euro près.'
      const punch =
        delta >= 30
          ? '\n\nJe comprends mieux pourquoi je regarde le montant affiché à la caisse en me demandant ce que j’ai bien pu acheter. 😅'
          : ''
      body = `🛒 En ${a}, vous remplissiez votre caddie pour 100 €.\n\nEn ${b}, il vous aurait fallu ${values[0]} pour acheter l’équivalent.\n\nEt si vous faisiez ces courses chaque semaine, ça représenterait…\n\n${extra}\n\n🇫🇷 En ${span}, en France\n\n${list}${punch}\n\nEt vous, vous dépensez combien par mois en courses, pour combien de personnes ?`
      card.conclusion = difference(
        gap,
        ' qu’avec l’inflation générale.',
        'Même évolution que l’inflation générale.',
      )
    }
    description = `${scope}, de ${a} à ${b}. Simulation pour ${auto ? 'l’entretien et les réparations des véhicules personnels' : 'les courses'} : 100 € deviennent ${values[0]}. ${lines.map((r) => r.label + ' ' + r.change).join('. ')}. ${card.conclusion}`
    if (!auto) description += ` Sur 52 paniers par an, écart avec ${a} : ${signed(annual)} €.`
  } else if (mode === 'summary') {
    const high = Math.max(...rows.map((r) => r.delta)),
      low = Math.min(...rows.map((r) => r.delta))
    const rising = rows.filter((r) => kind(r.delta) > 0).length
    const contrast = kind(high - low) ? 'Écart maximal de ' + points(high - low) + '.' : 'Même évolution.'
    scope = 'France • indices annuels'
    const list = rows.map((r) => r.label + ' ' + r.change).join('\n')
    body = `🇫🇷 France • ${period}\n${contrast}\n\n${list}`
    Object.assign(card, {
      heading: ['Les prix en France', period],
      icon: 'chart',
      question: 'Combien d’indices en hausse ?',
      answer: rising + ' sur ' + rows.length,
      section: 'Évolution sur ' + span,
      bars: bars(),
      conclusion: contrast,
      credit: 'Indices · Eurostat',
    })
    description = `${scope} de ${a} à ${b}. ${card.answer} en hausse. ${list}. ${contrast}`
  } else if (indexExamples[mode]) {
    const [emoji, purchase, angle, icon] = indexExamples[mode]
    const series = mode === 'housing' ? 'Indice des prix des logements' : mode === 'ipc' ? 'IPC' : 'IPCH'
    const amount = (100 * y) / x
    scope =
      'France • ' +
      (mode === 'housing' ? 'Indice annuel des prix des logements' : series + ' annuel') +
      ', base 100 en 2025'
    values = [number(x), number(y)]
    Object.assign(card, {
      icon,
      heading: ['100 € ' + purchase, 'en ' + a + ','],
      question: 'Quel équivalent en ' + b + ' ?',
      answer: euro(amount),
      section: title,
      caption:
        'France · ' + (mode === 'housing' ? 'Indice annuel' : series + ' annuel') + ' · base 100 en 2025',
      conclusion: 'Évolution sur ' + span + ' • ' + change,
      credit: 'Simulation · ' + source,
    })
    const hook = {
      ipc: `Quel budget en ${b} pour garder le pouvoir d’achat de 100 € de ${a} ?`,
      TOTAL: `En France, l’IPCH affiche ${change} sur ${span}.`,
      CP01: `Vous aviez 100 € pour les courses en ${a}. Et en ${b} ?`,
      CP041: `Les loyers en France sur ${span} • ${change}.`,
      housing: `Prix des logements en France • ${change} en ${span}.`,
      CP045: `Chauffage, éclairage… que valent 100 € d’énergie de ${a} en ${b} ?`,
      CP0722: `Un budget de 100 € à la pompe en ${a}, ça donne quoi en ${b} ?`,
      CP0723: `Entretien des véhicules personnels en France • ${change} en ${span}.`,
      CP073: `Train, bus, avion… ${change} en ${span} en France pour le transport de passagers.`,
      CP03: `100 € pour vous habiller en ${a}, et en ${b} ?`,
      CP11: `Repas au restaurant, nuits à l’hôtel… ${change} en ${span} en France.`,
    }[mode]
    const example = ['ipc', 'CP01', 'CP045', 'CP0722', 'CP03'].includes(mode)
      ? `${card.answer} en suivant l’indice en France (${change}).`
      : `100 € ${purchase} en ${a} correspondent à ${card.answer} en ${b}.`
    body = `${emoji} ${hook}\n\n${example}\n\n${angle}\n\nSimulation • ${series}`
    description = `${title}. ${scope}. ${a} : ${values[0]}. ${b} : ${values[1]}. Variation : ${change}. Simulation pour 100 € en ${a} : ${card.answer} en ${b}.`
  } else if (mode === 'clock') {
    scope = 'Prix moyen en métropole • Smic horaire brut moyen hors Mayotte'
    minutes = [x / second.x, y / second.y].map((h) => Math.round(h * 60))
    values = minutes.map((n) => n + ' min')

    Object.assign(card, {
      icon: 'clock',
      heading: ['1 kg de baguette', 'au Smic brut'],
      question: 'Combien de travail en ' + b + ' ?',
      answer: values[1],
      section: 'Temps de travail au Smic brut',
      caption: 'Prix métropolitain · Smic hors Mayotte',
      conclusion: 'Prix du kilo • ' + euro(x) + ' → ' + euro(y),
      credit: 'Insee et Dares',
    })
    source = card.credit
    body = `🥖 ${minutesText(minutes[0])} au Smic brut pour 1 kg de baguette en ${a}. Et en ${b} ?\n\n${minutesText(minutes[1])}, sur la base du prix moyen en métropole et du Smic horaire brut moyen hors Mayotte.\n\nLe kilo est passé de ${euro(x)} à ${euro(y)}.`
    description = `1 kg de baguette. ${scope}. De ${a} à ${b}, de ${euro(x)} à ${euro(y)} et de ${values[0]} à ${values[1]} de travail, à la minute près.`
  } else if (mode === 'birth') {
    scope = 'France • total annuel'
    values = [number(x), number(y)]
    const diff = y - x
    const count = number(Math.abs(diff)) + ' naissance' + plural(diff)
    Object.assign(card, {
      icon: 'baby',
      heading: ['Naissances vivantes', 'en France'],
      question: 'Combien en ' + b + ' ?',
      answer: values[1],
      section: 'Naissances par an',
      caption: scope,
      conclusion: diff
        ? count + ' de ' + (diff > 0 ? 'plus' : 'moins') + ' en ' + span + '.'
        : 'Même nombre de naissances.',
    })
    body = `🇫🇷 ${values[1]} naissances vivantes en France en ${b}.\n\nEn ${a}, on en comptait ${values[0]}.\n\n${card.conclusion} Évolution sur la période : ${change}.`
    description = `Naissances vivantes en France, totaux annuels. ${a} : ${values[0]}. ${b} : ${values[1]}. ${card.conclusion} Variation : ${change}.`
  } else if (mode === 'saving' || mode === 'mir') {
    const saving = mode === 'saving'
    scope = saving
      ? 'France • ménages et ISBLSM'
      : 'France • nouveaux prêts immobiliers aux ménages et ISBLSM'
    values = [x, y].map((n) => number(n) + ' %')
    Object.assign(card, {
      icon: saving ? 'coins' : 'house',
      heading: [saving ? 'Taux d’épargne brut' : 'Crédit immobilier', 'en France'],
      question: 'Quel taux en ' + (saving ? '' : 'janvier ') + b + ' ?',
      answer: values[1],
      section: saving ? 'Taux brut annuel' : 'Taux des nouveaux prêts en janvier',
      caption: 'Ménages et organismes sans but lucratif à leur service',
      conclusion: 'Écart sur ' + span + ' • ' + change,
    })
    body = saving
      ? `💰 ${values[1]} en ${b}, contre ${values[0]} en ${a}.\n\nC’est le taux d’épargne brut des ménages et des organismes sans but lucratif à leur service en France.\n\nÉcart sur ${span} : ${change}.`
      : `🏠 ${values[1]} en janvier ${b}, contre ${values[0]} en janvier ${a}.\n\nEn France, le taux des nouveaux crédits immobiliers des ménages et des ISBLSM affiche un écart de ${change}.`
    description = `${title}. ${scope}. ${a} : ${values[0]}. ${b} : ${values[1]}. Écart : ${change} de pourcentage.`
  } else {
    const wage = mode === 'wage',
      bread = mode === 'bread'
    values = [euro(x), euro(y)]
    scope = wage
      ? 'France • brut mensuel au 1ᵉʳ janvier'
      : bread
        ? 'Métropole • prix moyen du kilo'
        : 'France hors Mayotte • moyenne annuelle'
    Object.assign(card, {
      icon: bread ? 'bread' : 'coins',
      heading: [
        bread ? 'Un kilo de baguette' : wage ? 'Salaire minimum' : 'Smic horaire brut',
        bread ? 'en métropole' : wage ? 'mensuel brut' : 'hors Mayotte',
      ],
      question: wage ? 'Combien au 1ᵉʳ janvier ' + b + ' ?' : 'Quelle moyenne en ' + b + ' ?',
      answer: values[1],
      section: bread ? 'Prix moyen au kilo' : wage ? 'Au 1ᵉʳ janvier en France' : 'Montant moyen par heure',
      caption: 'Euros courants · ' + span,
      conclusion: 'Variation nominale • ' + change,
    })
    const [start, end] = values
    body = wage
      ? `💶 ${end} bruts par mois au 1ᵉʳ janvier ${b}.\n\nEn France, le salaire minimum mensuel brut était de ${start} au 1ᵉʳ janvier ${a}.\n\nVariation en euros courants : ${change}.`
      : bread
        ? `🥖 ${end} le kilo de baguette en ${b}, contre ${start} en ${a}.\n\nPrix moyen en métropole • ${change} en euros courants.`
        : `💶 Une heure au Smic en ${b} valait en moyenne ${end} bruts, contre ${start} en ${a}.\n\nFrance hors Mayotte • ${change} en euros courants.`
    if (!wage && !data.ipc.source.warning && [a, b].every((v) => yearsFor(['ipc'], data).includes(v))) {
      const { equivalent, real } = readings(x, y, data.ipc.values[a], data.ipc.values[b])
      details = `${start} de ${a} valent ${euro(equivalent)} en euros de ${b} (IPC France). Variation réelle : ${percent(real)}.`
      body += '\n\n' + details
      card.caption = 'Euros courants • ' + change
      card.conclusion = 'Après inflation (IPC France) • ' + percent(real)
      evidence.push('ipc')
    }
    description = `${title}. ${scope}. ${a} : ${start}. ${b} : ${end}. Variation nominale : ${change}. ${details}`
  }
  const text = french(body + '\n\n📊 Source ' + source)
  const alt = french(description.trim().replaceAll('\n', ' ') + ' Source : ' + source + '.')
  return {
    mode,
    a,
    b,
    period,
    title,
    scope,
    rows,
    source,
    values,
    minutes,
    text,
    details,
    evidence,
    alt,
    card,
    key: [mode, ...ids, a, b].join('/'),
  }
}

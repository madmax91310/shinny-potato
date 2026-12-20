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
export const number = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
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
const duration = (m) => Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'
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
    if (!rate && (x <= 0 || y <= 0)) throw Error('Niveau incompatible')
    const delta = rate ? y - x : readings(x, y).nominal
    return {
      id,
      label: labels[id],
      x,
      y,
      delta,
      change: rate ? signed(delta) + ' pt' + (Math.abs(delta) > 1 ? 's' : '') : percent(delta),
    }
  })
  const [first, second] = rows
  const period = a + ' → ' + b
  let title = topics[mode],
    scope = 'France • moyennes annuelles',
    source = sources[mode] ?? 'Eurostat',
    body,
    values,
    minutes,
    details = ''
  const evidence = [...ids]
  if (mode === 'clock') {
    title = '1 kg de baguette'
    scope = 'Métropole • Smic horaire brut'
    source = 'Insee et Dares'
    minutes = [first.x / second.x, first.y / second.y].map((h) => Math.round(h * 60))
    values = minutes.map(duration)
    body = `🥖 ${minutes[0]} minutes au Smic brut pour 1 kg de baguette en ${a}. Et en ${b} ?\n\n${minutes[1]} minutes, sur la base du prix moyen en métropole et du Smic horaire brut moyen de l’année.\n\nLe kilo est passé de ${euro(first.x)} à ${euro(first.y)}.`
  } else if (mode === 'basket') {
    title = '100 € de courses en ' + a
    scope = 'France • simulation en ' + b
    values = rows.map((r) => euro((100 * r.y) / r.x))
    body = `🛒 Un panier de 100 € en ${a}, combien en ${b} ?\n\n${values[0]} en suivant les prix des aliments et boissons sans alcool.\n${values[1]} avec l’inflation générale.\n\nSimulation selon les IPCH annuels français.`
  } else if (mode === 'auto' || mode === 'summary') {
    title = mode === 'auto' ? 'Rouler en France' : 'Les prix en France'
    scope = 'Indices annuels • base 100 en 2025'
    const lines = rows.map((r) => r.label + ' ' + r.change)
    body =
      mode === 'auto'
        ? `🚗 ${first.change} pour l’entretien et la réparation des véhicules personnels entre ${a} et ${b}.\n\nSur la même période en France\n${lines.slice(1).join('\n')}\n\nIndices harmonisés des prix (IPCH).`
        : `🇫🇷 ${lines[0]}\n\nLes prix en France de ${a} à ${b}\n${lines.slice(1).join('\n')}\n\nIndices annuels`
  } else {
    const monetary = ['smic', 'bread', 'wage'].includes(mode)
    const fmt = monetary
      ? euro
      : mode === 'birth'
        ? number
        : ['mir', 'saving'].includes(mode)
          ? (v) => number(v) + ' %'
          : number
    values = [fmt(first.x), fmt(first.y)]
    scope =
      {
        bread: 'Métropole • prix moyen de 1 kg',
        smic: 'France hors Mayotte • moyenne annuelle',
        wage: 'France • brut mensuel au 1ᵉʳ janvier',
        mir: 'France • nouveaux prêts aux ménages',
        birth: 'France • total annuel',
        saving: 'France • ménages et ISBLSM',
      }[mode] ?? 'France • indice annuel, base 100 en 2025'
    const lead = {
      birth: `${values[1]} naissances vivantes en France en ${b}, contre ${values[0]} en ${a}.`,
      smic: `En ${b}, le Smic horaire brut atteignait ${values[1]} en moyenne, contre ${values[0]} en ${a}.`,
      bread: `En ${b}, le kilo de baguette coûtait en moyenne ${values[1]} en métropole, contre ${values[0]} en ${a}.`,
      mir: `${values[1]} en janvier ${b}, contre ${values[0]} en janvier ${a} pour les nouveaux crédits immobiliers aux ménages en France.`,
    }[mode]
    body = lead
      ? `🇫🇷 ${lead}\n\nÉvolution ${first.change}${mode === 'smic' ? ' • France hors Mayotte' : ''}`
      : `🇫🇷 ${title} • ${first.change} de ${a} à ${b}\n\n${scope}\n${a} → ${values[0]}\n${b} → ${values[1]}`
    const ipc = data.ipc
    if (
      ['bread', 'smic'].includes(mode) &&
      !ipc.source.warning &&
      yearsFor(['ipc'], data).includes(a) &&
      yearsFor(['ipc'], data).includes(b)
    ) {
      const { equivalent, real } = readings(first.x, first.y, ipc.values[a], ipc.values[b])
      details = `${euro(equivalent)} de ${b} après inflation (IPC France). Variation réelle de ${percent(real)}.`
      body += `\n\nLes ${euro(first.x)} de ${a} valent ${euro(equivalent)} en euros de ${b} (IPC France). Variation réelle de ${percent(real)}.`
      evidence.push('ipc')
    }
  }
  const text = body + '\n\nSource' + (source.includes(' et ') ? 's' : '') + ' • ' + source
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
    alt: body.replaceAll('\n', ' '),
    key: [mode, ...ids, a, b].join('/'),
  }
}

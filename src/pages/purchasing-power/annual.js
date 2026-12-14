import snapshot from '../../data/annual-ipc.json' with { type: 'json' }

const general = '011814639',
  food = '011814669'
export const series = {
  [general]: 'Ensemble',
  [food]: 'Aliments et boissons non alcoolisées',
  '011814260': 'Énergie',
  '011815451': 'Habillement et chaussures',
  '011816725': 'Transport de passagers',
  '011817101': 'Loisirs, sport et culture',
  '011817717': 'Restaurants et cafés',
  '011817822': 'Assurances',
}
const salaries = [1500, 2000, 2500, 3000, 3500, 4000, 5000]
export const topics = {
  salaire: { title: 'Salaires et inflation', amounts: salaries, initial: 2000 },
  courses: { title: 'Budget alimentaire', amounts: [100, 200, 300, 400, 500, 600, 700, 800], initial: 400 },
  epargne: {
    title: 'Érosion de l’épargne',
    amounts: [1000, 5000, 10000, 20000, 50000],
    initial: 10000,
    free: true,
  },
  prix: { title: 'Hausses et baisses de prix', amounts: [] },
  passe: { title: 'Revenus dans le passé', amounts: salaries, initial: 3000, free: true },
}

export function validatedYears(data) {
  const years = Object.keys(data?.[general] ?? {}).map(Number)
  return years.every((y, i) => y === 2010 + i && y < new Date().getUTCFullYear()) &&
    Object.keys(series).every(
      (k) =>
        Object.keys(data?.[k] ?? {}).length === years.length &&
        years.every((y) => Number.isFinite(data[k][y]) && data[k][y] > 0),
    )
    ? years
    : []
}
export const years = validatedYears(snapshot)
const latest = years.at(-1)
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const signed = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
export const euro = (n) => number.format(n) + ' €'
const change = (n, unit) => signed.format(n).replace('-', '−') + ' ' + unit
export const pct = (n) => change(n, '%')
const sample = (rows, limit) =>
  rows.length <= limit
    ? rows
    : Array.from({ length: limit }, (_, i) => rows[Math.round((i * (rows.length - 1)) / (limit - 1))])

export function calculate({ mode, amount: m, startYear: a, endYear: b }, data = snapshot) {
  const index = data[general]
  const dates = Object.keys(index)
    .map(Number)
    .filter((y) => y >= a && y <= b)
  const inflation = 100 * (index[b] / index[a] - 1)
  const common = { mode, a, b, m, inflation }
  if (mode === 'prix') {
    const rows = Object.entries(series)
      .filter(([id]) => id !== general)
      .map(([id, label]) => ({ label, value: 100 * (data[id][b] / data[id][a] - 1) }))
      .sort((x, y) => y.value - x.value)
    return { ...common, rows }
  }
  if (mode === 'epargne') {
    const rows = dates.map((y) => ({ label: y, value: m * (index[a] / index[y]) }))
    return { ...common, rows, delta: rows.at(-1).value - m, real: 100 * (index[a] / index[b] - 1) }
  }
  if (mode === 'passe') {
    const past = dates.slice(0, -1)
    const milestones = past.filter((y) => y % 5 === 0)
    const selected =
      milestones.length >= 3
        ? sample([...new Set([...milestones, past.at(-1), past.at(-2)])].sort(), 7)
        : sample(past, 5)
    return { ...common, rows: selected.map((y) => ({ label: y, value: m * (index[y] / index[b]) })) }
  }
  const levels = mode === 'courses' ? data[food] : index
  const factor = levels[b] / levels[a]
  const rows = topics[mode].amounts.map((label) => ({ label, value: label * factor }))
  const monthly = m * factor - m
  return { ...common, rows, monthly, annual: 12 * monthly, prices: 100 * (factor - 1) }
}

function publication(d) {
  const { mode, a, b, m, rows } = d
  const period = `${a} – ${b}`
  let table = []
  let title, subtitle, note, intro, lines, closing, columns
  if (mode === 'salaire') {
    title = 'Salaires et inflation'
    subtitle = 'Prix à la consommation  ' + pct(d.prices)
    note = 'Équivalences théoriques en net par mois'
    intro = `${euro(m)} nets par mois en ${a}. Combien en ${b} à pouvoir d’achat égal ?`
    closing = `Prix en France ${pct(d.prices)}\nSalaires théoriques.`
  } else if (mode === 'courses') {
    title = 'Budget alimentaire'
    subtitle = 'Aliments et boissons non alcoolisées'
    note = `${change(d.monthly, '€')}/mois  ·  ${change(d.annual, '€')}/an`
    intro = `${euro(m)}/mois en ${a}. Le même panier en ${b} ?\nAliments et boissons sans alcool.`
    closing = `Écart ${note}`
  } else if (mode === 'epargne') {
    title = 'Pouvoir d’achat de l’épargne'
    subtitle = 'Solde fixe sans intérêts · ' + euro(m)
    note = change(d.delta, '€') + '  ·  ' + pct(d.real)
    intro = `${euro(m)} sans intérêts ni mouvements de ${a} à ${b}.\n\nPouvoir d’achat en euros de ${a}`
    lines = sample(rows, m > 50000 ? 3 : 5).map((r) => r.label + '   ' + euro(r.value))
    closing = 'Variation réelle  ' + note
  } else if (mode === 'prix') {
    title = 'Sept postes de dépenses'
    subtitle = 'Variation cumulée des prix en France'
    note = 'Inflation générale   ' + pct(d.inflation)
    intro = `Prix en France · ${a}–${b}`
    lines = rows.map(
      (r) =>
        r.label.replace('Aliments et boissons non alcoolisées', 'Aliments et boissons sans alcool') +
        ' ' +
        pct(r.value),
    )
    closing = 'IPC global ' + pct(d.inflation)
  } else {
    title = 'Un salaire dans le passé'
    subtitle = `${euro(m)} nets par mois en ${b}`
    note = 'À pouvoir d’achat constant'
    intro = `Pour ${euro(m)} nets par mois en ${b}, quel équivalent à pouvoir d’achat égal ?`
    columns = ['Année', 'Net mensuel']
    table = [...rows.map((r) => [String(r.label), euro(r.value), false]), [String(b), euro(m), true]]
    lines = table.slice(0, -1).map(([l, r]) => l + '   ' + r)
  }
  if (!lines) {
    table = rows.map((r) => [euro(r.label), euro(r.value), r.label === m])
    lines = rows.map((r) => number.format(r.label) + ' → ' + euro(r.value))
  }
  columns ??= [a + ' · par mois', b + ' · par mois']
  const text = [intro, lines.join('\n'), closing, 'INSEE · IPC']
    .filter(Boolean)
    .join('\n\n')
    .replaceAll('\u202f', '\u00a0')
  return { ...d, title, subtitle, note, table, columns, text, period }
}

export function annualItem(options = {}, data = snapshot) {
  const available = data === snapshot ? years : validatedYears(data)
  const { mode = 'salaire', endYear = available.at(-1), amount = topics[mode]?.initial } = options
  const startYear = mode === 'passe' ? available[0] : (options.startYear ?? available[0])
  const topic = topics[mode]
  const item = {
    format: 'pouvoir-achat',
    mode,
    startYear,
    endYear,
    amount,
    id: ['pouvoir-achat', mode, startYear, endYear, amount].join(':'),
  }
  if (
    !topic ||
    !available.includes(startYear) ||
    !available.includes(endYear) ||
    endYear - startYear < (mode === 'passe' ? 4 : 1)
  )
    return { ...item, error: 'Période indisponible dans les séries annuelles définitives de l’INSEE.' }
  if (
    topic.free
      ? !(Number.isFinite(amount) && amount >= 0.01 && amount <= 999999999.99)
      : topic.amounts.length && !topic.amounts.includes(amount)
  )
    return { ...item, error: 'Saisissez un montant de 0,01 à 999 999 999,99 €.' }
  return { ...item, result: publication(calculate(item, data)) }
}
export const annualPool = Object.entries(topics)
  .flatMap(([mode, t]) =>
    years
      .filter((y) => (mode === 'passe' ? y === years[0] : y % 5 === 0 && y < latest))
      .flatMap((startYear) =>
        (t.amounts.length ? t.amounts : [undefined]).map((amount) => annualItem({ mode, startYear, amount })),
      ),
  )
  .filter((item) => item.result)

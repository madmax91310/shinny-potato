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

// The image keeps every row. In the copy, the opening sentence can carry
// the selected row while the other amounts remain in the comparison.
const shortNames = {
  [series[food]]: 'Aliments et boissons sans alcool',
  'Habillement et chaussures': 'Vêtements et chaussures',
  'Loisirs, sport et culture': 'Loisirs, sport, culture',
}

// These templates contain only French text, single emoji, arrows, minus and
// euro signs. Keep the full twitter-text parser in the exhaustive test suite.
function fits(text) {
  return text.length + (text.match(/[€→−]/g)?.length ?? 0) <= 280
}

function annualText(d) {
  const { mode, a, b, m, rows } = d
  const money = euro(m)
  const amount = (n) => euro(Math.abs(n))
  const direction = (n) => (n > 0 ? 'de plus' : 'de moins')
  const visible = (n) => number.format(Math.abs(n)) !== '0'
  const dated = ({ label, value }) => label + '   ' + euro(value)
  const parts = (...paragraphs) =>
    [...paragraphs.filter(Boolean), 'INSEE · IPC'].join('\n\n').replaceAll('\u202f', '\xa0')

  if (mode === 'prix') {
    const trend =
      d.inflation === 0
        ? 'sont restés stables'
        : !visible(d.inflation)
          ? 'ont peu varié (< 0,01 %)'
          : (d.inflation > 0 ? 'ont augmenté' : 'ont baissé') +
            ' de ' +
            number.format(Math.abs(d.inflation)) +
            ' %'
    const list = rows.map((r) => (shortNames[r.label] ?? r.label) + ' ' + pct(r.value)).join('\n')
    const intro = `En France, les prix ${trend} (${a}–${b}).`
    const full = parts(intro, list)
    return fits(full) ? full : parts(`France, ${a}–${b} · Prix moyens ${pct(d.inflation)}`, list)
  }

  if (mode === 'epargne') {
    const timeline = sample(rows, m >= 100000 ? 3 : 4)
      .slice(1)
      .map(dated)
      .join('\n')
    const result =
      d.real === 0
        ? 'Vous avez gardé le même pouvoir d’achat.'
        : visible(d.delta)
          ? `Vous avez ${d.delta < 0 ? 'perdu' : 'gagné'} ${amount(d.delta)} de pouvoir d’achat (${pct(d.real)}).`
          : 'L’écart de pouvoir d’achat est inférieur à un centime.'
    if (rows.length === 2) {
      return parts(
        `💰 De ${a} à ${b}, vous avez laissé ${money} sur un compte sans intérêts, sans y toucher.`,
        `En ${b}, votre solde n’a pas bougé. Il représente ${euro(rows.at(-1).value)} en euros de ${a}.`,
        result,
      )
    }
    const full = parts(
      `💰 Vous avez laissé ${money} sur un compte sans intérêts de ${a} à ${b}, sans y toucher.`,
      `Votre solde reste fixe. Voici ce qu’il vaut en euros de ${a}.\n` + timeline,
      result,
    )
    return fits(full)
      ? full
      : parts(
          `Vos ${money} sont restés sans intérêts ni mouvements de ${a} à ${b}.\n\nEn euros de ${a}\n` +
            timeline,
          result,
        )
  }

  if (mode === 'passe') {
    const first = rows[0]
    const full = parts(
      `⏳ Avec ${money} nets par mois en ${b}, vous aviez le même pouvoir d’achat qu’avec ${euro(first.value)} en ${first.label}.`,
      'Et les années suivantes ?\n' + rows.slice(1).map(dated).join('\n'),
    )
    return fits(full)
      ? full
      : parts(
          `Vos ${money} nets par mois en ${b} équivalaient à ces revenus à pouvoir d’achat égal.`,
          rows.map(dated).join('\n'),
        )
  }

  const target = euro(rows.find((r) => r.label === m).value)
  const others = rows
    .filter((r) => r.label !== m)
    .map((r) => number.format(r.label) + '→' + euro(r.value))
    .join('\n')
  if (mode === 'salaire') {
    const gap = visible(d.monthly)
      ? `${amount(d.monthly)} ${direction(d.monthly)}`
      : 'moins de 0,01 € d’écart'
    if (!visible(d.monthly) && d.prices !== 0)
      return parts(
        `Avec ${money} nets par mois en ${a}, il vous aurait fallu ${target} en ${b} à pouvoir d’achat égal. L’écart est inférieur à un centime.`,
        others,
      )
    if (d.prices === 0)
      return parts(
        `Avec ${money} nets par mois en ${a}, vous gardiez le même pouvoir d’achat en ${b} sans changer de salaire. Les prix sont restés stables (0 %).`,
        others,
      )
    const full = parts(
      `💶 Avec ${money} nets par mois en ${a}, il vous aurait fallu ${target} en ${b} pour suivre les prix (${pct(d.prices)}).\n\nÇa fait ${gap} par mois.`,
      others,
    )
    return fits(full)
      ? full
      : parts(
          `Pour suivre les prix (${pct(d.prices)}), vos ${money} nets par mois en ${a} équivalaient à ${target} en ${b}.\n\nSoit ${gap}.`,
          others,
        )
  }

  const gap = visible(d.monthly)
    ? `${amount(d.monthly)}/mois et ${amount(d.annual)}/an ${direction(d.annual)}`
    : visible(d.annual)
      ? `${amount(d.annual)} ${direction(d.annual)} sur l’année`
      : 'moins de 0,01 € d’écart par an'
  if (d.annual === 0)
    return parts(
      `Votre panier de ${money} par mois en ${a} aurait coûté autant en ${b}. Les prix moyens des aliments et boissons sans alcool sont restés stables.`,
      others,
    )
  const full = parts(
    `🛒 Votre panier à ${money}/mois en ${a} aurait coûté en moyenne ${target} en ${b} (aliments et boissons sans alcool).`,
    `${gap}.`,
    others,
  )
  return fits(full)
    ? full
    : parts(
        `Aliments et boissons sans alcool · Vos ${money}/mois en ${a} équivalaient en moyenne à ${target} en ${b}.`,
        `${gap}.`,
        others,
      )
}

function publication(d) {
  const { mode, a, b, m, rows } = d
  const period = `${a} – ${b}`
  let table = []
  let title, subtitle, note, columns
  if (mode === 'salaire') {
    title = 'Salaires et inflation'
    subtitle = 'Prix à la consommation  ' + pct(d.prices)
    note = 'Équivalences théoriques en net par mois'
  } else if (mode === 'courses') {
    title = 'Budget alimentaire'
    subtitle = 'Aliments et boissons non alcoolisées'
    note = `${change(d.monthly, '€')}/mois  ·  ${change(d.annual, '€')}/an`
  } else if (mode === 'epargne') {
    title = 'Pouvoir d’achat de l’épargne'
    subtitle = 'Solde fixe sans intérêts · ' + euro(m)
    note = change(d.delta, '€') + '  ·  ' + pct(d.real)
  } else if (mode === 'prix') {
    title = 'Sept postes de dépenses'
    subtitle = 'Variation cumulée des prix en France'
    note = 'Inflation générale   ' + pct(d.inflation)
  } else {
    title = 'Un salaire dans le passé'
    subtitle = `${euro(m)} nets par mois en ${b}`
    note = 'À pouvoir d’achat constant'
    columns = ['Année', 'Net mensuel']
    table = [...rows.map((r) => [String(r.label), euro(r.value), false]), [String(b), euro(m), true]]
  }
  if (mode === 'salaire' || mode === 'courses') {
    table = rows.map((r) => [euro(r.label), euro(r.value), r.label === m])
  }
  columns ??= [a + ' · par mois', b + ' · par mois']
  const text = annualText(d)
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

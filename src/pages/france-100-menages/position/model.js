import data from './data.json' with { type: 'json' }

export const euro = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €'
export const label = (p) => (p === 50 ? 'D5' : p % 10 ? 'P' + p : 'D' + p / 10)
export const ages = Object.keys(data.W.groups).filter((k) => k.startsWith('Âge'))
const salary =
  'Salariés du privé en France, alternants, stagiaires et contrats aidés inclus, hors agriculture et particuliers employeurs. Net de cotisations avant impôt, en équivalent temps plein (EQTP).'
const wealth =
  'Ménages en logement ordinaire en France hors Mayotte. Immobilier, placements, actifs professionnels et autres biens.'
export const indicators = {
  salary: { title: 'Salaire net mensuel', scope: salary, periods: { 2025: 'S', 2024: 'S24' }, step: 1 },
  gross: {
    title: 'Patrimoine brut',
    scope: wealth + ' Avant déduction des dettes. Âge ou profession du principal apporteur de revenus.',
    periods: { 'Début 2024': 'W' },
    step: 100,
  },
  net: {
    title: 'Patrimoine net',
    scope: wealth + ' Après déduction des dettes. Un solde négatif est possible.',
    periods: { 'Début 2024': 'W' },
    step: 100,
  },
  living: {
    title: 'Niveau de vie annuel',
    scope:
      'Personnes en logement ordinaire en métropole, revenu déclaré du ménage positif ou nul, personne de référence non étudiante. Revenu disponible du ménage après impôts directs et prestations, divisé par les unités de consommation (UC).',
    periods: { 2024: 'V' },
    step: 10,
  },
}
export const examples = {
  salaire: { name: 'Salaire de 2 500 €', id: 'salary', amount: '2500' },
  couple: { name: 'Couple propriétaire', id: 'net', amount: String(250000 + 20000 - 150000) },
  age: { name: 'Patrimoine à 35 ans', id: 'gross', group: ages[1] },
}
export function select(id, period = Object.keys(indicators[id].periods).at(-1), filter) {
  const item = indicators[id],
    key = item.periods[period],
    source = data[key]
  const options = Object.keys(source.groups).filter((k) => (id === 'net' ? k === 'Net' : k !== 'Net'))
  const group = filter ?? options[0]
  const values = options.includes(group) ? source.groups[group] : []
  const ranks =
    { 1: [50], 3: [10, 50, 90], 11: [10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99] }[values.length] ?? []
  const table = {
    S: 'Fig. 4',
    S24: 'Fig. 3',
    V: values.length === 1 ? 'Fig. 4' : 'Texte D1 et D9, fig. 4',
    W: group.startsWith('Âge') ? 'Fig. 3a' : group.startsWith('Profession') ? 'Fig. 3c' : 'Fig. 1',
  }[key]
  return { ...item, id, source, options, group, period, values, ranks, table }
}
export function parseAmount(raw) {
  const s = raw.trim().replace('−', '-')
  return /^-?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(s)
    ? Number(s.replace(/\s/g, '').replace(',', '.'))
    : NaN
}
export function classify({ ranks, values, step }, amount) {
  if (
    !Number.isFinite(amount) ||
    !values.length ||
    values.length !== ranks.length ||
    values.some(
      (v, i) =>
        !Number.isFinite(v) ||
        !Number.isFinite(ranks[i]) ||
        ranks[i] <= 0 ||
        ranks[i] >= 100 ||
        (i && (v < values[i - 1] || ranks[i] <= ranks[i - 1])),
    )
  )
    return null
  const i = values.findIndex((v) => v >= amount)
  const equal = i >= 0 && values[i] === amount
  const j = i < 0 ? values.length : i
  const near = values.some((v) => Math.abs(v - amount) <= step / 2)
  const bound = (k) => (values.length === 1 ? 'la médiane' : label(ranks[k]))
  const text = equal
    ? 'Au seuil ' +
      (values.length === 1
        ? 'médian'
        : ranks
            .slice(i, values.lastIndexOf(amount) + 1)
            .map(label)
            .join(' / '))
    : !j
      ? 'Sous ' + bound(0)
      : i < 0
        ? 'Au-dessus de ' + bound(j - 1)
        : 'Entre ' + bound(j - 1) + ' et ' + bound(j)
  return {
    text,
    near,
    equal,
    low: ranks[j - 1] ?? 0,
    high: ranks[j] ?? 100,
    bounds: equal
      ? euro(amount)
      : [values[j - 1], values[j]].filter(Number.isFinite).map(euro).join(' – '),
  }
}
export function calculate(series, form) {
  const { id, group, period, values, ranks, source, table, title } = series
  if (form.example) {
    const preset = examples[form.example]
    if (
      !preset ||
      preset.id !== id ||
      (preset.amount ?? '') !== (form.amount ?? '') ||
      group !== (preset.group ?? series.options[0])
    )
      return null
  }
  const age = form.example === 'age'
  const a = Number(form.adults),
    c = Number(form.children)
  const living = id === 'living'
  if (
    living &&
    (!Number.isInteger(a) ||
      a < 1 ||
      a > 100 ||
      !Number.isInteger(c) ||
      c < 0 ||
      c > 100 ||
      !form.children)
  )
    return null
  const units = 10 + 5 * (a - 1) + 3 * c
  const raw = age ? values[1] : parseAmount(form.amount)
  if ((raw < 0 && id !== 'net') || Math.abs(raw) > 1e12) return null
  const amount = living ? (Math.round(raw * 100) * 10) / (100 * units) : raw
  const interval = classify(series, amount)
  if (!interval) return null
  const median = euro(values[ranks.indexOf(50)])
  const calc = living
    ? `1 + ${a - 1} × 0,5 + ${c} × 0,3 = ${(units / 10).toLocaleString('fr-FR')} UC • ${euro(raw)} ÷ ${(units / 10).toLocaleString('fr-FR')} ≈ ${euro(amount)}`
    : ''
  const population = ['Ensemble', 'Net', 'Brut'].includes(group)
    ? ''
    : group.replace('Profession · ', '').replace('Âge · ', '')
  const note = interval.near ? 'Seuil arrondi proche ou atteint. Rang individuel indéterminé.' : ''
  const context = {
    salary: 'Privé en France • EQTP avant impôt',
    gross: 'Ménages • France hors Mayotte',
    net: 'Ménages • France hors Mayotte',
    living: 'Personnes • France métropolitaine',
  }[id]
  const amountText = (living && amount !== Math.round(amount * 100) / 100 ? '≈ ' : '') + euro(amount)
  const body = age
    ? `🏠 À 35 ans, quel patrimoine brut médian ?\n\nDébut 2024, en France hors Mayotte, ${median} si le principal apporteur de revenus a 30 à 39 ans, contre ${euro(source.groups[ages[2]][1])} à 40–49 ans. Deux groupes, pas une trajectoire.`
    : form.example === 'couple'
      ? `🏠 Un couple fictif possède un logement de 250 000 € et 20 000 € d’épargne. Il reste 150 000 € de crédit. Rien d’autre.\n\n${amountText} nets. ${interval.text} (${interval.bounds}) parmi les ménages en France hors Mayotte début 2024.`
      : form.example === 'salaire'
        ? `🇫🇷 Avec ${amountText} nets par mois, où te situes-tu parmi les salariés du privé ?

En ${period} en France, ce salaire en équivalent temps plein avant impôt se situe ${interval.text.replace(/^Entre/, 'entre')} (${interval.bounds}).

La médiane était de ${median} par mois.`
        : `${id === 'salary' ? '🇫🇷 ' + amountText + ' nets par mois, où te situes-tu ?' : title + ' • ' + amountText}\n\n${context}${population ? ' • ' + population : ''} • ${period}\n${interval.text} (${interval.bounds}). ${note || 'Médiane de ' + median + '.'}`
  const tweet = body + '\n\nInsee ' + table + ' ' + source.url
  return {
    ...series,
    interval,
    median,
    amountText,
    calc,
    population,
    context,
    tweet,
    example: form.example,
    note,
    alt:
      tweet +
      ' ' +
      series.scope +
      ' ' +
      calc +
      (age ? ' ' + ages.map((k) => k + ' ' + euro(source.groups[k][1])).join(', ') : ''),
  }
}

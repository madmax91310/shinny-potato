import { calculate } from './engine.js'
import refs from './references.json' with { type: 'json' }

export const labels = {
  price: 'Prix d’achat',
  deposit: 'Apport',
  fees: 'Frais à financer',
  years: 'Durée (ans)',
  rate: 'Taux nominal (%)',
  insurance: 'Assurance annuelle (%)',
  declining: 'Base de l’assurance',
  debt: 'Autres crédits par mois',
  ratio: 'Part du revenu (%)',
  policy: 'Assurance auto',
  fuel: 'Carburant',
  service: 'Entretien',
  expenses: 'Dépenses courantes',
  annual: 'Frais annuels à part',
  saving: 'Épargne mensuelle',
  margin: 'Marge mensuelle',
  other: 'Autres revenus nets',
  rent: 'Loyer hors charges',
  charges: 'Charges locatives',
  multiple: 'Dossier (× loyer, 0 sans critère)',
  initial: 'Capital de départ',
  growth: 'Rendement net annuel (%)',
  target: 'Capital visé',
  pension: 'Complément mensuel',
  duration: 'Retraits (ans)',
  draw: 'Rendement net en retrait (%)',
}
const budget = { expenses: 1800, annual: 0, saving: 500, margin: 0, other: 0 }
const capital = { initial: 10000, years: 20, growth: 3, ratio: 15 }
export const topics = {
  home: [
    'Acheter un logement',
    {
      price: 300000,
      deposit: 50000,
      fees: 0,
      years: 20,
      rate: 3.5,
      insurance: 0.3,
      declining: 0,
      debt: 0,
      ratio: 35,
    },
    'years',
  ],
  save: ['Épargner chaque mois', budget, 'expenses'],
  car: [
    'Financer une voiture',
    { price: 20000, deposit: 5000, years: 4, rate: 5, policy: 65, service: 50, fuel: 120, ratio: 20 },
    'years',
  ],
  rent: [
    'Louer un logement',
    { rent: 900, charges: 100, multiple: 3, ...budget, expenses: 800, saving: 150 },
    'rent',
  ],
  family: [
    'Budget familial',
    { ...budget, expenses: 2600, annual: 1200, saving: 200, margin: 150 },
    'expenses',
  ],
  capital: ['Atteindre un capital', { target: 100000, ...capital }, 'years'],
  retire: ['Compléter sa retraite', { pension: 500, duration: 20, draw: 1, ...capital }, 'years'],
}
export const euro = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €'
const pct = (n) => n.toLocaleString('fr-FR') + ' %'
// Le contrôle du 15 porte sur M−2. Avant le 15, le dernier contrôle exigible est celui du mois précédent.
export function referencesDue(data, now = new Date()) {
  const offset = now.getDate() >= 15 ? 2 : 3
  const expected = new Date(Date.UTC(now.getFullYear(), now.getMonth() - offset, 1))
  return data.warning || !data.rules || !data.rate || data.rate.period < expected.toISOString().slice(0, 7)
}

export function prepare(id, values) {
  const [title, defaults, key] = topics[id]
  const p = {}
  for (const k of Object.keys(defaults)) {
    const raw = String(values[k]).trim().replace(',', '.')
    if (!/^-?\d+(\.\d{1,2})?$/.test(raw))
      throw Error('Complétez chaque champ avec deux décimales au maximum.')
    p[k] = Number(raw)
  }
  const a = calculate(id, p)
  const v = p[key],
    step = id === 'home' ? 5 : id === 'car' ? 1 : key === 'years' ? 5 : id === 'save' ? 600 : 100
  const variants = [step, -step, 2 * step, 3 * step, -2 * step, -3 * step]
    .map((x) => v + x)
    .filter((x) => x >= Number(key === 'years') && x <= (key === 'years' ? 100 : 1e9))
    .slice(0, 3)
    .map((x) => ({ label: key === 'years' ? x + ' ans' : euro(x), ...calculate(id, { ...p, [key]: x }) }))
  const [b] = variants
  const money = euro,
    rev = money(a.income ?? a.effort)
  let tweet,
    lines,
    foot,
    headline = rev,
    unit = 'par mois après impôt'
  const year = new Date().getFullYear()
  let source = 'Simulation fictive • ' + year
  if (id === 'home') {
    const basis = p.declining ? 'sur solde' : 'sur capital initial'
    const costs = p.fees ? money(p.fees) + ' de frais inclus' : 'frais à part'
    const debt = p.debt ? money(p.debt) + ' d’autres crédits/mois' : 'sans autre prêt'
    const delta = b.cost - a.cost
    tweet = `🏠 Acheter à ${money(p.price)} ?\n\nApport ${money(p.deposit)}, ${costs}. ${money(a.amount)} empruntés à ${pct(p.rate)} + assur. ${pct(p.insurance)} ${basis}. Effort ${pct(p.ratio)}, ${debt}.\n\nNet à deux/mois avant impôt : ${rev} sur ${v} ans, ${money(b.income)} sur ${b.label} (coût ${delta >= 0 ? '+' : '−'}${money(Math.abs(delta))}).\n\nExemple ${year} · HCSF/BdF`
    lines = [
      money(p.price) + ' à l’achat • ' + money(p.deposit) + ' d’apport',
      money(a.amount) + ' empruntés • ' + costs,
    ]
    foot = [
      pct(p.rate) + ' fixe • assurance ' + pct(p.insurance) + ' ' + basis,
      'Effort ' + pct(p.ratio) + ' • ' + debt,
      'Aucun accord bancaire garanti',
    ]
    unit = 'Net du foyer avant impôt / mois'
  } else if (id === 'car') {
    tweet = `🚗 Une voiture à ${money(p.price)} avec ${money(p.deposit)} d’apport ?\n\n${money(a.amount)} à financer à ${pct(p.rate)} sur ${v} ans, soit ${money(a.peak)}/mois. Avec assurance, entretien et carburant, on arrive à ${money(a.burden)}.\n\nPour rester sous ${pct(p.ratio)} du revenu après impôt, comptez ${rev}/mois.\n\n${source}`
    lines = [
      'Crédit • ' + money(a.peak),
      'Assurance • ' + money(p.policy),
      'Entretien • ' + money(p.service),
      'Carburant • ' + money(p.fuel),
      'Total mensuel • ' + money(a.burden),
    ]
    foot = [
      money(p.price) + ' dont ' + money(p.deposit) + ' d’apport',
      money(a.amount) + ' financés sur ' + v + ' ans à ' + pct(p.rate),
      'Plafond personnel • ' + pct(p.ratio),
    ]
  } else if (a.effort != null) {
    headline = money(a.effort)
    unit = 'à verser en fin de mois'
    const goal =
      id === 'capital'
        ? money(p.target)
        : money(p.pension) + '/mois pendant ' + p.duration + ' ans à ' + pct(p.draw)
    lines = [
      'Objectif • ' + goal,
      'Départ • ' + money(p.initial),
      'Horizon • ' + p.years + ' ans à ' + pct(p.growth) + ' nets',
      a.income === null ? 'Part épargnée non définie' : 'Revenu net après impôt • ' + rev,
    ]
    foot = [
      'Part épargnée • ' + (p.ratio ? pct(p.ratio) : 'non définie'),
      'Euros courants • inflation exclue',
      'Rendements hypothétiques, sans garantie',
    ]
    tweet = `🌱 Comment viser ${goal} ?\n\nAvec ${money(p.initial)} au départ et ${pct(p.growth)} nets par an sur ${p.years} ans, il faudrait verser ${headline} en fin de mois.${a.income === null ? '' : ' Soit ' + rev + ' après impôt à ' + pct(p.ratio) + ' d’épargne.'}\n\nSans garantie, hors inflation. ${source}`
  } else {
    const extra =
      p.margin || p.other
        ? 'Marge ' + money(p.margin) + ' • autres revenus ' + money(p.other)
        : 'Sans marge ni autre revenu'
    lines = ['Dépenses • ' + money(a.expenses - p.margin), 'Épargne • ' + money(p.saving), extra]
    if (id === 'rent') lines.unshift('Loyer • ' + money(p.rent) + ' + ' + money(p.charges) + ' de charges')
    foot = ['Frais annuels inclus • ' + money(p.annual), 'Budget du foyer • aucun seuil universel']
    tweet =
      id === 'save'
        ? `💰 Mettre ${money(p.saving)} de côté chaque mois ?\n\nAvec ${money(a.expenses - p.margin)} de dépenses, il faut ${rev} après impôt. Avec ${money(b.expenses - p.margin)}, il faut ${money(b.income)}.\n\n${extra}. Quel poste change le plus la donne ?`
        : `🏡 ${id === 'rent' ? 'Un loyer de ' + money(p.rent) + ' hors charges' : 'Quel budget pour cette famille'} ?\n\nPour couvrir ${money(a.expenses - p.margin)} de dépenses mensuelles et épargner ${money(p.saving)}, il faut ${rev} après impôt par mois.\n\n${extra}.`
    tweet += '\n\n' + source
  }
  return {
    id,
    title,
    p,
    key,
    a,
    b,
    variants,
    tweet,
    lines,
    foot,
    headline,
    unit,
    source,
    refs,
    alt: [
      title,
      headline,
      unit,
      ...lines,
      ...foot,
      ...(id === 'home'
        ? [
            v +
              ' ans et ' +
              b.label +
              ' : pics ' +
              money(a.peak) +
              ' et ' +
              money(b.peak) +
              ', coûts ' +
              money(a.cost) +
              ' et ' +
              money(b.cost),
          ]
        : []),
      tweet,
    ].join('. '),
  }
}

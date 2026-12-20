import parseTweet from 'twitter-text/dist/parseTweet.js'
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
      years: 25,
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
    .map((x) => Math.round((v + x) * 100) / 100)
    .filter((x) => x >= Number(key === 'years') && x <= (key === 'years' ? 100 : 1e9))
    .slice(0, 3)
    .map((x) => ({
      value: x,
      label: key === 'years' ? years(x) : euro(x),
      ...calculate(id, { ...p, [key]: x }),
    }))
  const card = publication(id, p, a)
  const { posts, ...visual } = card
  const tweet = posts.find((post) => parseTweet(post).valid)
  if (!tweet) throw Error('Aucun texte valide pour ces paramètres.')
  const alt = [
    [...card.heading, card.gold].join(' '),
    ...card.columns.map(([name, value, suffix]) => [name, value, suffix].filter(Boolean).join(' ')),
    ...(card.table ?? []).map(
      (row) => euro(row.expenses) + ' de dépenses → ' + euro(row.income) + ' de revenu nécessaire',
    ),
    ...card.notes,
  ].join(' • ')
  return { id, title, p, key, a, variants, refs, ...visual, tweet, alt }
}

const years = (n) => n + (n === 1 ? ' an' : ' ans')
const monthlyFees = (annual) => (annual > 0 && annual / 12 < 0.005 ? 'moins de 0,01 €' : euro(annual / 12))
const perMonth = (n) => euro(n) + ' par mois'

function savingsTable(p) {
  // Conserver les centimes saisis et déplacer seulement la fenêtre de sept lignes.
  const cents = Math.round(p.expenses * 100)
  const step = 30000
  const before = Math.min(Math.floor(cents / step), Math.max(2, 6 - Math.floor((1e11 - cents) / step)))
  return Array.from({ length: 7 }, (_, i) => {
    const expenses = (cents + (i - before) * step) / 100
    return { expenses, income: calculate('save', { ...p, expenses }).income }
  })
}

function publication(id, p, a) {
  const rev = a.income === null ? null : euro(a.income)
  const net = 'Revenu net mensuel après impôt'
  const extras = [
    p.annual && 'Frais annuels mensualisés +' + monthlyFees(p.annual),
    p.margin && 'Marge +' + euro(p.margin),
    p.other && 'Autres revenus −' + euro(p.other),
  ].filter(Boolean)
  if (id === 'home') {
    const share = euro(Math.ceil(a.income / 2))
    const fees = p.fees ? euro(p.fees) + ' de frais financés' : 'Frais à part'
    const debt = p.debt ? 'Autres crédits ' + perMonth(p.debt) : 'Sans autre crédit'
    const price = euro(p.price),
      deposit = euro(p.deposit),
      term = years(p.years)
    const hook = `🏡 Combien faut-il gagner pour acheter à ${price} ?`
    const pair = `Seul : ${rev}/mois\nÀ deux à parts égales : ${share} chacun`
    const end = p.fees
      ? `Les frais financés (${euro(p.fees)}) sont inclus dans le prêt.`
      : 'Les frais d’achat restent à payer à part.'
    const loan = `Avec ${deposit} d’apport sur ${term}, il faudrait gagner avant impôt`
    const zero = `🏡 Pour cet achat à ${price}, l’apport de ${deposit} couvre le prix et les frais financés.\n\nSans nouvel emprunt, le critère d’effort de ${pct(p.ratio)} donne ${rev} par mois avant impôt pour les autres crédits (${euro(p.debt)}/mois).`
    return {
      heading: ['Combien faut-il gagner', 'pour acheter à'],
      gold: price + ' ?',
      columns: [
        ['Seul', rev],
        ['À deux', share, 'chacun'],
      ],
      notes: [
        'Revenus nets mensuels avant impôt • partage égal',
        `Apport ${deposit} • ${term} • Taux ${pct(p.rate)}`,
        `Assurance ${pct(p.insurance)} sur ${p.declining ? 'le solde' : 'capital initial'} • Effort ${pct(p.ratio)}`,
        fees + ' • ' + debt + ' • Prêt non garanti',
      ],
      posts: [
        ...(!a.amount
          ? [zero]
          : p.debt
            ? []
            : [`${hook}\n\n${loan} :\n\n${pair}\n\n${end}\n\nVous avez emprunté sur combien d’années ?`]),
        `${hook}\n\nApport ${deposit} • ${term} • ${fees}.\n\nNet mensuel avant impôt\n${pair}\n\n${debt}. Prêt non garanti.`,
        `🏡 Achat à ${price} sur ${term}.\n\nNet mensuel avant impôt\n${pair}\n\n${fees}. Aucun accord garanti.`,
      ],
    }
  }
  if (id === 'save') {
    const table = savingsTable(p)
    const other = table[table.findIndex((row) => row.expenses === p.expenses) + 2] ?? table[0]
    const hook = `💰 Combien faut-il gagner pour mettre ${euro(p.saving)} de côté chaque mois ?`
    const context = extras.length
      ? extras.join(' • ')
      : 'Sur X, on parle souvent de salaire. Mais à la fin du mois, il vous reste combien ?'
    return {
      heading: ['Combien faut-il', 'gagner pour épargner'],
      gold: perMonth(p.saving) + ' ?',
      table,
      columns: [],
      notes: ['Montants mensuels • Revenus nets après impôt', ...extras],
      posts: [
        `${hook}\n\nAvec ${euro(p.expenses)} de dépenses, il faut ${rev} après impôt.\nAvec ${euro(other.expenses)}, il faut ${euro(other.income)}.\n\n${context}`,
        `${hook}\n\nAvec ${euro(p.expenses)} de dépenses, comptez ${rev} après impôt par mois.\n\n${context}`,
        `${hook}\n\nPour ${euro(p.expenses)} de dépenses, il faut ${rev} après impôt par mois, une fois les autres ressources et charges prises en compte.`,
      ],
    }
  }
  if (id === 'car') {
    const price = euro(p.price),
      total = euro(a.burden),
      payment = euro(a.peak)
    const credit = a.amount
      ? `Avec ${euro(p.deposit)} d’apport, le crédit revient à ${payment}.`
      : 'Vous payez comptant, sans mensualité de crédit.'
    const hook = `🚗 Une voiture à ${price}, ça coûte combien par mois ?`
    const end = `Pour y consacrer ${pct(p.ratio)} de son revenu, il faut ${rev} après impôt.`
    return {
      heading: ['Combien coûte par mois', 'une voiture à'],
      gold: price + ' ?',
      columns: [
        ['Coût mensuel', total],
        ['Revenu net', rev],
      ],
      notes: [
        `Après impôt • Plafond personnel de ${pct(p.ratio)}`,
        `Apport ${euro(p.deposit)} • ${years(p.years)} • Taux ${pct(p.rate)}`,
        `Crédit ${payment} • Assurance ${euro(p.policy)}`,
        `Carburant ${euro(p.fuel)} • Entretien ${euro(p.service)}`,
      ],
      posts: [
        `${hook}\n\n${credit} Ajoutez l’assurance, l’entretien et le carburant et on arrive à ${total}.\n\n${end}`,
        `${hook}\n\nCrédit et usage compris, comptez ${total} par mois.\n\n${end}`,
      ],
    }
  }
  if (id === 'rent') {
    const rent = euro(p.rent),
      saving = euro(p.saving)
    const budget = p.other
      ? `Avec ${euro(p.other)} déjà disponibles, il faut encore ${rev} après impôt par mois, épargne de ${saving} comprise.`
      : `Dans cet exemple, ${rev} après impôt couvrent le budget mensuel, dont ${saving} d’épargne.`
    const criterion =
      a.dossier === null
        ? null
        : `Pour ${rent} hors charges, un bailleur qui demande ${p.multiple === 3 ? 'trois' : p.multiple.toLocaleString('fr-FR')} fois le loyer attend ${euro(a.dossier)} de revenus.`
    return {
      heading: ['Quel budget pour', 'un loyer de'],
      gold: rent + ' ?',
      columns: [['Budget net', rev], ...(a.dossier === null ? [] : [['Dossier', euro(a.dossier)]])],
      notes: [
        'Budget mensuel après impôt',
        ...(a.dossier === null
          ? []
          : [`Dossier hypothétique • ${p.multiple.toLocaleString('fr-FR')} × le loyer hors charges`]),
        `Loyer hors charges ${rent} • Charges ${euro(p.charges)}`,
        `Épargne ${saving} • Autres dépenses ${euro(p.expenses + p.annual / 12 + p.margin)}`,
        ...(p.other ? ['Autres revenus −' + euro(p.other)] : []),
      ],
      posts: [
        ...(a.dossier !== null
          ? [
              `🔑 Vous avez de quoi payer le loyer… mais votre dossier passe-t-il ?\n\n${criterion}\n\n${budget}`,
              `🔑 Loyer de ${rent} hors charges.\n\n${budget}\n\nLe dossier pourrait demander ${euro(a.dossier)} de revenus.`,
            ]
          : []),
        `🔑 Un loyer de ${rent} hors charges, quel budget prévoir ?\n\nAux ${euro(p.charges)} de charges s’ajoutent les dépenses courantes.\n\n${budget}`,
        `🔑 Pour un loyer de ${rent} hors charges, quel revenu prévoir ?\n\n${budget}`,
      ],
    }
  }
  if (id === 'family') {
    const annual = monthlyFees(p.annual)
    const hook = !p.annual
      ? '🏡 Quel budget mensuel pour cette famille ?'
      : '🏡 Vous comptez les factures qui tombent une fois par an dans votre budget ?'
    const list = `${euro(p.expenses)} de dépenses courantes, ${euro(p.saving)} d’épargne et ${euro(p.margin)} de marge`
    return {
      heading: ['Quel revenu pour', 'cette famille ?'],
      gold: perMonth(a.income),
      columns: [
        ['Dépenses', euro(p.expenses)],
        ['Épargne', euro(p.saving)],
      ],
      notes: [
        net,
        `Frais annuels ${euro(p.annual)} • soit ${annual} par mois`,
        `Marge ${euro(p.margin)} • Autres revenus ${euro(p.other)}`,
      ],
      posts: [
        `${hook}\n\nPour cette famille, ${euro(p.annual)} par an, c’est ${annual} par mois.\n\nAvec ${list}, il faut ${rev} par mois après impôt${p.other ? ' en plus des ' + euro(p.other) + ' déjà disponibles' : ''}.`,
        `🏡 Quel budget pour cette famille ?\n\n${list}. Ajoutez ${annual} de frais mensualisés et déduisez ${euro(p.other)} d’autres revenus.\n\nIl faut ${rev} par mois après impôt.`,
        `🏡 Avec ${euro(p.expenses)} de dépenses courantes et ${euro(p.saving)} à épargner, cette famille a besoin de ${rev} par mois après impôt, autres ressources et frais compris.`,
      ],
    }
  }
  const retire = id === 'retire',
    term = years(p.years),
    initial = euro(p.initial),
    effort = euro(a.effort)
  const goal = retire ? perMonth(p.pension) : euro(p.target)
  const hook = retire
    ? `☀️ ${goal} de plus à la retraite pendant ${years(p.duration)}, ça se prépare comment ?`
    : `💰 Combien mettre de côté pour atteindre ${goal} en ${term} ?`
  const growth = pct(p.growth)
  const rates = retire
    ? `${growth} nets par an, puis ${pct(p.draw)} pendant les retraits`
    : growth + ' nets par an'
  const payment = a.effort
    ? `il faudrait placer ${effort} par mois${retire ? ' pendant ' + term : ''}`
    : `le capital de départ suffit sans nouveau versement sur ${term}`
  const end = 'Hors inflation, sans garantie.'
  const salary =
    rev && a.effort
      ? `\n\nSi vous épargnez ${pct(p.ratio)} de vos revenus, cela représente ${rev} après impôt.`
      : ''
  return {
    heading: retire
      ? ['Comment compléter', 'sa retraite de']
      : ['Comment atteindre', 'en ' + term + ' un capital de'],
    gold: goal + ' ?',
    columns: [['Versement', effort], ...(rev ? [['Revenu net', rev]] : [])],
    notes: [
      rev ? 'Par mois • Revenu après impôt' : 'Par mois • Revenu non défini',
      `Départ ${initial} • ${a.effort ? 'Versements sur ' + term : 'Capital suffisant sur ' + term}`,
      ...(retire ? [`Retraits sur ${years(p.duration)} • Rendement net ${pct(p.draw)}/an`] : []),
      `Placement à ${growth} nets/an${rev ? ' • Épargne ' + pct(p.ratio) : ''}`,
      'Hypothèses hors inflation • Sans garantie',
    ],
    posts: [
      retire
        ? `${hook}\n\nAvec ${initial} au départ, ${payment}.\n\nHypothèses : ${rates}. ${end}`
        : `${hook}\n\nAvec ${initial} au départ et ${rates}, ${payment}.${salary}\n\n${end}`,
      `${hook}\n\nDépart ${initial}. Versement de ${effort} par mois sur ${term}.\n\n${rates}. ${end}`,
      `${retire ? '☀️' : '💰'} Objectif de ${goal}${retire ? ' pendant ' + years(p.duration) : ''}.\n\nDépart ${initial} • ${effort}/mois sur ${term}.\n\n${rates}. ${end}`,
    ],
  }
}

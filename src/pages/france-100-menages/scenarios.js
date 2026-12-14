// Inputs are strings during mobile editing. Keep zero distinct from a cleared field.
const fmt = (v, digits = 2) =>
  v.toLocaleString('fr-FR', { maximumFractionDigits: digits }).replaceAll('\u202f', ' ')
const euro = (n) => fmt(n) + ' €'
const percent = (n) => fmt(n) + ' %'
const money = (label, value, min = 0, max = 10000000) => ({ label: label + ' (€)', value, min, max })
const rate = (label, value, min = 0, max = 30) => ({ label: label + ' (%)', value, min, max })
const count = (label, value, min = 1, max = 60) => ({ label, value, min, max, integer: true })
const select = (label, value, choices) => ({ label, value, choices })
const cash = money('Capital initial', 100000)
const principal = money('Montant emprunté', 300000, 0.01)
const nominal = rate('Taux nominal annuel', 3.5)
const years = count('Durée (années)', 20, 1, 50)
const fees = money('Frais payés à part', 0)
const cover = rate('Assurance annuelle', 0, 0, 10)
const base = select('Base de l’assurance', 'initial', {
  initial: 'Capital initial',
  balance: 'Capital restant dû',
})
const compare = {
  principal,
  years,
  otherYears: count('Seconde durée (années)', 25, 1, 50),
  nominal,
  pricing: select('Taux des deux prêts', 'same', { same: 'Identiques', different: 'Différents' }),
  otherRate: rate('Second taux annuel', 4),
  cover,
  base,
  fees,
}
export const scenarios = {
  N06: compare,
  N21: {
    principal,
    years: { ...years, value: 25 },
    nominal,
    otherRate: compare.otherRate,
    cover,
    base,
    fees,
  },
  P64: {
    ...compare,
    cover: { ...cover, value: 0.3 },
    debts: money('Autres mensualités', 0),
    effort: rate('Taux d’effort', 35, 1, 100),
  },
  N22: {
    startMonth: count('Premier mois (1 à 12)', 1, 1, 12),
    startYear: count('Première année', 2027, 1900, 2200),
    cash: money('Déjà épargné', 10000),
    target: money('Apport souhaité', 40000),
    first: money('Versement mensuel A', 300),
    second: money('Versement mensuel B', 300),
    bonus: money('Prime totale', 2000),
    frequency: count('Tous les combien de mois ?', 12, 1, 120),
    date: count('Premier versement de prime (mois n°)', 12, 1, 120),
  },
  N28: {
    cash,
    withdraw: money('Complément mensuel', 500, 0.01),
    years,
    otherYears: compare.otherYears,
    growth: rate('Rendement annuel net', 0, -50, 20),
  },
  P31: {
    price: money('Prix d’achat', 200000, 0.01),
    deposit: money('Apport', 40000),
    change: rate('Variation du prix', -10, -100, 500),
    fees: money('Frais de vente', 0),
  },
  P65: {
    principal: { ...principal, value: 200000 },
    years,
    nominal,
    elapsed: count('Mensualités déjà payées', 60, 0, 599),
    advance: money('Remboursement anticipé', 20000, 0.01),
    fees: money('Indemnités et frais', 0),
  },
  P66: {
    price: money('Prix d’achat comptant', 250000, 0.01),
    fees: money('Frais d’achat', 19000),
    rent: money('Loyer mensuel', 900),
    annual: money('Dépenses annuelles du propriétaire', 4000),
    change: rate('Variation du prix à la revente', 0, -100, 500),
    years: { ...years, value: 3 },
  },
  P77: {
    months: count('Mois sans salaire', 18, 1, 600),
    spend: money('Dépenses mensuelles', 1800),
    income: money('Autres revenus nets par mois', 600),
  },
  P78: {
    cash,
    withdraw: money('Retrait annuel', 10000),
    r1: rate('Première performance nette', -20, -100, 500),
    r2: rate('Seconde performance nette', 25, -100, 500),
  },
  P90: {
    cash: money('Réserve', 3000),
    low: money('Budget mensuel A', 1200, 0.01),
    mid: money('Budget mensuel B', 1500, 0.01),
    high: money('Budget mensuel C', 2000, 0.01),
  },
}
export function fields(code, options = {}) {
  return Object.entries(scenarios[code] ?? {}).filter(
    ([k]) =>
      !(
        (k === 'otherRate' && code !== 'N21' && options.pricing !== 'different') ||
        (k === 'base' &&
          Number(String(options.cover ?? scenarios[code].cover.value).replace(',', '.')) === 0) ||
        (['frequency', 'date'].includes(k) && Number(String(options.bonus ?? 2000).replace(',', '.')) === 0)
      ),
  )
}
function inputs(code, raw) {
  return Object.fromEntries(
    fields(code, raw).map(([k, field]) => {
      const text = String(Object.hasOwn(raw, k) ? raw[k] : field.value).trim()
      if (field.choices) {
        if (!Object.hasOwn(field.choices, text)) throw Error('Choix inconnu • ' + field.label)
        return [k, text]
      }
      const value = Number(text.replace(',', '.'))
      if (
        !/^-?\d+(?:[.,]\d{1,2})?$/.test(text) ||
        value < field.min ||
        value > field.max ||
        (field.integer && !Number.isInteger(value))
      )
        throw Error(
          field.label +
            ' • entre ' +
            fmt(field.min) +
            ' et ' +
            fmt(field.max) +
            (field.integer ? ', en nombre entier' : ', deux décimales au maximum'),
        )
      return [k, value]
    }),
  )
}
function annuity(n, i) {
  return i === 0 ? n : -Math.expm1(-n * Math.log1p(i)) / i
}
export function loan(capital, rate, years, insurance = 0, base = 'initial', fees = 0) {
  const n = years * 12,
    i = rate / 1200
  const payment = capital / annuity(n, i)
  const interest = i ? payment * n - capital : 0
  // Sum of opening balances = total interest / monthly rate.
  const premiums =
    (insurance / 1200) * (base === 'initial' ? capital * n : i ? interest / i : (capital * (n + 1)) / 2)
  return {
    payment,
    interest,
    premiums,
    first: payment + (capital * insurance) / 1200,
    cost: interest + premiums + fees,
  }
}
const yearsLabel = (n) => n + (n === 1 ? ' an' : ' ans')
const same = (v) => Math.abs(v) < 1e-8
const precise = (v) => (!same(v) && Math.abs(v) < 0.005 ? 'moins de 0,01 €' : euro(Math.abs(v)))
// Keep small gaps visible, even when both payments round to the same euro.
const readable = (v, gap = v) =>
  Math.abs(v) < 10 || (!same(gap) && Math.abs(gap) < 10) ? precise(v) : euro(Math.round(v))
const difference = (gap) =>
  same(gap) ? 'autant' : readable(Math.abs(gap)) + (gap > 0 ? ' de plus' : ' de moins')
const differenceExact = (gap) => (same(gap) ? 'autant' : precise(gap) + (gap > 0 ? ' de plus' : ' de moins'))
const round = (v) => (same(v) ? 0 : (Math.sign(v) * Math.round((Math.abs(v) + Number.EPSILON) * 100)) / 100)

function credit(code, p) {
  const { principal: c, years: y, nominal: r, cover: q, base, fees } = p
  const z = p.otherYears ?? y,
    s = p.otherRate ?? r
  const pair = (capital) => [loan(capital, r, y, q, base, fees), loan(capital, s, z, q, base, fees)]
  const [a, b] = pair(c)
  const description = (t, k) => t + (t === 1 ? ' an à ' : ' ans à ') + percent(k)
  const labels = [description(y, r), description(z, s)]
  const coverText = q
    ? 'assurance annuelle de ' +
      percent(q) +
      ' sur le capital ' +
      (base === 'balance' ? 'restant dû' : 'initial')
    : 'sans assurance'
  const costs = coverText + (fees ? ', ' + euro(fees) + ' de frais payés séparément' : ', sans frais')
  const caption = euro(c) + ' empruntés • taux nominaux fixes'
  const note =
    (q
      ? 'Assurance ' + percent(q) + (base === 'balance' ? ' sur le solde' : ' sur le capital initial')
      : 'Sans assurance') + (fees ? ' • frais ' + euro(fees) : ' • sans frais')
  const method =
    'Mensualité constante hors assurance = C × i / (1 − (1+i)⁻ⁿ), i = taux annuel / 12. À taux nul, C / n. Coût = intérêts + assurance sur soldes de début de mois ou capital initial + frais. ' +
    costs +
    '.'
  if (code === 'P64') {
    const required = (x) => Math.ceil(((x.first + p.debts) * 100) / p.effort - 1e-8)
    const amounts = [...new Set([1, 2, 3, 4].map((n) => round((c * n) / 3)).filter((n) => n > 0))]
    const values = amounts.map((v) => pair(v).map(required))
    const detail =
      (p.debts ? 'Avec ' + euro(p.debts) + ' d’autres mensualités' : 'Sans autre crédit') +
      ' et avec un taux d’effort de ' +
      percent(p.effort)
    const text = `🏠 Quel revenu faut-il pour emprunter ${euro(c)} sur ${yearsLabel(z)} à ${percent(s)} ?

${detail}, il faudrait ${euro(required(b))} nets par mois avant impôt pour le foyer. Sur ${yearsLabel(y)} à ${percent(r)}, comptez ${euro(required(a))}.

On retient ici des taux fixes, ${costs}. Le calcul se fait sur la première mensualité. Même avec ce revenu, la banque peut refuser le prêt.`
    return {
      heading: 'Combien faut-il gagner ?',
      caption: 'Revenu mensuel • effort ' + percent(p.effort) + ' • autres prêts ' + euro(p.debts),
      columns: ['Emprunt', ...labels],
      labels: amounts.map(euro),
      values,
      unit: '€',
      text,
      note,
      method:
        method +
        ' Revenu = (première mensualité assurance comprise + autres prêts) / taux d’effort, arrondi supérieur. Les frais sont payés à part.',
    }
  }
  const monthly = base === 'balance' ? '1er mois' : 'Par mois'
  const cost = q || fees ? 'Coût total' : 'Intérêts'
  const rows = [a, b].map((x, i) => [labels[i], round(x.first), round(x.cost)])
  const monthlyGap = b.first - a.first
  const gap = b.cost - a.cost
  const costOnly = !q && !fees
  const comparison = same(monthlyGap)
    ? 'La première mensualité est la même dans les deux cas.'
    : 'Avec la seconde offre, vous payez ' +
      difference(monthlyGap) +
      (base === 'balance' ? ' le premier mois.' : ' par mois.')
  const tradeoff = code === 'N06' && z > y && monthlyGap <= -0.01 && gap >= 0.01 && base !== 'balance'
  const extra = Math.round(gap / 1000) * 1000
  const amount =
    gap >= 10000 && extra !== round(gap) && Math.abs(extra - gap) < gap * 0.01
      ? 'près de ' + euro(extra)
      : readable(gap)
  const hook = tradeoff
    ? `🏠 ${readable(-monthlyGap)} de moins chaque mois, mais ${amount}${costOnly ? ' d’intérêts supplémentaires' : ' de plus au total'}. Vous signeriez ?`
    : code === 'N06'
      ? `🏠 Vous empruntez ${euro(c)}. Que changent ces deux offres pour votre budget ?`
      : r === s
        ? `Pour ${euro(c)} empruntés sur ${yearsLabel(y)}, que remboursez-vous à ${percent(r)} ?`
        : `Pour ${euro(c)} empruntés sur ${yearsLabel(y)}, que change le passage de ${percent(r)} à ${percent(s)} ?`
  const intro =
    tradeoff && r === s
      ? `Pour un emprunt de ${euro(c)} à ${percent(r)} fixe, voilà ce que changent ${z - y === 5 ? 'cinq ans' : yearsLabel(z - y)} de plus${costOnly ? ', hors assurance et frais' : ' (' + costs + ')'} 👇`
      : (tradeoff ? 'Pour emprunter ' + euro(c) + ', comparons' : 'Comparons') +
        ' deux prêts à taux fixe, ' +
        costs +
        '.'
  const text = [
    hook,
    intro,
    [a, b]
      .map(
        (x, i) =>
          'Sur ' +
          (tradeoff && r === s ? yearsLabel(i ? z : y) : labels[i]) +
          '\n• ' +
          readable(x.first, monthlyGap) +
          (base === 'balance' ? ' le premier mois' : ' par mois') +
          '\n• ' +
          readable(x.cost, gap) +
          (costOnly ? ' d’intérêts' : ' de coût total, hors capital'),
      )
      .join('\n\n'),
    tradeoff
      ? `Au bout de ${yearsLabel(y)}, dans le premier cas, vous avez fini de rembourser. Dans le second, il vous reste encore ${(z - y) * 12} mensualités.`
      : comparison +
        ' ' +
        (same(gap)
          ? 'Au bout du compte, les deux crédits coûtent autant.'
          : 'Sur toute la durée du prêt, cela représente ' + difference(gap) + '.'),
  ].join('\n\n')
  const detail = [a, b]
    .map(
      (x, i) =>
        labels[i] +
        ' • première mensualité ' +
        precise(x.first) +
        ', intérêts ' +
        precise(x.interest) +
        ', assurance ' +
        precise(x.premiums) +
        ', frais ' +
        euro(fees) +
        ', coût total hors capital ' +
        precise(x.cost),
    )
    .join('. ')
  return {
    heading: code === 'N06' ? 'Deux offres de crédit' : 'Le poids du taux',
    caption,
    note,
    method:
      method +
      ' ' +
      detail +
      '. Écarts calculés avant arrondi, mensualité initiale ' +
      differenceExact(monthlyGap) +
      ', coût total ' +
      differenceExact(gap) +
      '.',
    text,
    delta: same(gap) ? 'Même coût total' : '2ᵉ offre • ' + differenceExact(gap) + ' au total',
    columns: ['Durée et taux', monthly, cost],
    labels,
    values: rows,
    unit: '€',
  }
}
function savings(p) {
  const { cash, target, first, second, bonus, frequency, date } = p
  const monthly = Math.round(first * 100) + Math.round(second * 100),
    need = Math.round(target * 100) - Math.round(cash * 100)
  if (need <= 0) throw Error('Apport déjà réuni. Choisissez une cible supérieure pour simuler un délai.')
  if (!monthly && !bonus) throw Error('Cible inaccessible sans versement ni prime.')
  const at = (m) =>
    monthly * m +
    (bonus && m >= date ? (1 + Math.floor((m - date) / frequency)) * Math.round(bonus * 100) : 0)
  let m = 1
  while (m <= 1200 && at(m) < need) m++
  if (m > 1200) throw Error('Objectif hors de portée sur 100 ans. Augmentez les versements.')
  const alone = monthly ? Math.ceil(need / monthly) : null
  const when = (n) =>
    new Date(Date.UTC(p.startYear, p.startMonth + n - 2, 1)).toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
  const prime = bonus
    ? euro(bonus) +
      ' de prime en ' +
      when(date) +
      (frequency === 12 ? ', puis chaque année' : ', puis tous les ' + frequency + ' mois')
    : 'aucune prime'
  const text = `💰 Pour réunir ${euro(target)} d’apport à deux, combien de temps faut-il avec ${euro(cash)} de côté ?

Dès ${when(1)}, ${first === second ? 'vous mettez chacun ' + euro(first) + ' de côté' : 'vous versez ' + euro(first) + ' et votre partenaire ' + euro(second)} à chaque fin de mois, sans intérêts. ${bonus ? 'Ajoutez ' + prime + '.' : 'Vous épargnez uniquement ces versements.'}

Vous atteignez votre objectif en ${when(m)}, au bout de ${m} mois. Un mois plus tôt, vous aviez ${euro(cash + at(m - 1) / 100)}. ${bonus ? (alone ? (alone === m ? 'La prime ne raccourcit pas ce délai.' : 'Sans la prime, il aurait fallu ' + fmt(alone) + ' mois.') : 'Sans les primes, la somme de départ ne bougerait pas.') : 'À la fin du mois ' + m + ', vous avez ' + euro(cash + at(m) / 100) + '.'}`
  const dual = bonus && alone
  return {
    text,
    heading: 'Réunir ' + euro(target) + ' à deux',
    caption: euro(cash) + ' au départ • ' + euro(monthly / 100) + ' par mois',
    values: dual ? [alone, m] : [m],
    labels: dual
      ? ['Sans prime', 'Prime de ' + euro(bonus) + ' tous les ' + frequency + ' mois']
      : [
          bonus
            ? 'avec ' + euro(bonus) + ' de prime tous les ' + frequency + ' mois'
            : 'pour atteindre l’objectif',
        ],
    unit: 'mois',
    note: when(1) + ' → ' + when(m) + (bonus ? ' • 1ʳᵉ prime ' + when(date) : '') + ' • sans intérêts',
    method:
      'Premier mois où le cumul des versements et primes en fin de mois atteint la cible, calcul en centimes. ' +
      prime +
      '.',
  }
}
function pension(p) {
  const { cash: c, withdraw: w, years: a, otherYears: b, growth: g } = p
  const i = Math.expm1(Math.log1p(g / 100) / 12)
  if (!c) throw Error('Capital épuisé dès le départ.')
  const n = i === 0 ? c / w : i * c >= w ? Infinity : -Math.log1p((-i * c) / w) / Math.log1p(i)
  if (n < 1 - 1e-9) throw Error('Capital insuffisant pour un premier retrait complet.')
  const duration = Number.isFinite(n) ? Math.ceil(n - 1e-9) : null
  const payment = (y) => c / annuity(12 * y, i)
  const monthly = (y) => {
    const value = payment(y)
    const display = readable(value, payment(b) - payment(a))
    return (display === euro(value) ? '' : 'environ ') + display
  }
  const text = `Avec ${euro(c)} à la retraite, combien de temps pouvez-vous retirer ${euro(w)} par mois ?

${duration ? 'Vous tenez ' + fmt(duration) + ' mois' + (duration >= 12 ? ' (' + Math.floor(duration / 12) + (duration < 24 ? ' an' : ' ans') + (duration % 12 ? ' et ' + (duration % 12) + ' mois' : '') + ')' : '') + '. Le dernier retrait est limité au solde disponible.' : 'Dans ce scénario, les intérêts couvrent les retraits et le capital ne s’épuise pas.'}

Pour étaler les retraits sur ${yearsLabel(a)}, comptez ${monthly(a)} par mois.${a === b ? '' : ' Sur ' + yearsLabel(b) + ', vous pourriez retirer ' + monthly(b) + ' par mois.'}

On suppose un rendement annuel constant de ${percent(g)}, net de frais et d’impôts, avec des retraits en fin de mois en euros courants. Ce rendement reste hypothétique.`
  const terms = [...new Set([a, b])]
  if (terms.some((t) => round(payment(t)) === 0))
    throw Error('Retrait inférieur au centime. Réduisez la durée ou modifiez le rendement.')
  return {
    text,
    heading: euro(c) + ' pour la retraite',
    caption: 'Retrait mensuel selon la durée • taux net ' + percent(g),
    labels: [duration ? fmt(duration) + ' mois¹' : 'Capital préservé', ...terms.map(yearsLabel)],
    values: [w, ...terms.map((t) => round(payment(t)))],
    unit: '€',
    note: duration
      ? '¹ Dernier retrait ajusté • rendement hypothétique'
      : 'Hypothèse constante • net de frais et d’impôts',
    method:
      'Taux mensuel équivalent i = (1 + r)^(1/12) − 1. Retrait = capital / facteur d’annuité. Le mois d’épuisement est arrondi au supérieur.',
  }
}
function advance(p) {
  const { principal: c, years: y, nominal: r, elapsed: k, advance: v, fees } = p
  const n = 12 * y - k,
    i = r / 1200
  if (n <= 0) throw Error('Le prêt est déjà terminé.')
  const m = loan(c, r, y).payment,
    d = m * annuity(n, i)
  if (v >= round(d)) throw Error('Le versement doit être inférieur au capital restant dû de ' + euro(d) + '.')
  const next = (d - v) / annuity(n, i),
    months = Math.ceil((i ? -Math.log1p((-(d - v) * i) / m) / Math.log1p(i) : (d - v) / m) - 1e-8)
  return {
    heading: 'Rembourser ' + euro(v) + ' en avance',
    caption: euro(c) + ' sur ' + yearsLabel(y) + ' à ' + percent(r) + ' • après ' + k + ' mois',
    labels: ['Avant', 'Même durée'],
    values: [round(m), round(next)],
    unit: '€/mois',
    note: 'Hors assurance • frais à part ' + euro(fees),
    method:
      'Capital restant = mensualité × facteur d’annuité restant. Retirer le versement, puis recalculer la mensualité ou le nombre de mois, dernière échéance ajustée. Capital restant dû ' +
      euro(d) +
      ', baisse mensuelle ' +
      precise(m - next) +
      '.',
    text: `${months === n ? '🏠 Un remboursement anticipé de ' + euro(v) + ' suffit-il à gagner un mois sur votre prêt ?' : `🏠 Avec ${euro(v)} de remboursement anticipé, vous préférez alléger la mensualité de ${readable(m - next)} ou gagner ${n - months} mois ?`}

Prenons ${euro(c)} empruntés sur ${yearsLabel(y)} à ${percent(r)} fixe, sans assurance. Après ${k} mensualités, il reste ${readable(d)} à rembourser.

En gardant la date de fin, vous passez de ${readable(m, m - next)} à ${readable(next, m - next)} par mois. En gardant la mensualité, ${months === n ? 'vous réduisez la dernière échéance sans gagner de mois.' : 'vous terminez en ' + months + ' mois au lieu de ' + n + ', avec un dernier paiement ajusté.'} ${fees ? 'Les frais de ' + euro(fees) + ' sont payés à part.' : 'Ici, la banque ne facture pas de frais.'}`,
  }
}
function others(code, p) {
  const {
    price,
    deposit,
    change,
    fees,
    years,
    rent,
    annual,
    months,
    spend,
    income,
    cash,
    withdraw: w,
    r1,
    r2,
  } = p
  if (code === 'P31') {
    if (deposit > price) throw Error('L’apport dépasse le prix du bien.')
    const gain = (price * change) / 100,
      sale = price + gain,
      owed = price - deposit,
      left = deposit + gain - fees
    return {
      heading: 'Revendre juste après l’achat',
      caption: 'Prix ' + euro(price) + ' • emprunt ' + euro(owed),
      labels: ['Apport', 'Solde après vente'],
      values: [deposit, round(left)],
      unit: '€',
      note: 'Variation ' + percent(change) + ' • frais de vente ' + euro(fees),
      method: 'Solde = prix de revente − dette initiale − frais de vente.',
      text: `🏠 Vous mettez ${euro(deposit)} d’apport dans un logement à ${euro(price)}. Combien récupérez-vous si vous le revendez aussitôt ${euro(sale)} ?

${change?'Le prix a varié de '+percent(change)+'.':'Le prix n’a pas bougé.'} Il reste ${euro(owed)} à rembourser à la banque${fees?' et '+euro(fees)+' de frais de vente à payer':', sans frais de vente dans cet exemple'}.

${!same(left) && left < 0 ? 'Il manque ' + precise(left) + ' pour tout régler.' : 'Il vous reste ' + precise(left) + '.'} On suppose que le crédit n’a pas encore commencé à être remboursé, hors frais d’achat et intérêts.`,
    }
  }
  if (code === 'P66') {
    const tenant = years * 12 * rent,
      owner = annual * years + fees - (price * change) / 100
    return {
      heading: 'Louer ou acheter comptant ?',
      caption: 'Coût net • achat à ' + euro(price) + ' • revente après ' + yearsLabel(years),
      labels: ['Location', 'Achat puis revente'],
      values: [round(tenant), round(owner)],
      unit: '€',
      note: euro(rent) + '/mois • variation du prix ' + percent(change),
      method: 'Coût net = frais + dépenses annuelles cumulées − plus-value. Un coût négatif indique un gain.',
      text: `Vous savez déjà que vous allez déménager dans ${yearsLabel(years)}. Acheter comptant à ${euro(price)} ou louer à ${euro(rent)} par mois ?

Sur ${years * 12} mois, vous versez ${euro(tenant)} de loyer. Pour l’achat, supposons ${euro(fees)} de frais à l’entrée, ${euro(annual)} par an de dépenses propres au propriétaire et une variation de prix de ${percent(change)} à la revente.

${!same(owner) && owner < 0 ? 'L’achat dégage un gain net de ' + precise(owner) : 'L’achat coûte ' + precise(owner) + ', soit ' + differenceExact(owner - tenant) + ' que la location'}. On écarte les dépenses communes, les frais de sortie et le rendement du capital du locataire.`,
    }
  }
  if (code === 'P77') {
    const reserve = Math.max(0, months * (spend - income))
    return {
      focus: 2,
      heading: 'Financer ' + months + ' mois sans salaire',
      caption: euro(spend) + ' de dépenses par mois',
      labels: ['Dépenses', 'Autres rentrées', 'Réserve nécessaire'],
      values: [months * spend, months * income, reserve].map(round),
      unit: '€',
      note: 'Montants constants • sans rendement',
      method: 'Besoin = maximum entre zéro et dépenses moins revenus sur la période.',
      text: `Vous quittez votre emploi ${months} mois avant votre première pension. Avec ${euro(spend)} de dépenses mensuelles, combien faut-il avoir de côté ?

Sans rentrée d’argent, il faut ${euro(months * spend)}.${income ? ' Si vous percevez '+euro(income)+' nets par mois, '+(reserve?'le besoin tombe à '+euro(reserve):'vos revenus couvrent les dépenses')+'.':''}

On suppose des montants fixes, sans rendement ni imprévu. Reste à vérifier ce que ces mois sans cotiser changeraient pour votre retraite.`,
    }
  }
  if (code === 'P78') {
    function balance(a, b) {
      const first = cash * (1 + a / 100) - w,
        last = first * (1 + b / 100) - w
      if (first < -1e-7 || last < -1e-7)
        throw Error('Capital insuffisant pour les deux retraits dans au moins un scénario.')
      return Math.max(0, last)
    }
    const a = balance(r1, r2),
      b = balance(r2, r1)
    return {
      heading: 'L’ordre des rendements',
      caption: euro(cash) + ' au départ • retrait annuel de ' + euro(w),
      labels: [percent(r1) + ' puis ' + percent(r2), percent(r2) + ' puis ' + percent(r1)],
      values: [round(a), round(b)],
      unit: '€',
      note: 'Capital final • performances nettes fictives',
      method: 'Appliquer chaque rendement au solde puis retirer le montant annuel, deux fois.',
      text: `📈 ${percent(r1)} puis ${percent(r2)} sur deux ans. En inversant les années, retrouveriez-vous la même somme ?

Avec ${euro(cash)} au départ, l’ordre ne change rien tant que vous ne touchez pas au capital. Retirez maintenant ${euro(w)} à chaque fin d’année après la performance.

Il reste ${euro(a)} dans le premier cas et ${euro(b)} dans le second. ${same(a-b)?'Les deux soldes coïncident.':'L’ordre des années change le résultat de '+precise(a-b)+'.'} Ces rendements sont fictifs, nets de frais et d’impôts.`,
    }
  }
  const budgets = [p.low, p.mid, p.high],
    v = budgets.map((b) => round(cash / b))
  return {
    heading: 'Combien de temps avec ' + euro(cash) + ' ?',
    caption: 'Mois couverts selon les dépenses mensuelles',
    labels: budgets.map(euro),
    values: v,
    unit: 'mois',
    note: 'Sans revenus, sans frais ni intérêts',
    method: 'Réserve divisée par le budget mensuel. Durée arrondie au centième de mois.',
    text: `🛟 Votre salaire s’arrête demain. Combien de temps pouvez-vous tenir avec ${euro(cash)} disponibles ?

${budgets.map((b, i) => euro(b) + ' par mois → ' + fmt(v[i]) + ' mois').join('\n')}

On suppose un budget régulier, sans frais ni intérêts.\n\nEt si votre assurance auto tombe en une seule fois en janvier ? Pour estimer votre budget mensuel, pensez à diviser les factures annuelles par douze.`,
  }
}
export function simulate(code, raw = {}) {
  const p = inputs(code, raw)
  const result = ['N06', 'N21', 'P64'].includes(code)
    ? credit(code, p)
    : code === 'N22'
      ? savings(p)
      : code === 'N28'
        ? pension(p)
        : code === 'P65'
          ? advance(p)
          : others(code, p)
  if (result.values.flat().some((v) => Object.is(v, -0)))
    throw Error('Déficit inférieur au centime. Modifiez le scénario pour afficher un montant représentable.')
  return { ...result, parameters: p, table: result.heading }
}

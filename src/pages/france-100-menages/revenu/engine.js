function check(ok) {
  if (!ok) throw new RangeError('Vérifiez les montants, les durées et les pourcentages.')
}
function months(years) {
  check(Number.isInteger(years) && years >= 1 && years <= 100)
  return years * 12
}
function factor(rate, n) {
  return rate === 0 ? n : Math.expm1(n * Math.log1p(rate)) / rate
}
export function loan(amount, years, rate, insurance = 0, declining = false) {
  const n = months(years)
  check(amount >= 0 && rate > -100 && rate <= 100 && insurance >= 0)
  const i = rate / 1200
  const payment = amount / -factor(i, -n)
  // Actualiser les échéances restantes évite la dérive du solde sur les durées longues.
  const profile = Array.from({ length: n }, (_, month) => {
    const balance = month === 0 ? amount : -payment * factor(i, month - n)
    const charge = payment + ((declining ? balance : amount) * insurance) / 1200
    return charge
  })
  return { amount, profile, peak: Math.max(...profile), cost: profile.reduce((a, b) => a + b, 0) - amount }
}

export function project(initial, monthly, years, annual) {
  check(annual > -100 && annual <= 100)
  const i = Math.expm1(Math.log1p(annual / 100) / 12)
  const n = months(years)
  return initial * (1 + annual / 100) ** years + monthly * factor(i, n)
}

export function calculate(id, p) {
  for (const [key, x] of Object.entries(p)) {
    check(
      Number.isFinite(x) &&
        x <= 1e9 &&
        (['rate', 'growth', 'draw'].includes(key) ? x > -100 && x <= 100 : x >= 0),
    )
  }
  const minimum = (x) => {
    check(Number.isFinite(x) && x <= 1e12)
    const nearest = Math.round(x)
    const exact = Math.abs(x - nearest) <= Number.EPSILON * Math.max(1, x) * 4
    return Math.max(0, exact ? nearest : Math.ceil(x))
  }
  const income = (x) => {
    check(p.ratio > 0 && p.ratio <= 100)
    return minimum((x * 100) / p.ratio)
  }
  if (id === 'home' || id === 'car') {
    const home = id === 'home'
    const amount = p.price + (home ? p.fees : 0) - p.deposit
    check(amount >= 0 && (!home || p.insurance <= 100))
    const credit = loan(amount, p.years, p.rate, p.insurance, Boolean(p.declining))
    const burden = credit.peak + (home ? p.debt : p.policy + p.fuel + p.service)
    return { ...credit, burden, income: income(burden) }
  }
  if (id === 'capital' || id === 'retire') {
    check(p.ratio <= 100)
    const target =
      id === 'capital'
        ? p.target
        : -p.pension * factor(Math.expm1(Math.log1p(p.draw / 100) / 12), -months(p.duration))
    const base = project(p.initial, 0, p.years, p.growth)
    const unit = project(0, 1, p.years, p.growth)
    const effort = minimum((target - base) / unit)
    const achieved = project(p.initial, effort, p.years, p.growth)
    check(Number.isFinite(achieved) && achieved <= 1e15 && target <= 1e15)
    return { target, effort, achieved, income: p.ratio ? income(effort) : null }
  }
  check(['rent', 'family', 'save'].includes(id))
  const expenses = p.expenses + p.annual / 12 + p.margin + (id === 'rent' ? p.rent + p.charges : 0)
  return {
    expenses,
    income: minimum(expenses + p.saving - p.other),
    dossier: id === 'rent' && p.multiple ? minimum(p.rent * p.multiple) : null,
  }
}

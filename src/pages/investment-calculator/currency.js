import { historyInCurrency } from '../../data/history-currency.js'

// A missing last fixing must not move the horizon of the investment.
export function investmentHistory(asset, currency, start, end, fx) {
  const converted = historyInCurrency(asset, currency, start, end, fx)
  if (converted.points.at(-1)?.date !== end && converted.fxConverted) {
    throw Error(`Change incomplet en ${end}. Choisissez la devise d’origine (${asset.currency}).`)
  }
  return converted
}

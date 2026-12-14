// Quoted levels retain cents and, below 10, at least four significant digits.
// Keep the browser expectation independent of the publication formatter.
export function expectedAnniversaryQuote(value, currency) {
  const decimals = value >= 10 ? 2 : 3 - Math.floor(Math.log10(value))
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimals }).format(value)
  const unit = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency
  return `${number}\u00a0${unit}`
}

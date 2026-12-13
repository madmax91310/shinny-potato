import { date, gold, grey, red, serif, sans, white, poster } from './poster.js'

export async function renderCrisisImage(comparison) {
  if (!comparison.available) throw Error(comparison.message)
  const { asset, assetId, mode, amount, crisis, entries, endYm } = comparison
  const { canvas, text, box, line, money } = await poster(assetId, asset.label, asset.currency)
  const monthly = mode === 'dca'
  text(crisis.id === 'covid' ? 'Le krach du Covid' : 'La hausse des taux', 56, 202, 50, gold, sans, 680)
  text(money(amount) + (monthly ? ' par mois' : ' en une fois'), 56, 278, 43, white, sans, 680)
  const scale = 966 / Math.max(...entries.flatMap(({result}) => [result.finalValue, result.totalInvested]))
  const unit = ['EUR','USD'].includes(asset.currency) ? '' : ' · ' + asset.currency
  text('Capital ' + (asset.historyConvention === 'monthly-average' ? 'en ' : 'fin ') + date(endYm) + unit, 56, 369, 41, grey)
  entries.forEach(({ startYm, result }, i) => {
    const y = 438 + i * 270
    const { totalInvested, finalValue, months } = result
    const loss = finalValue < totalInvested - .005
    line(55, y, 1025)
    text(date(startYm), 55, y + 66, 47, white, serif, 458)
    text((monthly ? months.length + ' mois  ·  ' : '') + money(totalInvested) + ' versés', 56, y + 144, 36, grey, sans, 540)
    text(money(finalValue), 1021, y + (loss ? 64 : 89), 80, loss ? red : gold, serif, 482, 'right')
    if (loss) text('−' + money(totalInvested - finalValue), 1021, y + 155, 35, red, sans, 405, 'right')
    box(56, y + 211, 966, 14, '#323235', 7)
    box(56, y + 211, Math.max(finalValue, totalInvested) * scale, 14, loss ? red : gold, 7)
    box(56, y + 211, Math.min(finalValue, totalInvested) * scale, 14, grey, 7)
  })
  return canvas
}

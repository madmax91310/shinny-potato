import { investmentHistory } from './currency.js'
import { ASSETS, MONTHS_FULL } from '../../data/calculator-history.js'
import { fmtEUR, fmtPct, pct, monthsBetween, difference } from './lib.js'
import { computeComparativeSeries } from './videoExport.js'
import { monthlyHistoryMethod } from '../../lib/performance-conventions.js'

// One calculation shared by the post preview and the video export.
export function computeComparison(inputs, asset1Id, asset2Id, mode1, mode2) {
  const { amount, startYm, endYm, overrideAssetId, overridePriceRaw } = inputs
  const n = monthsBetween(startYm, endYm).length
  const total = inputs.mode === 'dca' ? amount * n : amount
  const side = (assetId, mode, override) => ({
    asset: investmentHistory(ASSETS[assetId], inputs.currency, startYm, endYm), mode, amount: mode === 'dca' ? total / n : total,
    override: Boolean(override),
    result: computeComparativeSeries(assetId, startYm, endYm, mode === 'dca' ? total / n : total, mode, override, inputs.currency),
  })
  return {
    startYm, endYm,
    sides: [
      side(asset1Id, mode1, asset1Id === overrideAssetId ? overridePriceRaw : ''),
      side(asset2Id, mode2, asset2Id === overrideAssetId ? overridePriceRaw : ''),
    ],
  }
}

const dateLabel = ym => `${MONTHS_FULL[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`

export function buildComparisonTweet(comparison) {
  const { sides, startYm, endYm } = comparison
  const lines = [
    'Vous auriez choisi lequel de ces deux scénarios ? 👀', '',
    `📅 ${dateLabel(startYm)} → ${dateLabel(endYm)}`, '',
  ]
  sides.forEach(({ asset, mode, amount, result, override }, i) => {
    const gain = result.finalValue - result.totalInvested
    lines.push(
      `${i === 0 ? '🅰️' : '🅱️'} ${asset.label}`,
      mode === 'dca' ? `${fmtEUR(amount, asset.currency)} par mois · ${fmtEUR(result.totalInvested, asset.currency)} versés au total` : `${fmtEUR(amount, asset.currency)} investis au départ, sans versement supplémentaire`,
      `💰 Capital final : ${fmtEUR(result.finalValue, asset.currency)}`,
      `${gain < 0 ? '📉 Perte' : '📈 Gain'} : ${fmtEUR(Math.abs(gain), asset.currency)} (${fmtPct(pct(result.finalValue, result.totalInvested))}${mode === 'dca' ? ' des sommes versées' : ''})`,
    )
    if (override) lines.push('Valorisation au prix final saisi manuellement.')
    if (asset.methodNote) lines.push(asset.methodNote)
    if (monthlyHistoryMethod(asset)) lines.push(monthlyHistoryMethod(asset))
    if (asset.returnNote) lines.push(asset.returnNote)
    lines.push('')
  })
  const [a, b] = sides
  if (a.asset.currency === b.asset.currency) {
    const delta = a.result.finalValue - b.result.finalValue
    lines.push(fmtEUR(a.result.finalValue, a.asset.currency) === fmtEUR(b.result.finalValue, b.asset.currency) ? '📊 Les deux placements terminent au même montant arrondi.'
      : `📊 ${difference(a.result.finalValue, b.result.finalValue, a.asset.currency)} de plus pour le placement ${delta > 0 ? 'A' : 'B'}.`)
  } else lines.push('📌 Résultats dans la devise de chaque actif, sans conversion de change : les montants finaux ne sont pas directement comparables.')
  for (const credit of new Set(sides.map(side => side.asset.sourceCredit).filter(Boolean))) lines.push('', 'Source : ' + credit)
  lines.push('', 'Simulation historique, capital non garanti.')
  return lines.join('\n')
}

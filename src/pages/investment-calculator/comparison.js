import { investmentHistory } from './currency.js'
import { ASSETS, MONTHS_FULL } from '../../data/calculator-history.js'
import { fmtEUR, fmtPct, pct, monthsBetween, difference, publicationLabel, investmentBalance, silverFuturesNote } from './lib.js'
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
  const [a, b] = sides
  const sameName = a.asset.label === b.asset.label
  const sameSupport = sameName && a.asset.isin === b.asset.isin &&
    (a.asset.originalCurrency ?? a.asset.currency) === (b.asset.originalCurrency ?? b.asset.currency)
  const label = asset => sameName && !sameSupport && asset.isin
    ? `${asset.label} (${asset.isin})`
    : publicationLabel(asset)
  const currency = a.asset.currency
  const aligned = currency === b.asset.currency
  const total = fmtEUR(a.result.totalInvested, currency)
  const same = fmtEUR(a.result.finalValue, currency) === fmtEUR(b.result.finalValue, currency)
  const delta = a.result.finalValue - b.result.finalValue
  const winner = delta > 0 ? a : b
  const winnerName = sameSupport
    ? (winner.mode === 'dca' ? 'mensuel' : 'en une fois')
    : label(winner.asset)
  const intro = !aligned ? `${a.asset.label} en ${currency} et ${b.asset.label} en ${b.asset.currency}. Que représentent ces deux montants dans une même devise ?`
    : same ? `Avec ${total} versés de chaque côté, vous auriez obtenu le même montant arrondi.`
    : `Avec le même budget de ${total}, vous auriez eu ${difference(a.result.finalValue, b.result.finalValue, currency)} de plus pour le placement ${delta > 0 ? 'A' : 'B'} · ${winnerName}.`
  const question = sameSupport && a.mode !== b.mode
    ? `${publicationLabel(a.asset)} · À budget égal, quel écart entre un versement unique et des achats mensuels ?`
    : ''
  const lines = [...(question ? [question, ''] : []), intro, '', `📅 ${dateLabel(startYm)} → ${dateLabel(endYm)}`, '']
  const notes = new Set()
  sides.forEach(({ asset, mode, amount, result, override }, i) => {
    const gain = result.finalValue - result.totalInvested
    const monthly = mode === 'dca'
    const money = n => fmtEUR(n, asset.currency)
    const n = result.months.length
    const rounded = money(Math.round(amount) * n) !== money(result.totalInvested)
    const { sign, small, label: balance } = investmentBalance(result, asset.currency)
    const gap = difference(result.finalValue, result.totalInvested, asset.currency)
    const outcome = small ? balance
      : (gain < 0 ? 'Perte' : 'Gain') + (gap.startsWith('environ ') ? ' d’' : ' de ') + gap
    const rate = pct(result.finalValue, result.totalInvested)
    const percent = Math.abs(rate) < 0.05 ? 'moins de 0,1 %' : fmtPct(rate)
    lines.push(
      `${i === 0 ? '🅰️' : '🅱️'} ${label(asset)}`,
      monthly && money(amount) === money(0)
        ? `${n} versements mensuels de moins de ${money(1)} · total de ${money(result.totalInvested)}`
        : monthly ? `${n} versement${n > 1 ? 's' : ''} mensuel${n > 1 ? 's' : ''} · ${rounded ? 'environ ' : ''}${money(amount)} par mois · total de ${money(result.totalInvested)}` : `Un seul versement de ${money(amount)} au départ`,
      `💰 Capital final : ${money(result.finalValue)}`,
      !sign ? balance + '.'
        : `${gain < 0 ? '📉' : '📈'} ${outcome} (${percent}${monthly ? ' des sommes versées' : ''})`,
    )
    if (override) lines.push('Valorisation au prix final saisi manuellement.')
    lines.push('')
    const redundant = asset.returnNote === 'Indice de prix : dividendes non réinvestis.' &&
      asset.methodNote?.includes('dividendes non réinvestis')
    const method = [asset.methodNote, monthlyHistoryMethod(asset), !redundant && asset.returnNote].filter(Boolean)
      .map(note => note.replace(/^conversion /, 'Conversion ').replace(/\. · conversion /, '. Conversion '))
    if (asset.historyConvention === 'futures-price') method.unshift(silverFuturesNote)
    if (asset.historyConvention === 'spot-close') method.unshift('Au comptant, clôtures mensuelles UTC. Hors frais et fiscalité.')
    if (asset.historyConvention === 'monthly-average') method.unshift('Prix moyens mensuels. Hors frais et fiscalité.')
    const detail = method.map(note => /[.!?]$/.test(note) ? note : note + '.').join(' ')
    if (detail) notes.add(detail.startsWith(asset.label) ? detail : `${asset.label} · ${detail}`)
  })
  if (!aligned) lines.push('Sans conversion de change, ces montants ne sont pas directement comparables.', '')
  lines.push(...notes)
  for (const credit of new Set(sides.map(side => side.asset.sourceCredit).filter(Boolean))) lines.push('', credit.startsWith('Source') ? credit : 'Source : ' + credit)
  lines.push('', 'Simulation historique, capital non garanti.')
  return lines.join('\n')
}

import { requireHistoryWindow } from '../../data/history-window-quality.js'
import { LIVRET_A, INFLATION } from '../../data/history-parameters.js'
import { investmentHistory } from './currency.js'
import { monthlyCurrencyFactor } from '../../data/history-currency.js'
import { fmtEUR, fmtPct } from '../../lib/format-currency.js'
import { monthlyHistoryMethod, currencyWord } from '../../lib/performance-conventions.js'
export { fmtEUR, fmtPct } from '../../lib/format-currency.js'
import { INFLATION_MONTHLY } from '../../data/inflation-monthly.js'
// Logique de calcul partagée avec Tweet Midi.
import { ASSETS, LATEST_YM, MONTHS_FULL, SPARSE_MONTHLY_DATA_IDS, INCONSISTENT_MONTHLY_DATA_IDS, getAssetMinDate } from '../../data/calculator-history.js'

import { ymIndex,monthsBetween,clampYm,computeAssetSeries,sparseAssetSeries,computeBenchmarkSeries,computeCustomSeries,pct,applyPriceOverride } from '../../lib/investment-series.js'
export { ymIndex,indexToYm,monthsBetween,clampYm,interpolatePrice,computeAssetSeries,sparseAssetSeries,computeBenchmarkSeries,computeLivretSeries,computeCustomSeries,currencySymbol,pct,applyPriceOverride } from '../../lib/investment-series.js'
export function indexAnchorPoints(assetId, endYm) {
  return ASSETS[assetId].points.filter((point) => point.date.endsWith('-12') || point.date === endYm)
}

export function derive(state) {
  const inputs = [state.amountRaw, ...(state.assetId === 'custom' ? [state.customStart, state.customEnd] : [state.overridePriceRaw])]
  if (inputs.some(raw => raw !== '' && raw !== undefined && (!Number.isFinite(Number(raw)) || Number(raw) <= 0))) {
    throw Error('Montant ou prix invalide : saisis un nombre fini supérieur à 0.')
  }
  if(ASSETS[state.assetId]?.allowPriceOverride===false && state.overridePriceRaw) throw Error('Un prix de part ne peut pas revaloriser cette série en unités de performance.')
  if(state.assetId!=='custom' && ASSETS[state.assetId]?.historyPending) throw Error('Charger l’historique avant le calcul')
  const amount = parseFloat(state.amountRaw) || 0
  const isCustom = state.assetId === 'custom'
  const effectiveMode = isCustom || INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId) ? 'lump' : state.mode
  const requestedStart = clampYm(state.startYear + '-' + (state.startMonth < 10 ? '0' + state.startMonth : state.startMonth), LATEST_YM)
  const minimum = isCustom ? null : getAssetMinDate(state.assetId)
  // The engine also honours the verified floor, including when called outside the form.
  const startYm = minimum && ymIndex(requestedStart) < ymIndex(minimum) ? minimum : requestedStart
  // Sans prix saisi, on s'arrête au dernier mois réellement renseigné pour cet actif.
  // Sinon le DCA achète des mois supplémentaires au dernier prix, sans donnée de marché.
  const requestedEnd = isCustom ? null : ASSETS[state.assetId].points.at(-1).date
  const asset = isCustom ? null : investmentHistory(ASSETS[state.assetId], state.currency, startYm, requestedEnd)
  const lastAssetYm = isCustom ? clampYm(Object.keys(INFLATION_MONTHLY).sort().at(-1), LATEST_YM) : asset.points.at(-1).date
  // Le prix facultatif revalorise les parts au terme de cette série, sans inventer
  // de nouveaux versements mensuels entre la dernière clôture et la saisie.
  const endYm = clampYm(lastAssetYm, LATEST_YM)
  const safeStartYm = ymIndex(startYm) > ymIndex(endYm) ? endYm : startYm

  if (!isCustom) requireHistoryWindow(ASSETS[state.assetId], safeStartYm, endYm, { contiguous: !INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId) && !SPARSE_MONTHLY_DATA_IDS.has(state.assetId) })

  let result = isCustom
    ? computeCustomSeries(safeStartYm, endYm, amount, state.customStart, state.customEnd)
    : INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId)
      ? sparseAssetSeries(asset.points.filter(p => p.date.endsWith('-12') || p.date === endYm), safeStartYm, endYm, amount)
      : computeAssetSeries(asset.points, safeStartYm, endYm, amount, effectiveMode)

  if (!isCustom) {
    const override = state.overridePriceRaw && asset.fxConverted ? String(Number(state.overridePriceRaw) * monthlyCurrencyFactor(endYm, ASSETS[state.assetId].currency, asset.currency)) : state.overridePriceRaw
    result = applyPriceOverride(result, asset.points, override, endYm)
  }

  const compareEuro = isCustom || asset.currency === 'EUR'
  const livretComplete = monthsBetween(safeStartYm, endYm).slice(1)
    .every(month => Object.keys(LIVRET_A).some(since => since <= month))
  const savings = compareEuro && livretComplete && !isCustom && !state.overridePriceRaw && asset?.historyConvention !== 'monthly-average' ? computeBenchmarkSeries(LIVRET_A, safeStartYm, endYm, amount, effectiveMode) : null
  // Deposits are capped, accrued interest is not. Only credited interest
  // (through the preceding December) counts against the next deposit.
  const livretA = savings && savings.months.every((month, i) => {
    if (i && effectiveMode !== 'dca') return true
    const december = savings.months.indexOf((Number(month.slice(0, 4)) - 1) + '-12')
    const interest = december < 0 ? 0 : savings.series[december] - savings.invested[december]
    return savings.invested[i] + interest <= 22950 + 1e-8
  }) ? savings : null
  // Market month-ends can arrive before INSEE. Keep the market result available
  // and omit a benchmark whose full period has not yet been published.
  const inflationComplete = monthsBetween(safeStartYm, endYm).slice(1)
    .every(month => month < '2017-01' ? Number.isFinite(INFLATION[Number(month.slice(0,4))]) : INFLATION_MONTHLY[month] !== undefined)
  const inflation = compareEuro && inflationComplete ? computeBenchmarkSeries(INFLATION, safeStartYm, endYm, amount, effectiveMode) : null

  if ([result, livretA, inflation].filter(Boolean).some(value =>
    ![value.finalValue, value.totalInvested, ...value.series, ...value.invested].every(Number.isFinite))) {
    throw Error('Ces valeurs dépassent la capacité de calcul. Réduis le montant ou les prix saisis.')
  }
  return { asset, currency: asset?.currency ?? 'EUR', amount, isCustom, effectiveMode, startYm: safeStartYm, endYm, result, livretA, inflation }
}

const month = ym => MONTHS_FULL[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4)

export function publicationNote(asset, id, withLivret = false) {
  const native = ASSETS[id] ?? asset
  const credit = native.sourceCredit
  const method = asset.historyConvention === 'index-gross' ? 'Indice avec dividendes bruts réinvestis, hors frais et fiscalité.'
    : asset.historyConvention === 'index-net' || native.methodNote?.includes('dividendes nets réinvestis') ? 'Indice avec dividendes nets réinvestis, hors frais et fiscalité.'
    : id === 'bitcoin' ? 'Bitcoin au comptant, clôtures mensuelles UTC, hors frais et fiscalité.'
    : id === 'silver' ? 'Futures COMEX continus, hors frais et renouvellement des contrats. Ce calcul ne représente pas un placement réel en argent.'
    : monthlyHistoryMethod(native) || (native.methodNote && asset.methodNote?.split(' · conversion')[0]) || native.returnNote || 'Hors frais et fiscalité.'
  return [
    `Simulation en ${currencyWord(asset.currency)}.`,
    asset.historyConvention === 'monthly-average' && 'Calcul sur les moyennes mensuelles de prix.',
    method,
    asset.fxConverted && 'Change BCE, sans couverture.',
    'Capital non garanti.',
    withLivret && 'Livret A indicatif, intérêts courus inclus.',
    credit && credit !== 'BCE' && (credit.startsWith('Source') ? credit : 'Source : ' + credit),
  ].filter(Boolean).join(' ')
}

export function subject(asset) {
  return asset.label.replace(/^Indice /, 'le ').replace(/^Bitcoin$/, 'le bitcoin')
    .replace(/^Or \(once, moyenne mensuelle\)$/, 'l’or')
}

// Subtract before rounding. Warn readers if rounded amounts differ by one unit.
export function difference(a, b, currency) {
  const raw = a - b
  const approximate = Math.round(Math.abs(raw)) !== Math.abs(Math.round(a) - Math.round(b))
  return (approximate ? 'environ ' : '') + fmtEUR(Math.abs(raw), currency)
}

export function buildTweetText(state, d) {
  const { result: r, startYm, endYm, livretA, isCustom } = d
  const asset = isCustom ? null : d.asset ?? ASSETS[state.assetId]
  const currency = asset?.currency ?? 'EUR'
  const money = n => fmtEUR(n, currency)
  const amount = money(d.amount), total = money(r.totalInvested), final = money(r.finalValue)
  const start = month(startYm), end = month(endYm)
  const since = (/^[ao]/.test(start) ? 'd’' : 'de ') + start
  if (isCustom) return `Avec les deux prix saisis, vos ${total} seraient devenus ${final}.\n\n${state.customLabel || 'Placement personnalisé'} · ${start} → ${end}\n\nSimulation sans historique de marché, hors frais et fiscalité.`

  const gain = r.finalValue - r.totalInvested
  const monthly = d.effectiveMode === 'dca'
  const average = asset.historyConvention === 'monthly-average'
  const closing = average ? 'en' : 'fin'
  const name = subject(asset)
  const label = asset.label.replace(/^Indice /, '')
  const lines = []
  const series = r.series ?? []
  const complete = r.months?.length === series.length && !state.overridePriceRaw && series.length > 1 &&
    asset.points.filter(p => p.date >= startYm && p.date <= endYm).length === series.length
  const peak = complete ? series.indexOf(Math.max(...series)) : -1
  const early = monthly && complete && !average && gain > 0
    ? series.slice(0, Math.min(12, series.length - 1)).reduce((low, v, i) =>
      v < r.invested[i] * 0.95 && (low < 0 || v / r.invested[i] < series[low] / r.invested[low]) ? i : low, -1) : -1
  const count = r.months?.length
  const deposit = `Un seul versement de ${amount} ${average ? 'au cours moyen' : 'à la clôture'} ${since}.`
  const payments = !count && !average ? `Versements mensuels en fin de mois, ${since} à ${end}, soit ${total}.`
    : `${amount} par mois ${since} à ${end}, soit ${count} versement${count > 1 ? 's' : ''}${average ? '' : ' en fin de mois'} et ${total} au total.`
  const loss = gain < 0 && money(r.finalValue) !== total
  const gap = difference(r.finalValue, r.totalInvested, currency)
  const endLabel = (average ? 'En ' : 'Fin ') + end
  if (state.overridePriceRaw) {
    lines.push(`Au prix final saisi, votre capital sur ${name} serait de ${final} en ${end}.`, monthly ? payments : deposit)
  } else if (monthly) {
    if (early >= 0) {
      lines.push(`Fin ${month(r.months[early])}, vous aviez versé ${money(r.invested[early])} sur ${name}. Il vous restait ${money(series[early])}. 🫠`)
      if (r.months[early] === '2020-03' && r.months[early + 1] === '2020-04') {
        lines.push(`En plein confinement, vous auriez remis ${amount} en avril ?`)
      }
    } else if (loss) {
      lines.push(`${total} versés sur ${name}.${livretA ? '' : ' ' + endLabel + ', il vous restait ' + final + '.'}`)
    } else if (livretA && Math.abs(r.finalValue - livretA.finalValue) >= 1) {
      lines.push(`Vous auriez choisi le Livret A ou ${name} pour placer ${amount} par mois ?`)
    } else lines.push(`${amount} par mois sur ${name}, ça représente combien au bout de ${count ?? series.length} mois ?`)
    lines.push(payments)
    if (livretA) {
      lines.push(`${endLabel} 👇\n\n${loss ? '📉' : '📈'} ${label} → ${final}\n🏦 Livret A → ${money(livretA.finalValue)}`)
      if (final !== money(livretA.finalValue)) lines.push(`Soit ${difference(r.finalValue, livretA.finalValue, currency)} d’écart pour les mêmes versements.`)
    } else if (!loss) lines.push(`${endLabel}, vous auriez eu ${final}.`)
  } else if (loss) {
    const duration = ymIndex(endYm) - ymIndex(startYm)
    lines.push(`Un seul versement de ${amount} ${state.assetId === 'bitcoin' ? 'en bitcoin' : 'sur ' + name} ${average ? 'au cours moyen' : 'à la clôture'} ${since}.`,
      `${endLabel}, il vous restait ${final}.`,
      `En ${duration} mois, vous auriez perdu ${gap}.`)
  } else if (peak > 0 && series[peak] > r.finalValue * 1.1) {
    lines.push(`Vos ${amount} sur ${name} valaient ${money(series[peak])} en ${month(r.months[peak])}.`,
      `${endLabel}, il vous restait ${final}. Ça fait ${difference(series[peak], r.finalValue, currency)} de moins depuis le sommet mensuel de cette simulation.`,
      `Vous auriez vendu à quel moment ?`)
  } else if (total === final) {
    lines.push(`Un seul versement de ${total} sur ${name} ${average ? 'au cours moyen' : 'à la clôture'} ${since}. ${endLabel}, vous auriez eu ${final}, à l’unité près.`)
  } else {
    lines.push(`Un seul versement de ${total} sur ${name} ${average ? 'au cours moyen' : 'à la clôture'} ${since}.

${endLabel}, vous auriez eu ${final}.`,
      `Soit un gain de ${gap}.`)
  }
  if (!monthly && !state.overridePriceRaw && peak > 0 && !loss && series[peak] > r.finalValue * 1.1) lines.push(deposit)
  if (loss && (monthly || state.overridePriceRaw)) lines.push(`La perte représente ${fmtPct(pct(r.finalValue, r.totalInvested)).slice(1)} ${monthly ? 'des versements cumulés' : 'de votre mise'}.`)
  lines.push(publicationNote(asset, state.assetId, livretA && monthly))
  return lines.join('\n\n')
}

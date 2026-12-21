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

export const silverFuturesNote = 'Futures COMEX continus, hors frais et renouvellement des contrats. Ce calcul ne représente pas un placement réel en argent.'

export function publicationNote(asset, id, withLivret = false) {
  const native = ASSETS[id] ?? asset
  const credit = native.sourceCredit
  const method = asset.historyConvention === 'index-gross' ? 'Indice avec dividendes bruts réinvestis, hors frais et fiscalité.'
    : asset.historyConvention === 'index-net' || native.methodNote?.includes('dividendes nets réinvestis') ? 'Indice avec dividendes nets réinvestis, hors frais et fiscalité.'
    : id === 'bitcoin' ? 'Bitcoin au comptant, clôtures mensuelles UTC, hors frais et fiscalité.'
    : id === 'silver' ? silverFuturesNote
    : monthlyHistoryMethod(native) || (native.methodNote && asset.methodNote?.split(' · conversion')[0]) || native.returnNote || 'Hors frais et fiscalité.'
  return [
    `Simulation en ${currencyWord(asset.currency)}.`,
    asset.historyConvention === 'monthly-average' && 'Calcul sur les moyennes mensuelles de prix.',
    method,
    asset.fxConverted && (native.currency === 'TWD' ? 'Change H.10 et BCE, sans couverture.' : 'Change BCE, sans couverture.'),
    'Capital non garanti.',
    withLivret && 'Livret A indicatif, intérêts courus inclus.',
    credit && credit !== 'BCE' && (credit.startsWith('Source') ? credit : 'Source : ' + credit),
  ].filter(Boolean).join(' ')
}

// Les métadonnées sont disponibles avant le chargement des historiques.
export function publicationLabel(asset) {
  const ambiguous = asset.isin && Object.values(ASSETS).some(other =>
    other.label === asset.label && other.isin && other.isin !== asset.isin)
  return ambiguous ? `${asset.label} (${asset.isin})` : asset.label
}

export function subject(asset) {
  return publicationLabel(asset)
    .replace(/^(?=CAC 40$|S&P 500$|MSCI |FTSE All-World |Russell 2000$|Nasdaq-100$)/, 'le ')
    .replace(/^Indice /, 'le ').replace(/^Bitcoin$/, 'le bitcoin')
    .replace(/^ETF /, 'l’ETF ').replace(/^Monétaire euro /, 'le fonds monétaire en euros ')
    .replace(/^Argent \(/, 'l’argent (')
    .replace(/^Or \(once, moyenne mensuelle\)$/, 'l’or')
}

// Subtract before rounding. Warn readers if rounded amounts differ by one unit.
export function difference(a, b, currency) {
  const raw = a - b
  if (raw !== 0 && Math.abs(raw) < 0.5) return 'moins de ' + fmtEUR(1, currency)
  const approximate = Math.round(Math.abs(raw)) !== Math.abs(Math.round(a) - Math.round(b))
  return (approximate ? 'environ ' : '') + fmtEUR(Math.abs(raw), currency)
}

// Keep the existing tolerance for floating-point noise before formatting money.
export function investmentBalance(result, currency) {
  const { finalValue, totalInvested } = result ?? {}
  if (![finalValue, totalInvested].every(Number.isFinite)) {
    return { sign: null, label: 'Bilan indisponible' }
  }
  const gap = finalValue - totalInvested
  const magnitude = Math.abs(gap)
  if (magnitude <= Number.EPSILON * Math.max(finalValue, totalInvested) * 4) {
    return { sign: 0, label: 'Ni gain ni perte' }
  }
  const sign = Math.sign(gap)
  const small = magnitude < 1
  const prefix = small
    ? sign < 0 ? 'Perte inférieure à ' : 'Gain inférieur à '
    : sign < 0 ? 'Perte de ' : 'Gain de '
  return { sign, small, label: prefix + fmtEUR(small ? 1 : magnitude, currency) }
}

export function investmentVariation(rate, sign = Math.sign(rate)) {
  if (sign === null || !Number.isFinite(rate)) return 'Variation indisponible'
  if (!sign) return '0,0 %'
  if (Math.abs(rate) < 0.05) return (sign < 0 ? 'Baisse' : 'Hausse') + ' < 0,1 %'
  return fmtPct(rate)
}

export function balanceText(result, currency) {
  const { sign, small, label } = investmentBalance(result, currency)
  if (!sign || small) return label
  return difference(result.finalValue, result.totalInvested, currency) + (sign > 0 ? ' de gain' : ' de perte')
}

export function buildTweetText(state, d) {
  const { result: r, startYm, endYm, livretA, isCustom } = d
  const asset = isCustom ? null : d.asset ?? ASSETS[state.assetId]
  const currency = asset?.currency ?? 'EUR'
  const money = n => fmtEUR(n, currency)
  const amount = money(d.amount), total = money(r.totalInvested), final = money(r.finalValue)
  const start = month(startYm), end = month(endYm)
  const since = (/^[ao]/.test(start) ? 'd’' : 'de ') + start
  if (isCustom) return `Avec les deux prix saisis, un versement unique de ${total} en ${start} aurait valu ${final} en ${end}.\n\n${state.customLabel || 'Placement personnalisé'} · ${balanceText(r, currency)}\n\nSimulation en euros, sans historique de marché, hors frais et fiscalité. Capital non garanti.`

  const gain = r.finalValue - r.totalInvested
  const monthly = d.effectiveMode === 'dca'
  const average = asset.historyConvention === 'monthly-average'
  const name = subject(asset)
  const label = asset.label.replace(/^Indice /, '')
  const lines = []
  const series = r.series ?? []
  const count = r.months?.length
  const complete = count === series.length && !state.overridePriceRaw && series.length > 1 &&
    asset.points.filter(p => p.date >= startYm && p.date <= endYm).length === series.length
  const peak = complete ? series.indexOf(Math.max(...series)) : -1
  // Only describe an observed balance, with the contributions known at that date.
  const early = monthly && complete && !average && gain > 0 && r.invested?.length === count
    ? series.slice(0, Math.min(12, count - 1)).reduce((low, v, i) =>
      v < r.invested[i] * 0.95 && money(v) !== money(r.invested[i]) &&
      (low < 0 || v / r.invested[i] < series[low] / r.invested[low]) ? i : low, -1) : -1
  const deposit = `Un seul versement de ${amount} ${average ? 'au cours moyen' : 'à la clôture'} ${since}.`
  const payments = count === 1 && startYm === endYm
    ? `Avec ${amount} par mois, cela fait 1 versement${average ? ' au cours moyen du mois' : ' en fin de mois'} en ${start}.`
    : !count && !average ? `Versements mensuels en fin de mois, ${since} à ${end}, soit ${total}.`
    : `${amount} par mois ${since} à ${end}, soit ${count} versement${count > 1 ? 's' : ''}${average ? '' : ' en fin de mois'} pour un total de ${total}.`
  const { sign, small } = investmentBalance(r, currency)
  const loss = sign < 0 && !small
  const balance = balanceText(r, currency)
  const gap = difference(r.finalValue, r.totalInvested, currency)
  const endLabel = (average ? 'En ' : 'Fin ') + end
  const when = (average ? 'en ' : 'fin ') + end
  const bitcoin = state.assetId === 'bitcoin'
  if (state.overridePriceRaw) {
    lines.push(`Au prix final saisi pour ${name}, votre placement vaudrait ${final}.`, monthly ? payments : deposit + ' Valorisation en ' + end + '.')
  } else if (monthly) {
    const savings = livretA && money(livretA.finalValue)
    if (early >= 0) {
      const next = month(r.months[early + 1])
      lines.push(`${state.assetId === 'msciWorld' ? '🌍 ' : ''}Fin ${month(r.months[early])}, après ${money(r.invested[early])} de versements sur ${name}, votre placement aurait valu ${money(series[early])}.`,
        `En ${next}, vous auriez remis ${amount} ?`,
        `Avec ${amount} par mois ${since} à ${end}, vous auriez versé ${total}.`)
    } else if (savings && final !== savings) {
      const ahead = r.finalValue > livretA.finalValue
      lines.push(`${endLabel}, vous auriez eu ${difference(r.finalValue, livretA.finalValue, currency)} de ${ahead ? 'plus' : 'moins'} sur ${name} que sur le Livret A.`, payments)
    } else {
      lines.push(`${endLabel}, vous auriez eu ${final} sur ${name}${final === total ? ', soit votre mise à l’unité près' : ''}.`, payments)
    }
    if (livretA) {
      const trend = sign === 0 ? '⚖️' : gain < 0 ? '📉' : '📈'
      lines.push(`${trend} ${label} → ${final}\n🏦 Livret A → ${savings}`)
      if (early >= 0 && final !== savings) {
        const winner = r.finalValue > livretA.finalValue ? name : 'le Livret A'
        lines.push(`Soit ${difference(r.finalValue, livretA.finalValue, currency)} de plus sur ${winner} pour les mêmes versements.`)
      } else if (final === savings) lines.push('Les deux montants se rejoignent à l’unité près.')
    } else if (early >= 0) lines.push(`${endLabel}, votre capital aurait atteint ${final}.`)
  } else {
    const placement = bitcoin ? 'en bitcoin' : 'sur ' + name
    const purchase = average ? 'au cours moyen ' + since : 'fin ' + start
    if (loss) {
      const duration = ymIndex(endYm) - ymIndex(startYm)
      lines.push(`Si vous aviez placé ${amount} ${placement} ${purchase}, il vous serait resté ${final} ${when}.`,
        `Sur ${duration} mois, vous auriez perdu ${gap}.`)
    } else if (final === total) {
      lines.push(`${endLabel}, vous auriez eu l’équivalent de votre mise de ${total} sur ${name}, à l’unité près.${count === 1 ? ' L’achat et la valorisation tombent le même mois.' : ''}`)
    } else {
      lines.push(bitcoin ? `₿ Si vous aviez acheté pour ${amount} de bitcoin ${purchase}, vous auriez eu ${final} ${when}.`
        : `Votre placement de ${amount} sur ${name} ${purchase} aurait valu ${final} ${when}.`)
      if (peak > 0 && series[peak] > r.finalValue * 1.1 && money(series[peak]) !== final) {
        lines.push(`En ${month(r.months[peak])}, votre placement aurait valu ${money(series[peak])}. C’est ${difference(series[peak], r.finalValue, currency)} de plus qu’à la fin de la simulation.`)
        if (bitcoin) lines.push('À quel moment auriez-vous envisagé de vendre une partie de vos bitcoins ?')
      }
    }
  }
  if (monthly || state.overridePriceRaw || !loss) {
    if (!sign || small) {
      lines.push(balance + '.')
    } else {
      const prefix = state.overridePriceRaw ? 'Bilan au prix saisi ·' : monthly ? 'Une fois les versements déduits, vous auriez eu' : 'Cela représente'
      const position = lines.at(-1)?.endsWith('?') ? lines.length - 1 : lines.length
      lines.splice(position, 0, prefix + ' ' + balance + '.')
    }
  }
  if (sign < 0 && (monthly || state.overridePriceRaw)) {
    const rate = Math.abs(pct(r.finalValue, r.totalInvested))
    const percent = rate < 0.05 ? 'moins de 0,1 %' : fmtPct(rate).slice(1)
    lines.push(`La perte représente ${percent} ${monthly ? 'des versements cumulés' : 'de votre mise'}.`)
  }
  let timing = ''
  if (!monthly && !state.overridePriceRaw) timing = `Un seul versement ${average ? 'au cours moyen' : 'à la clôture'} ${since}.`
  if (early >= 0) timing = `${count} versements en fin de mois.`
  lines.push([timing, publicationNote(asset, state.assetId, livretA && monthly)].filter(Boolean).join(' '))
  return lines.join('\n\n')
}

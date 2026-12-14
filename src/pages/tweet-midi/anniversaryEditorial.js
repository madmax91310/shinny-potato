import { fmtPct } from '../../lib/format-currency.js'

function duration(years) {
  return years === 1 ? 'un an' : `${years} ans`
}

function level(asset, value) {
  const unit = asset.priceUnit === 'points' ? 'points' : ({ EUR: '€', USD: '$' }[asset.currency] ?? asset.currency)
  const digits = Math.max(2, 3 - Math.floor(Math.log10(value)))
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: Math.min(20, digits) })} ${unit}`
}

function endpoint(observation) {
  return observation?.manual ? 'Aujourd’hui (saisie manuelle)' : observation?.label
}

export function anniversaryResult(gain, ratio) {
  if (Math.abs(gain) < 0.05) return 'Stable à 0,1 % près'
  const trend = gain > 0 ? '📈' : '📉'
  const change = fmtPct(gain).replace(/^-/, '−')
  if (ratio == null || (ratio !== 2 && ratio < 3)) return `${trend} ${change}`
  const factor = ratio.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  return `${trend} ${change} (${Number.isInteger(ratio) ? '' : 'environ '}× ${factor})`
}

// Certaines actions utilisent une courbe ascendante comme icône permanente.
function icon(asset) {
  return ['📈', '📉'].includes(asset.icon) ? '📊' : asset.icon
}

function subject(asset) {
  if (asset.priceUnit === 'points') {
    return asset.tweetPhrase === asset.label ? `l’indice ${asset.label}` : asset.tweetPhrase.replace("'", '’')
  }
  if (asset.id === 'or') return 'l’once d’or (moyenne mensuelle)'
  if (asset.id === 'silver') return 'l’once d’argent (futures COMEX)'
  if (['bitcoin', 'ethereum'].includes(asset.id)) return asset.tweetPhrase.replace("'", '’')
  if (/^(l’ETF|un ETF)/.test(asset.tweetPhrase)) return `une part du fonds ${asset.label}`
  if (asset.tweetPhrase.startsWith('l’ET')) return `le titre ${asset.label}`
  return `l’action ${asset.label}`
}

export function anniversaryText(asset, years, date, hist, observation, gain) {
  const verb = asset.priceUnit === 'points' ? 'était à' : 'valait'
  return [
    `${icon(asset)} Il y a ${duration(years)}, en ${date}, ${subject(asset)} ${verb} ${level(asset, hist)}.`,
    ...(asset.anniversaryVariant ? [asset.anniversaryVariant] : []),
    '',
    ...(observation ? [
      `${endpoint(observation)} : ${level(asset, observation.value)}`,
      anniversaryResult(gain, observation.value / hist),
    ] : ['Niveau de comparaison à saisir.']),
    ...(asset.sourceCredit ? ['', asset.sourceCredit] : []),
  ].join('\n')
}

export function anniversaryComparisonText(years, date, rows, note) {
  const [a, b] = rows
  const both = a.observation && b.observation
  const shared = both && a.observation.asOf === b.observation.asOf && endpoint(a.observation) === endpoint(b.observation)
  const approx = rows.some(({ observation }) => observation?.asOf && observation.asOf.slice(5, 7) !== date.month)
  const lines = [
    `⚖️ ${a.asset.label} et ${b.asset.label} sur ${approx ? 'environ ' : ''}${duration(years)}`,
    shared ? `${date.label[0].toUpperCase() + date.label.slice(1)} → ${endpoint(a.observation)}` : `Départ en ${date.label}`,
  ]
  const ordered = both && !note && b.gain > a.gain ? [b, a] : rows
  for (const { asset, observation, hist, gain } of ordered) {
    lines.push('', `${icon(asset)} ${asset.label}`)
    if (asset.anniversaryVariant) lines.push(asset.anniversaryVariant)
    const start = level(asset, hist)
    if (!observation) {
      lines.push(`${start} → niveau à saisir`)
      continue
    }
    const end = level(asset, observation.value)
    lines.push(shared ? `${start} → ${end}` : `${start}\n${endpoint(observation)} : ${end}`, anniversaryResult(gain))
  }
  if (note) lines.push('', `📌 ${note}`)
  else if (both) {
    const gap = Math.abs(a.gain - b.gain)
    const value = gap.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    lines.push('', `Écart : ${value} ${gap < 2 ? 'point' : 'points'} de pourcentage.`)
  }
  for (const credit of new Set(rows.map(row => row.asset.sourceCredit).filter(Boolean))) lines.push('', credit)
  return lines.join('\n')
}

// A percentage gap is meaningful only with the same currency, endpoint and income convention.
export function anniversaryComparisonNote(assetA, assetB, obsA, obsB) {
  const notes = [];
  if (assetA.currency !== assetB.currency) notes.push('Devises différentes, sans conversion de change.');
  if (!(obsA?.manual && obsB?.manual) && (obsA?.manual || obsB?.manual || obsA?.asOf !== obsB?.asOf)) {
    notes.push('Dates de valorisation différentes.');
  }
  const basis = asset => /nets réinvestis/.test(asset.anniversaryVariant ?? '') ? 'net'
    : /bruts réinvestis/.test(asset.anniversaryVariant ?? '') ? 'gross' : 'price';
  if (basis(assetA) !== basis(assetB)) notes.push('Traitement des dividendes différent.');
  return notes.join(' ');
}

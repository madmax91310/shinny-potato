import { attribution } from './credits.js'
import { sources } from './lib.js'
import policy from '../../data/freshness-policy.json' with { type: 'json' }
const rules = policy.franceCartes
export function late(key, checked, now) {
  if (!rules.months[key]) return false
  const d = new Date(now)
  return rules.months[key].some((m) => {
    const t = Date.UTC(d.getUTCFullYear(), m - 1, rules.day)
    const last =
      t > now ? Date.UTC(d.getUTCFullYear() - 1, m - 1, rules.day) : t
    return last > Date.parse(checked) && now - last > 7 * 86400000
  })
}
export function validate(key, source, record, now) {
  const base = sources[key]
  if (
    !attribution(key, source) ||
    source.rules !== base.rules ||
    source.year < base.year ||
    (key === 'chomage' && (
      source.year * 4 + source.quarter < base.year * 4 + base.quarter ||
      Date.UTC(source.year, source.quarter * 3, 1) > Date.parse(source.published)
    )) ||
    !Number.isInteger(source.year) ||
    source.year >=
      new Date(now).getUTCFullYear() + (key === 'chomage' ? 1 : 0) +
        (key === 'loyer' && new Date(now).getUTCMonth() >= 9 ? 1 : 0) ||
    !/^[a-f0-9]{64}$/.test(source.sha256) ||
    record.sha256 !== source.sha256 ||
    !(
      Date.parse(source.fetched) <= Date.parse(record.checked) &&
      Date.parse(record.checked) <= now
    ) ||
    new URL(source.url).origin !== new URL(base.url).origin ||
    Object.keys(source.data).length !== Object.keys(base.data).length
  )
    throw Error('Métadonnées invalides')
  for (const code of Object.keys(base.data)) {
    const r = source.data[code]
    if (key === 'evolution') {
      const first = source.series[source.year - 5].data[code],
        last = source.series[source.year].data[code]
      for (const [price, n, ref] of [
        [r.before, r.n0, first],
        [r.after, r.n1, last],
      ]) {
        if (
          !Number.isInteger(n) ||
          n < 0 ||
          ref.n !== n ||
          ref.median !== price ||
          (n < 50 ? price !== null : !(price > 0 && Number.isFinite(price)))
        )
          throw Error('Périodes DVF incompatibles')
      }
    } else if (key === 'dvf') {
      for (const type of ['Appartement', 'Maison']) {
        const { n, median } = r[type]
        if (
          !Number.isInteger(n) ||
          n < 0 ||
          (n < 50 ? median !== null : !(Number.isFinite(median) && median > 0))
        )
          throw Error('Médiane incohérente')
      }
    } else {
      for (const k of Object.keys(base.data[code]))
        if (!Number.isFinite(r[k]) || r[k] < 0)
          throw Error('Indicateur invalide')
      if (
        (key === 'chomage' && (r.rate > 100 || Object.keys(r).length !== 1)) ||
        (key === 'owners' &&
          (!(r._T > r['100'] && r['100'] > 0) ||
            Math.abs(
              r['100'] + r['211'] + r['212_222'] + r['221'] + r['300'] - r._T,
            ) > 0.01)) ||
        (key === 'decile' &&
          (!(r.median > 0) || r.annual < r.median || r.annual > 250000)) ||
        (key === 'loyer' &&
          (!(r.total > 0) ||
            r.used < 0.9 * r.total ||
            r.used > r.total + 0.001 ||
            r.fragile > r.used + 0.001 ||
            r.pooled > r.used + 0.001 ||
            !(r.amount / r.used > 0 && r.amount / r.used < 250))) ||
        (key === 'insee' && (!r.total || r.small > r.total)) ||
        (key === 'ircom' &&
          (!r.homes || !r.employees || !r.retired || r.taxed > r.homes)) ||
        (key === 'filosofi' && (!r.MED_SL || r.PR_MD60 > 100))
      )
        throw Error('Périmètre invalide')
    }
  }
  if (
    key === 'evolution' &&
    Object.values(source.data).filter((r) => r.before && r.after).length <
      rules.minimumDepartments
  )
    throw Error('Couverture DVF')
  if (
    key === 'decile' &&
    source.national != null &&
    !(Number.isFinite(source.national) && source.national > 0)
  )
    throw Error('Référence D9')
  return {
    ...source,
    checked: record.checked,
    warning: record.error
      ? 'La dernière collecte a échoué. Dernière version valide conservée.'
      : '',
  }
}
const root =
  'https://raw.githubusercontent.com/madmax91310/shinny-potato/france-cartes-data/'
async function get(name) {
  const response = await fetch(root + name + '.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw Error('Cache indisponible')
  return response.json()
}
export async function refresh(now) {
  const records = await get('status').catch(() => ({}))
  const local = {}
  const result = Object.fromEntries(
    await Promise.all(
      Object.entries(sources).map(async ([key, base]) => {
        const storageKey = 'france-cartes:source:' + key
        let best = base
        try {
          const saved = JSON.parse(localStorage.getItem(storageKey))
          if (saved && saved.checked >= base.fetched)
            best = validate(key, saved, saved, now)
        } catch {
          /* La version intégrée reste disponible. */
        }
        try {
          local[key] = best
          const record = records[key]
          if (!record || record.checked < (best.checked ?? best.fetched))
            throw Error('Manquant')
          const source = best.sha256 === record.sha256 ? best : await get(key)
          if (
            source.year < best.year ||
            (key === 'chomage' && source.year === best.year && source.quarter < best.quarter) ||
            source.published < best.published ||
            source.weight?.year < best.weight?.year ||
            source.weight?.published < best.weight?.published
          )
            throw Error('Régression de millésime')
          best = validate(key, source, record, now)
        } catch {
          best = {
            ...best,
            warning: 'Actualisation indisponible. Version locale conservée.',
          }
        }
        return [key, best]
      }),
    ),
  )

  if (result.loyer.weight.sha256 !== result.owners.fileHash) {
    const previous =
      local.loyer.weight.sha256 === local.owners.fileHash ? local : sources
    for (const key of ['loyer', 'owners'])
      result[key] = {
        ...previous[key],
        warning:
          'Révisions du recensement incompatibles. Version locale conservée.',
      }
  }
  for (const [key, value] of Object.entries(result)) {
    try {
      if (value.checked)
        localStorage.setItem(
          'france-cartes:source:' + key,
          JSON.stringify(value),
        )
    } catch {
      /* stockage facultatif */
    }
  }
  return result
}

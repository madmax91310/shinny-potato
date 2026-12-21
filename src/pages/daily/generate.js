import { toolPath } from '../../data/editorial-calendar.js'

export const generators = {
  '/fiche-lexique': () => import('../tweet-midi/engines/lexique.js').then((m) => midi(m.default)),
  '/performance-depuis': () => import('../tweet-midi/engines/performance.js').then((m) => midi(m.default)),
  '/il-y-a-x-ans': () => import('../tweet-midi/engines/anniversaire.js').then((m) => midi(m.default)),
  '/pouvoir-achat': () => import('../france-hier/daily.js'),
  '/classements-performances': () => import('../performance-rankings/daily.js'),
  '/comparatif-courtiers': () => import('../broker-comparator/daily.js'),
  '/fiches-etf': () => import('../etf-sheets/daily.js'),
  '/tweets-factsheets': () => import('../factsheet-tweets/daily.js'),
  '/calculateur-investissement': () => import('../investment-calculator/daily.js'),
  '/generateur-portefeuilles': () => import('../portfolio-generator/daily.js'),
  '/france-100-menages': () => import('../france-100-menages/daily.js'),
  '/france-en-cartes': () => import('../france-cartes/daily.js'),
  '/le-budget-de': () => import('../budget-profiles/daily.js'),
  '/le-dca-de': () => import('../dca-profiles/daily.js'),
  '/patrimoine-personnalites': () => import('../patrimoine-personnalites/daily.js'),
  '/portefeuilles-investisseurs': () => import('../investor-portfolio/daily.js'),
  '/banque-tweets': () => import('../tweet-bank/daily.js'),
  '/idees-classements': () => import('../ranking-ideas/daily.js'),
  '/humour-boursier': () => import('../humour/daily.js'),
}

function midi(engine) {
  return {
    async draft({ path, history }) {
      const format = path === '/il-y-a-x-ans' ? 'anniversaire' : path.slice(1)
      const { SUBJECT_ALEATOIRE } = await import('../tweet-midi/constants.js')
      let { item } = engine.pickForSelection({ format, subjectId: SUBJECT_ALEATOIRE, history })
      if (!item || item.error || item.format !== format) throw Error(item?.error || 'Aucun sujet disponible.')
      if (format === 'anniversaire') {
        const { resolveAnniversaryLevel } = await import('../../data/anniversary-levels.js')
        const { anniversaryRecords } = await import('../tweet-midi/data/anniversaryHistory.js')
        await anniversaryRecords.load(item.assetId)
        if (!resolveAnniversaryLevel(item.assetId, ''))
          throw Error('Observation automatique indisponible ou trop ancienne.')
        item = { ...item, anniversary: engine.buildAnniversaryPublication(item, '', '') }
      }
      const text = engine.buildTweetText(item, { niveauActuel: '', niveauActuelB: '' })
      const observation = item.anniversary?.rows[0].observation
      const expires = observation?.asOf
        ? Date.parse(observation.asOf) + observation.maxAgeDays * 86400000
        : undefined
      const { renderFormatImage } = await import('../tweet-midi/format-images.js')
      return {
        text,
        expires,
        history: [...history, item.id],
        choice: item.id,
        images: [await renderFormatImage(item, '', '')],
      }
    },
  }
}

export async function generate(path, prior = {}, requested) {
  const { draft } = await generators[toolPath(path)]()
  await document.fonts.ready
  const params = new URLSearchParams(path.split('?')[1])
  const index = requested ? prior.options.findIndex(([id]) => id === requested) : (prior.index ?? -1) + 1
  for (let attempt = 0; attempt < 5; attempt++) {
    const step = index + (requested ? 0 : attempt)
    const result = await draft({
      path,
      params,
      index: step,
      pick: (list) => list[step % list.length],
      requested,
      history: prior.history ?? [],
      previous: prior.choice,
    })
    if (result.expires < Date.now()) throw Error('Données périmées pendant la préparation.')
    if (!result.text?.trim()) throw Error('Le générateur ne fournit aucun texte exploitable.')
    if (result.text === prior.original) continue
    const images =
      result.images?.map((image) => (typeof image === 'string' ? image : image?.toDataURL('image/png'))) ?? []
    if ((!images.length && !result.textOnly) || images.some((url) => !url?.startsWith('data:image/png;base64,')))
      throw Error('Le rendu PNG a échoué.')
    return { ...result, original: result.text, index: step, images, created: Date.now() }
  }
  throw Error('Aucune autre proposition disponible pour le moment.')
}

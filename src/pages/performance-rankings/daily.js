import { ALL_CATEGORIES, RANKING_ASSETS, ANNUAL_ASSETS } from './data.js'
import { selectionDates } from './selection-windows.js'
import { workingColors } from './workingSelection.js'
import { buildTweet } from './engine.js'
import { rankingForDates } from './publication.js'
import { markBenchmark, randomSuggestion } from './suggestions.js'
import { renderAnnualRankingImage } from './image.js'
import { convertAsset } from './series.js'
import FX from '../../data/monthly-fx.json' with { type: 'json' }

export function draft({ previous }) {
  const suggestion = previous && randomSuggestion(previous)
  const category = suggestion?.category ?? ALL_CATEGORIES.find((c) => c.id === 'world')
  const colors = workingColors(category.ids)
  const converted = category.ids.map((id) =>
    convertAsset(ANNUAL_ASSETS[id] ?? RANKING_ASSETS[id], suggestion?.currency ?? 'original', FX),
  )
  const assets = markBenchmark(converted, category.benchmarkId).map((asset) => ({
    ...asset,
    rankingColor: colors[asset.id],
  }))
  const dates = suggestion?.dates ?? selectionDates(assets)
  const result = rankingForDates(assets, dates, suggestion?.mode ?? 'years')
  return {
    choice: category.id,
    text: buildTweet(result, category.label, null),
    images: [renderAnnualRankingImage(result, null)],
  }
}

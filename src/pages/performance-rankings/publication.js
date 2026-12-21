import { buildRanking, monthIndex } from './engine.js'

export function rankingForDates(assets, dates, mode) {
  const annualized = monthIndex(dates.end) - monthIndex(dates.start) > 12
  return buildRanking(assets, { ...dates, mode, annualized })
}

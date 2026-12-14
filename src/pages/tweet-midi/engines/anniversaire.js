import { createFormatEngine } from '../engine.js'
export * from '../constants.js'
import { ASSETS, MONTHS_FULL } from '../data/anniversaryHistory.js'
import { historyOptionLabel } from '../../../data/history-selection.js'
import * as history from '../data/anniversaryHistory.js'
import { resolveAnniversaryLevel } from '../../../data/anniversary-levels.js'
import { anniversaryText, anniversaryComparisonText, anniversaryComparisonNote } from '../anniversaryEditorial.js'
const engine = createFormatEngine({ ASSETS, MONTHS_FULL, historyOptionLabel, ...history, resolveAnniversaryLevel, anniversaryText, anniversaryComparisonText, anniversaryComparisonNote, MARKET_ASSETS: [] })
export const { poolForFormat, getSubjectsForFormat, getSecondaryOptionsForFormat, pickNext, pickForSelection, buildDilemmeText, getMarketAsset, buildAnniversaireText, buildPerformanceDepuisText, buildAnniversaireComparatifText, getPerformanceEntries, buildPerformanceDepuisComparatifText, buildPouvoirAchatText, buildTweetText } = engine
export const ALL_ITEMS = /* @__PURE__ */ (() => engine.ALL_ITEMS)()
export default engine

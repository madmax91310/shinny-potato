import { ASSETS, MARKET_ASSETS, getAnnualReturnStartYears, getAnnualReturns, performanceBasis } from './data/performanceHistory.js'
import { historyOptionLabel } from '../../data/history-selection.js'
import { resolveAnniversaryLevel } from '../../data/anniversary-levels.js';
import { anniversaryText, anniversaryComparisonText, anniversaryComparisonNote } from './anniversaryEditorial.js';
import { DILEMMES, SITUATIONS } from "./data/dilemmes.js";
import { FICHE_LEXIQUE_SUBJECTS, getFicheLexiqueText } from "./data/ficheLexique.js";
import { COMPARATIF_ETF_SUBJECTS, getComparatifEtfText } from "./data/comparatifEtf.js";
import { notions as TERMES } from "./data/ficheLexiqueCatalogue.js";
import { MONTHS_FULL } from '../../data/market-history.js';
import {
  ANNIVERSAIRE_ELIGIBLE_ASSETS, getValidYearsBackOptions,
  getHistoricalPrice, ymForYearsBack, fmtYm,
} from "./data/marketHistory.js";
import { annualItem, annualPool } from '../purchasing-power/annual.js'
import { createFormatEngine } from './engine.js'
import comparisonEngine from './engines/comparatif.js'
import { FORMATS } from './constants.js'
export * from './constants.js'
const engine = createFormatEngine({ ASSETS, historyOptionLabel, resolveAnniversaryLevel, anniversaryText, anniversaryComparisonText, anniversaryComparisonNote, DILEMMES, SITUATIONS, FICHE_LEXIQUE_SUBJECTS, getFicheLexiqueText, COMPARATIF_ETF_SUBJECTS, getComparatifEtfText, TERMES, MONTHS_FULL, MARKET_ASSETS, ANNIVERSAIRE_ELIGIBLE_ASSETS, getValidYearsBackOptions, getHistoricalPrice, ymForYearsBack, fmtYm, getAnnualReturnStartYears, getAnnualReturns, performanceBasis, annualItem, annualPool })
export const { poolForFormat, getSubjectsForFormat, getSecondaryOptionsForFormat, pickNext, pickForSelection, buildDilemmeText, getMarketAsset, buildAnniversaireText, buildPerformanceDepuisText, buildAnniversaireComparatifText, getPerformanceEntries, buildPerformanceDepuisComparatifText, buildPouvoirAchatText, buildTweetText } = engine
const marketCurrencies = engine.getPerformanceCurrencies
engine.getPerformanceCurrencies = item => item.format === FORMATS.COMPARATIF_ETF
  ? comparisonEngine.getPerformanceCurrencies(item) : marketCurrencies(item)
export const ALL_ITEMS = /* @__PURE__ */ (() => engine.ALL_ITEMS)()
export default engine

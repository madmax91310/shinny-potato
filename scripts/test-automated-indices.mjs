import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { buildFactsheetTweet } from '../src/pages/factsheet-tweets/lib.js';
import { AUTOMATED_INDICES, refreshIndexSheet } from '../src/data/automated-indices.js';
import { INDEX_FACTS, buildAutomatedIndexSnapshot, getIndexFacts, getCurrentIndexFacts, getCurrentIndexDescription, formatCurrentIndexDate, getIndexDescription } from '../src/data/index-facts.js';
import { INDEX_RETURNS, getCurrentIndexReturnSeries } from '../src/data/index-returns.js';
import { AUTOMATED_ETF, refreshFundDetails } from '../src/data/automated-etf.js';
import { chooseNativeFundTopTen } from '../src/data/holding-weight-basis.js';
import nonBondRecords from '../src/data/non-bond-etf-records.json' with { type:'json' };
import nativeFundDetails from '../src/data/native-fund-details.json' with { type:'json' };
import { SHEETS } from '../src/data/index-factsheets.js';
import { lastCompleteYear } from '../src/data/annual-window.js';
import { canonicalIndexHistoryId } from '../src/data/index-history-identities.js';
for (const [id, record] of Object.entries(AUTOMATED_INDICES)) {
  if (record.facts && INDEX_FACTS[id]) {
    const dates = Object.keys(INDEX_FACTS[id]).filter(d => /^\d{4}-/.test(d)).sort();
    const fallback = dates[0];
    const current = getCurrentIndexFacts(id, fallback);
    assert.equal(current.asOf, dates.at(-1), `${id}: current date regressed`);
    assert(current.source.url.startsWith('https://'));
    assert(Object.isFrozen(getIndexFacts(id, fallback)));
  }
  if (record.returns && INDEX_RETURNS[id]) {
    for (const [date, archive] of Object.entries(INDEX_RETURNS[id])) {
      const current = getCurrentIndexReturnSeries(id, date);
      assert.equal(current.metadata.currency, archive.metadata.currency);
      if (current !== archive) {
        const observed = Object.entries(AUTOMATED_INDICES).find(([sourceId, candidate]) =>
          canonicalIndexHistoryId(sourceId) === id && candidate.returns?.source === current.source)?.[1].returns;
        assert(observed, `${id}: source d’indice, devise et variante exactes requises`);
        assert.equal(current.metadata.checkedAt, observed.source.checkedAt);
        assert.deepEqual(current.values, observed.values.filter(([year]) => archive.values.some(([archivedYear]) => archivedYear === year)));
      }
    }
  }
}
for (const [id, variant] of [['ftse-all-world','monde'],['world-ex-usa','monde-segments'],['world-small-cap','monde-segments']]) {
  assert(getCurrentIndexDescription(id,'2026-08-31',variant).includes(formatCurrentIndexDate(id,'2026-08-31')), `${id}: description date must follow composition`);
  assert(getIndexDescription(id,'2026-08-31',variant).includes('31/08/2026'), `${id}: archive date changed`);
}
const baseline = getIndexFacts('world','2026-08-31');
assert.equal(baseline.asOf,'2026-08-31');
for (const sheet of SHEETS) {
  assert.equal(sheet.performance.kind, 'indice', `${sheet.id}: rendement d’une part ETF`);
  assert.match(sheet.performance.detail, /dividendes.*réinvestis/, `${sheet.id}: dividendes absents`);
  assert.doesNotMatch(buildFactsheetTweet(sheet), /hors dividendes|Price Return|performances de l’ETF/);
  const currentReturn = AUTOMATED_INDICES[sheet.id].returns;
  assert.equal(sheet.performance.date, currentReturn.performance.date, `${sheet.id}: date de rendement figée`);
  assert.deepEqual(sheet.returns, currentReturn.values.slice(0, 5), `${sheet.id}: collecte non raccordée`);
  assert.equal(typeof sheet.markets, 'string', `${sheet.id}: index scope missing`);
  assert(!/undefined|NaN/.test(buildFactsheetTweet(sheet)), `${sheet.id}: invalid generated text`);
  assert(sheet.source.some(s => s.url === sheet.indexFacts.source.url));
  assert(sheet.returns.every(([year,value]) => year <= lastCompleteYear() && Number.isFinite(value)));
}
// Une nouvelle publication et une nouvelle année se propagent aux six anciennes fiches ETF.
// Une observation Price Return est refusée et conserve la dernière référence réinvestie.
for (const id of ['sp500-pea','nasdaq-pea','sp500-equal-weight','topix','nikkei225','em-esg','eurostoxx50']) {
  const sheet = SHEETS.find(s => s.id === id);
  const baselineDate = id === 'eurostoxx50' ? '2026-10-09' : '2025-12-31';
  const baseline = INDEX_RETURNS[id][baselineDate];
  const previous = { ...sheet, returns: baseline.values, performance: baseline.performance };
  const original = AUTOMATED_INDICES[id].returns;
  try {
    mock.timers.enable({ apis: ['Date'], now: new Date('2027-02-01T00:00:00Z') });
    AUTOMATED_INDICES[id].returns = { ...original, asOf: '2027-01-31',
      values: [[2026, 7.12], ...original.values.filter(([year]) => year < 2026)], performance: { ...original.performance, date: '2027-01-31' } };
    assert.deepEqual(refreshIndexSheet(previous).returns, baseline.values, 'A January document cannot be verified in December');
    AUTOMATED_INDICES[id].returns.source = { ...original.source, checkedAt:'2027-02-01' };
    const next = refreshIndexSheet(previous);
    assert.equal(next.performance.date, '2027-01-31');
    assert.deepEqual(next.returns.map(([year]) => year), [2026,2025,2024,2023,2022]);
    assert(buildFactsheetTweet(next).includes('2026 : +7,12 %'));
    AUTOMATED_INDICES[id].returns = { ...original, variant: 'PRICE',
      performance: { ...original.performance, detail: 'hors dividendes' } };
    const rejected = refreshIndexSheet(previous);
    assert.match(rejected.performance.detail, /dividendes.*réinvestis/);
    assert.deepEqual(rejected.returns, baseline.values);
  } finally { AUTOMATED_INDICES[id].returns = original; mock.timers.reset(); }
}
for (const [isin, r] of Object.entries(AUTOMATED_ETF)) {
  if (r.holdings?.basis === 'index') {
    const refreshed=refreshFundDetails(isin);
    assert.equal(refreshed.holdingsBasis,'tracked-index');
    assert.equal(refreshed.holdingsSource,r.holdings.sourceUrl);
    assert.equal(refreshed.holdingsAsOf,r.holdings.asOf);
  }
}
console.log('Current index data, immutable historical snapshots, compatible return conventions and synthetic exposures verified.');

// A new dated composition retains the nominal methodology used by descriptions.
const nextChina = buildAutomatedIndexSnapshot({ asOf: '2026-09-30', constituents: 49 }, { asOf: '2026-08-31', targetConstituents: 50, descriptionTemplates: { china: 'Les {{targetConstituents}} valeurs nominales, photographie 31/08/2026.' } });
assert.equal(nextChina.targetConstituents, 50);
assert.equal(nextChina.constituents, 49);
assert(nextChina.descriptionTemplates.china.includes('30/09/2026'));

// Annual metal/crypto reference prices must consume PRICE records, never ETC NAV.
for (const id of ['gold-physical', 'silver-physical', 'bitcoin', 'ethereum', 'sp500-pea']) {
  if (!AUTOMATED_INDICES[id]?.returns) continue;
  const date = Object.keys(INDEX_RETURNS[id]).sort().at(-1);
  const current = getCurrentIndexReturnSeries(id, date);
  assert.equal(current.source.url, AUTOMATED_INDICES[id].returns.source.url, `${id}: active exact-reference calendar series ignored`);
}

// A fund can publish allocations separately from its ranked holdings. A
// qualifying native fund projection keeps its NAV basis when it supersedes
// the index ranking. The two possible sources retain their own dates.
const mixedIsin = 'IE000L2SA8K5';
const indexHoldings = nonBondRecords[mixedIsin].holdings;
const nativeHoldings = nativeFundDetails[mixedIsin];
const selectedHoldings = chooseNativeFundTopTen(mixedIsin, indexHoldings, nativeHoldings);
assert.equal(indexHoldings.basis, 'index');
assert.equal(AUTOMATED_ETF[mixedIsin].holdings, selectedHoldings);
const mixed = refreshFundDetails(mixedIsin);
assert.equal(mixed.holdingsBasis, selectedHoldings === nativeHoldings ? 'fund' : 'tracked-index');
assert.equal(mixed.holdingsWeightBasis, selectedHoldings.weightBasis);
assert.equal(mixed.holdingsSource, selectedHoldings.sourceUrl);
assert.equal(mixed.holdingsAsOf, selectedHoldings.asOf);
assert.equal(mixed.sectorsBasis, 'fund');
assert.equal(mixed.countriesBasis, 'fund');
assert.equal(mixed.sectorsAsOf, AUTOMATED_ETF[mixedIsin].sectors.asOf);

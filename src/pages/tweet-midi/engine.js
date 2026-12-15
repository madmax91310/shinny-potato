import { withOpening } from '../../lib/x-opening.js'
import {requireAnniversaryPriceComparison,anniversaryPriceComparisonIssue} from '../../data/anniversary-price-quality.js'
import { instrumentSearchText } from '../../data/asset-selection.js'
import { anniversaryReferenceDate } from '../../lib/anniversary-reference.js'
import { compatibleIndexReturns } from '../../lib/return-convention.js'
import { convertPerformanceEntries, performanceCurrencies, performanceDisplayBasis } from './performanceCurrency.js'
import { cumulativePerformance as cumulatePct, formatPerformanceEntries, performancePeriod, performanceSubjects } from './performanceFormat.js'
import { FORMATS, MODES, TODAY, SUBJECT_ALEATOIRE } from './constants.js'
const unavailable = () => { throw new Error('Format dependency unavailable') }
export function createFormatEngine({
  ASSETS = {},
  historyOptionLabel = unavailable,
  resolveAnniversaryLevel = unavailable,
  anniversaryText = unavailable,
  anniversaryComparisonText = unavailable,
  anniversaryComparisonNote = unavailable,
  DILEMMES = [],
  SITUATIONS = [],
  FICHE_LEXIQUE_SUBJECTS = [],
  getFicheLexiqueText = unavailable,
  COMPARATIF_ETF_SUBJECTS = [],
  getComparatifEtfText = unavailable,
  TERMES = [],
  MONTHS_FULL = [],
  MARKET_ASSETS = [],
  ANNIVERSAIRE_ELIGIBLE_ASSETS = [],
  getValidYearsBackOptions = unavailable,
  getHistoricalPrice = unavailable,
  ymForYearsBack = unavailable,
  fmtYm = unavailable,
  getAnnualReturnStartYears = unavailable,
  getAnnualReturns = unavailable,
  performanceBasis = unavailable,
  annualPool = [], annualItem = unavailable
} = {}) {
// Histories are immutable for this engine's lifetime. Compute each asset's
// eligible years once, not once for every comparison partner (quadratic work).
const anniversaryYears = new Map(ANNIVERSAIRE_ELIGIBLE_ASSETS.map(asset => [asset.id, getValidYearsBackOptions(asset.id, anniversaryReferenceDate([{asset:ASSETS[asset.id]??asset,observation:resolveAnniversaryLevel===unavailable?null:resolveAnniversaryLevel(asset.id,'')}],TODAY))]));
const performanceYears = new Map(MARKET_ASSETS.map(asset => [asset.id, getAnnualReturnStartYears(asset.id)]));
// ── Pools par format ──────────────────────────────────────────────────────────────────────
// Chaque entrée porte son format d'origine pour permettre le filtrage par format ET
// l'anti-répétition globale (même pool d'ids, cf. pickNext). Les formats "Fiche lexique" et
// "Comparatif ETF" ne dupliquent aucune donnée : ce sont de simples enveloppes autour des ids
// déjà définis dans le Lexique financier et le Générateur de tweets ETF, résolues à l'affichage
// via getFicheLexiqueText / getComparatifEtfText.
const POOL_DILEMME = DILEMMES.map((item) => ({ ...item, format: FORMATS.DILEMME }));
const POOL_FICHE_LEXIQUE = TERMES.map((t) => ({ id: `fiche:${t.id}`, format: FORMATS.FICHE_LEXIQUE, termeId: t.id }));
const POOL_COMPARATIF_ETF = COMPARATIF_ETF_SUBJECTS.map((t) => ({
  id: `comparatif:${t.id}`,
  format: FORMATS.COMPARATIF_ETF,
  themeId: t.id,
}));
// Format A ("Il y a X ans"), mode Simple : une entrée par (actif, nombre d'années en arrière)
// réellement valide pour CET actif à la date de chargement de la page (cf. TODAY ci-dessus et
// getValidYearsBackOptions dans marketHistory.js — jamais 1..10 supposé pour tous, certains
// actifs ont une plage réelle plus courte, ex. LVMH limité à 1-5 ans).
const POOL_ANNIVERSAIRE = ANNIVERSAIRE_ELIGIBLE_ASSETS.flatMap((asset) =>
  anniversaryYears.get(asset.id).map((yearsBack) => ({
    id: `anniversaire:${asset.id}:${yearsBack}`,
    format: FORMATS.ANNIVERSAIRE,
    mode: MODES.SIMPLE,
    assetId: asset.id,
    yearsBack,
  }))
);
// Format B ("Performance depuis"), mode Simple : une entrée par (actif, année de départ) parmi
// les années où le détail annuel est calculable pour cet actif (cf. getAnnualReturnStartYears) —
// jamais une année sans clôture N-1 vérifiée pour servir de référence à sa propre ligne, ni
// l'année en cours (encore partielle).
const POOL_PERFORMANCE_DEPUIS = MARKET_ASSETS.flatMap((asset) =>
  performanceYears.get(asset.id).map((year) => ({
    id: `perf-depuis:${asset.id}:${year}`,
    format: FORMATS.PERFORMANCE_DEPUIS,
    mode: MODES.SIMPLE,
    assetId: asset.id,
    year,
  }))
);

// Mode Comparatif des deux formats : une entrée par PAIRE d'actifs distincts (assetIdA/assetIdB,
// ordre d'itération arbitraire — jamais un ordre choisi par l'utilisateur, cf. matchesPair plus
// bas, et l'ordre d'affichage final est décidé à la génération selon la performance) × la valeur
// (années en arrière / année de départ) réellement valide pour LES DEUX actifs à la fois, jamais
// pour un seul (contrainte du brief).
let anniversaryComparisons
function getAnniversaryComparisons() {
  if (anniversaryComparisons) return anniversaryComparisons
const POOL_ANNIVERSAIRE_COMPARATIF = [];
for (let i = 0; i < ANNIVERSAIRE_ELIGIBLE_ASSETS.length; i++) {
  const yearsBackA = new Set(anniversaryYears.get(ANNIVERSAIRE_ELIGIBLE_ASSETS[i].id));
  for (let j = i + 1; j < ANNIVERSAIRE_ELIGIBLE_ASSETS.length; j++) {
    const a = ANNIVERSAIRE_ELIGIBLE_ASSETS[i];
    const b = ANNIVERSAIRE_ELIGIBLE_ASSETS[j];
    anniversaryYears.get(b.id).forEach((yearsBack) => {
      if (yearsBackA.has(yearsBack)) {
        POOL_ANNIVERSAIRE_COMPARATIF.push({
          id: `anniversaire-cmp:${a.id}:${b.id}:${yearsBack}`,
          format: FORMATS.ANNIVERSAIRE,
          mode: MODES.COMPARATIF,
          assetIdA: a.id,
          assetIdB: b.id,
          yearsBack,
        });
      }
    });
  }
}
  return anniversaryComparisons = POOL_ANNIVERSAIRE_COMPARATIF
}
// Depuis la refonte du 29/08/2026 (détail annuel des deux actifs, cf. buildPerformanceDepuisComparatifText),
// une année de départ n'est valide pour la paire que si elle l'est pour CHAQUE actif pris seul
// (cf. getAnnualReturnStartYears) — même exigence que le mode Simple, jamais la condition plus
// faible "au moins un point la même année" d'avant la refonte.
let performanceComparisons
function getPerformanceComparisons() {
  if (performanceComparisons) return performanceComparisons
const POOL_PERFORMANCE_DEPUIS_COMPARATIF = [];
for (let i = 0; i < MARKET_ASSETS.length; i++) {
  const yearsA = new Set(performanceYears.get(MARKET_ASSETS[i].id));
  for (let j = i + 1; j < MARKET_ASSETS.length; j++) {
    const a = MARKET_ASSETS[i];
    const b = MARKET_ASSETS[j];
    if (!compatibleIndexReturns([a, b])) continue;
    performanceYears.get(b.id).forEach((year) => {
      if (yearsA.has(year)) {
        POOL_PERFORMANCE_DEPUIS_COMPARATIF.push({
          id: `perf-depuis-cmp:${a.id}:${b.id}:${year}`,
          format: FORMATS.PERFORMANCE_DEPUIS,
          mode: MODES.COMPARATIF,
          assetIdA: a.id,
          assetIdB: b.id,
          year,
        });
      }
    });
  }
}

  return performanceComparisons = POOL_PERFORMANCE_DEPUIS_COMPARATIF
}

const POOL_POUVOIR_ACHAT = annualPool

// Simple routes never allocate the quadratic pair pools. Audit consumers and
// explicit all-format requests still receive the same complete, memoized array.
let allItemsCache
function allItems() {
  return allItemsCache ??= [
    ...POOL_DILEMME, ...POOL_FICHE_LEXIQUE, ...POOL_COMPARATIF_ETF,
    ...POOL_ANNIVERSAIRE, ...POOL_PERFORMANCE_DEPUIS,
    ...getAnniversaryComparisons(), ...getPerformanceComparisons(),
    ...POOL_POUVOIR_ACHAT,
  ]
}

function poolForFormat(format, mode = MODES.SIMPLE) {
  if (format === FORMATS.DILEMME) return POOL_DILEMME;
  if (format === FORMATS.FICHE_LEXIQUE) return POOL_FICHE_LEXIQUE;
  if (format === FORMATS.COMPARATIF_ETF) return POOL_COMPARATIF_ETF;
  if (format === FORMATS.ANNIVERSAIRE) return mode === MODES.COMPARATIF ? getAnniversaryComparisons() : POOL_ANNIVERSAIRE;
  if (format === FORMATS.PERFORMANCE_DEPUIS) return mode === MODES.COMPARATIF ? getPerformanceComparisons() : POOL_PERFORMANCE_DEPUIS;
  if (format === FORMATS.POUVOIR_ACHAT) return POOL_POUVOIR_ACHAT;
  return allItems();
}

// ── Sujets d'étape 2, par format ──────────────────────────────────────────────────────────
// Toujours la même forme : un tableau de groupes {categorie, items:[{id,label}]}. `categorie`
// vaut null pour les formats sans regroupement (Dilemme, Comparatif ETF) — l'UI affiche alors
// une liste plate plutôt que des <optgroup>.
const DILEMME_SUBJECTS = [{ categorie: null, items: SITUATIONS.map((s) => ({ id: s.id, label: s.label })) }];
const COMPARATIF_ETF_SUBJECTS_FLAT = [{ categorie: null, items: COMPARATIF_ETF_SUBJECTS }];
// Anniversaire n'utilise que les actifs à prix réellement comparable à une source externe (cf.
// ANNIVERSAIRE_ELIGIBLE_ASSETS/ANNIVERSAIRE_EXCLUDED_IDS dans marketHistory.js) ; Performance
// depuis garde la liste complète, jamais restreinte (aucune comparaison externe demandée).
const ANNIVERSAIRE_SUBJECTS_FLAT = [
  { categorie: null, items: ANNIVERSAIRE_ELIGIBLE_ASSETS.map((a) => ({ id: a.id, isin: a.isin, search: instrumentSearchText(ASSETS[a.id] ?? a), label: `${a.icon} ${a.label}${a.anniversaryVariant ? ` — ${a.anniversaryVariant}` : ""}` })) },
];
const PERFORMANCE_DEPUIS_SUBJECTS_FLAT = [
  { categorie: null, items: MARKET_ASSETS.filter(a => performanceYears.get(a.id)?.length).map((a) => ({ id: a.id, isin:a.isin, search:instrumentSearchText(ASSETS[a.id] ?? a), label: `${a.icon} ${historyOptionLabel(a.id, ASSETS[a.id])}` })) },
];

function getSubjectsForFormat(format) {
  if (format === FORMATS.DILEMME) return DILEMME_SUBJECTS;
  if (format === FORMATS.FICHE_LEXIQUE) return FICHE_LEXIQUE_SUBJECTS;
  if (format === FORMATS.COMPARATIF_ETF) return COMPARATIF_ETF_SUBJECTS_FLAT;
  if (format === FORMATS.ANNIVERSAIRE) return ANNIVERSAIRE_SUBJECTS_FLAT;
  if (format === FORMATS.PERFORMANCE_DEPUIS) return PERFORMANCE_DEPUIS_SUBJECTS_FLAT;
  return [];
}

// Étape 3, propre aux formats Anniversaire ("années en arrière") et Performance depuis ("année de
// départ") — dépend du/des sujet(s) (actif(s)) choisi(s) à l'étape 2.
// - Mode Simple : un actif précis restreint aux valeurs valides pour LUI ; "Aléatoire" propose
//   l'union de toutes les valeurs valides pour au moins un actif.
// - Mode Comparatif : filtre sur la paire (les deux sujets, un seul, ou aucun si les deux restent
//   "Aléatoire") — cf. matchesPair. La combinaison finale est de toute façon revalidée au tirage
//   (pickForSelection), donc une option listée ici reste toujours atteignable.
function getSecondaryOptionsForFormat(format, mode, subjectId, subjectIdB) {
  const pool = poolForFormat(format, mode);
  const isComparatif = mode === MODES.COMPARATIF;
  const filtered = isComparatif
    ? pool.filter((it) => matchesPair(it, subjectId, subjectIdB))
    : subjectId && subjectId !== SUBJECT_ALEATOIRE
      ? pool.filter((it) => matchesSubject(it, subjectId))
      : pool;
  if (format === FORMATS.ANNIVERSAIRE) return [...new Set(filtered.map((it) => it.yearsBack))].sort((a, b) => a - b);
  if (format === FORMATS.PERFORMANCE_DEPUIS) return [...new Set(filtered.map((it) => it.year))].sort((a, b) => a - b);
  return [];
}

function matchesSubject(item, subjectId) {
  if (item.format === FORMATS.DILEMME) return item.situationId === subjectId;
  if (item.format === FORMATS.FICHE_LEXIQUE) return item.termeId === subjectId;
  if (item.format === FORMATS.COMPARATIF_ETF) return item.themeId === subjectId;
  if (item.format === FORMATS.ANNIVERSAIRE) return item.assetId === subjectId;
  if (item.format === FORMATS.PERFORMANCE_DEPUIS) return item.assetId === subjectId;
  return false;
}

function matchesSecondary(item, secondaryId) {
  if (item.format === FORMATS.ANNIVERSAIRE) return String(item.yearsBack) === String(secondaryId);
  if (item.format === FORMATS.PERFORMANCE_DEPUIS) return String(item.year) === String(secondaryId);
  return true;
}

// Mode Comparatif uniquement : un item "paire" correspond à (idA, idB) si les deux ids demandés
// (ceux effectivement fixés — l'un des deux, les deux, ou aucun) figurent dans la paire, quel que
// soit l'ordre dans lequel l'utilisateur les a choisis aux deux menus déroulants — l'ordre
// d'affichage final est décidé à la génération selon la performance, jamais selon "actif A/B".
function matchesPair(item, idA, idB) {
  const hasA = idA && idA !== SUBJECT_ALEATOIRE;
  const hasB = idB && idB !== SUBJECT_ALEATOIRE;
  if (!hasA && !hasB) return true;
  const pairIds = new Set([item.assetIdA, item.assetIdB]);
  if (hasA && hasB) return idA !== idB && pairIds.has(idA) && pairIds.has(idB);
  return pairIds.has(hasA ? idA : idB);
}

// ── Anti-répétition par fenêtre glissante ─────────────────────────────────────────────────
// Sur les N-1 derniers ids vus (même logique que pickNonRepeating dans le générateur de
// portefeuilles) : un item ne peut réapparaître avant que le pool entier (au format demandé)
// ait quasiment tourné une fois. `history` est un tableau plat d'ids déjà vus, partagé entre
// tous les formats — c'est ce qui rend l'anti-répétition globale plutôt que cloisonnée.
function pickFromPoolWithHistory(pool, history) {
  const keep = Math.max(0, pool.length - 1);
  const recent = new Set(history.slice(-keep));
  const fresh = pool.filter((item) => !recent.has(item.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// Un panier par format et mode : leur taille ne change pas leur poids au tirage.
const ALEATOIRE_BUCKETS = [
  () => POOL_DILEMME,
  () => POOL_FICHE_LEXIQUE,
  () => POOL_COMPARATIF_ETF,
  () => POOL_ANNIVERSAIRE,
  getAnniversaryComparisons,
  () => POOL_PERFORMANCE_DEPUIS,
  getPerformanceComparisons,
  ...(annualPool.length ? [() => annualPool] : []),
];

function pickNext(format, history, mode = MODES.SIMPLE) {
  if (format === FORMATS.ALEATOIRE) {
    const bucket = ALEATOIRE_BUCKETS[Math.floor(Math.random() * ALEATOIRE_BUCKETS.length)]();
    return pickFromPoolWithHistory(bucket, history);
  }
  return pickFromPoolWithHistory(poolForFormat(format, mode), history);
}

// ── Sélection à deux, trois ou quatre étages ──────────────────────────────────────────────
// - format ALEATOIRE : pioche dans tous les formats et modes combinés, avec anti-répétition, et
//   ajoute au suivi de session.
// - mode Simple (tous formats) : sujet + secondaire éventuels, comportement inchangé depuis
//   l'introduction d'Anniversaire/Performance depuis.
// - mode Comparatif (Anniversaire/Performance depuis uniquement) : jusqu'à DEUX sujets (les deux
//   actifs) + un secondaire (années en arrière / année de départ), filtrés via matchesPair.
// Dans tous les cas : au moins un critère précis (sujet, sujetB ou secondaire) → pioche parmi les
// items qui correspondent, jamais anti-répété, jamais ajouté au suivi de session (l'utilisateur
// peut revoir cette sélection autant de fois qu'il veut sans polluer le pool "Aléatoire"). Aucun
// critère précis → pickNext classique, anti-répété et suivi.
// A stale manual selection must fail rather than silently publish another
// asset or a different qualified year. The random controls still use the pool.
function manualSelection(pool){
  return {item:pool[Math.floor(Math.random()*pool.length)],addToHistory:false}
}

function rejectHistorySelection(format,ids,year){
  const reason=ids.map(id=>{
    const asset=findAsset(id)
    return format===FORMATS.ANNIVERSAIRE
      ? asset?.anniversaryExclusionReason??anniversaryPriceComparisonIssue(asset,'1900-01',TODAY)
      : asset?.historyExclusionReasons?.[`${year-1}-12`]
  }).find(Boolean)
  throw Error(reason??'Choisis une période qualifiée.')
}

function pickForSelection({ format, mode = MODES.SIMPLE, subjectId, subjectIdB, secondaryId, history, pouvoirAchat }) {
  if (format === FORMATS.ALEATOIRE) {
    const item = pickNext(format, history);
    return { item, addToHistory: true };
  }

  if (format === FORMATS.POUVOIR_ACHAT) {
    return { item: annualItem(pouvoirAchat), addToHistory: false };
  }

  const isHistoryFormat=format===FORMATS.ANNIVERSAIRE||format===FORMATS.PERFORMANCE_DEPUIS;
  const isComparatif = mode === MODES.COMPARATIF && isHistoryFormat;
  const hasSecondary = secondaryId !== undefined && secondaryId !== null && secondaryId !== SUBJECT_ALEATOIRE;

  if (isComparatif) {
    const hasA = subjectId && subjectId !== SUBJECT_ALEATOIRE;
    const hasB = subjectIdB && subjectIdB !== SUBJECT_ALEATOIRE;
    if (!hasA && !hasB && !hasSecondary) {
      const item = pickNext(format, history, mode);
      return { item, addToHistory: true };
    }
    const pool = poolForFormat(format, mode);
    if (format === FORMATS.PERFORMANCE_DEPUIS && hasA && hasB && !compatibleIndexReturns([findAsset(subjectId), findAsset(subjectIdB)])) throw new Error('Choisis deux indices avec la même convention de dividendes : nets ou bruts.');
    const byPair = pool.filter((item) => matchesPair(item, subjectId, subjectIdB));
    const bySecondary = hasSecondary ? byPair.filter((item) => matchesSecondary(item, secondaryId)) : byPair;
    if(!bySecondary.length)rejectHistorySelection(format,[subjectId,subjectIdB].filter(id=>!getSecondaryOptionsForFormat(format,MODES.SIMPLE,id).some(y=>!hasSecondary||y===+secondaryId)),secondaryId)
    const selection = manualSelection(bySecondary);
    const { item } = selection;
    // The pool stores each pair once. Restore input order without mutating that pool.
    if (format === FORMATS.ANNIVERSAIRE && ((hasA && item.assetIdB === subjectId) || (hasB && item.assetIdA === subjectIdB))) {
      selection.item = { ...item, assetIdA: item.assetIdB, assetIdB: item.assetIdA };
    }
    return selection;
  }

  const hasSubject = subjectId && subjectId !== SUBJECT_ALEATOIRE;
  if (!hasSubject && !hasSecondary) {
    const item = pickNext(format, history, mode);
    return { item, addToHistory: true };
  }
  const bySubject = hasSubject ? poolForFormat(format, mode).filter((item) => matchesSubject(item, subjectId)) : poolForFormat(format, mode);
  const pool = hasSecondary ? bySubject.filter((item) => matchesSecondary(item, secondaryId)) : bySubject;
  if(isHistoryFormat&&!pool.length)rejectHistorySelection(format,[subjectId],secondaryId)
  const candidates = pool.length > 0 ? pool : bySubject.length > 0 ? bySubject : poolForFormat(format, mode);
  return manualSelection(candidates);
}

// "Performance de {phrase} depuis" — élision de "de" devant tweetPhrase, qui porte son propre
// article ("le Bitcoin", "l'or", "un ETF...", ou aucun pour "LVMH"/"Apple"...). Une simple
// concaténation "de " + tweetPhrase donnerait "de le Bitcoin" ou "de un ETF..." (faux) : "de le"
// se contracte en "du", "de un" en "d'un", et "de" s'élide aussi devant une voyelle pour les noms
// propres sans article (Apple).
function dePhrase(tweetPhrase) {
  if (tweetPhrase.startsWith("le ")) return "du " + tweetPhrase.slice(3);
  if (tweetPhrase.startsWith("un ")) return "d'un " + tweetPhrase.slice(3);
  if (/^[AEIOUÀÉÈÊÎÔÛaeiouàéèêîôû]/.test(tweetPhrase)) return "d'" + tweetPhrase;
  return "de " + tweetPhrase;
}

const dilemmaOpenings = {
  'credit-vs-investir': 'Si vous avez un crédit en cours, comparez un remboursement anticipé et un investissement',
  'securite-vs-rendement': 'Si vous mettez de l’argent de côté, comparez sécurité et rendement',
  'court-vs-long-terme': 'Avant de placer votre épargne, regardez quand vous en aurez besoin',
  'simplicite-vs-optimisation': 'Si vous voulez simplifier vos placements, comparez ces deux stratégies',
  'liquidite-vs-blocage': 'Si vous envisagez de bloquer votre épargne, pesez ces deux options',
  'diversification-vs-conviction': 'Si vous croyez beaucoup à un placement, regardez le risque que vous prenez en le privilégiant',
  'pea-vs-cto': 'Si vous hésitez entre un PEA et un compte-titres, comparez ces deux possibilités',
  'immobilier-vs-bourse': 'Si vous hésitez entre la pierre et la Bourse, regardez ce que chaque choix implique',
  'crypto-vs-traditionnel': 'Avant de consacrer une partie de votre épargne aux cryptos, comparez ces deux options',
  'dca-vs-lumpsum': 'Si vous avez une somme à placer, comparez un achat immédiat et des versements étalés',
  'gestion-pilotee-vs-libre': 'Si vous hésitez à déléguer la gestion de votre épargne, regardez ce que ça change',
  'scpi-frais-entree-vs-sans-frais': 'Avant d’acheter des parts de SCPI, comparez les frais dans ces deux cas',
  'value-vs-croissance': 'Si vous sélectionnez vos actions, comparez ces deux façons de les choisir',
  'residence-principale-vs-locatif': 'Si vous envisagez d’acheter un logement, comparez les options pour y vivre ou le louer',
  'un-seul-courtier-vs-plusieurs': 'Si vous investissez en Bourse, comparez les avantages d’avoir un ou plusieurs courtiers',
  'dividendes-vs-capitalisation': 'Si vous investissez pour toucher des dividendes, regardez aussi l’option de les réinvestir',
  'rembourser-pret-etudes-vs-investir': 'Si vous remboursez un prêt étudiant, comparez ces deux usages de votre épargne',
  'versement-en-baisse': 'Si vous investissez tous les mois, regardez vos options quand les cours baissent',
  'profiter-vs-investir': 'Si vous hésitez entre dépenser et investir, comparez ces deux choix',
  'reequilibrer-vs-laisser': 'Si vos placements ont changé de poids, regardez ce qu’un rééquilibrage implique'
}

function buildDilemmeText(item) {
  const opening = dilemmaOpenings[item.situationId]
  return [...(opening ? [opening, ''] : []), item.contexteTexte, '', `${item.choix} 👇`, '', `🅰️ ${item.optionA}`, '',
    `🅱️ ${item.optionB}`, '', item.tension, '', `💬 ${item.question}`].join('\n');
}

function findAsset(assetId) {
  return MARKET_ASSETS.find((a) => a.id === assetId) ?? ANNIVERSAIRE_ELIGIBLE_ASSETS.find((a) => a.id === assetId) ?? ASSETS[assetId];
}

const getMarketAsset = findAsset;

// Resolve in input order. Rank complete rows, never the identities alone.
function buildAnniversaryPublication(item, rawA, rawB) {
  const ids = item.assetIdA ? [item.assetIdA, item.assetIdB] : [item.assetId];
  const entries = ids.map((id, i) => ({
    asset: findAsset(id),
    observation: resolveAnniversaryLevel(id, i ? rawB : rawA),
  }));
  const ym = ymForYearsBack(item.yearsBack, anniversaryReferenceDate(entries, TODAY));
  const date = { label: fmtYm(ym, { monthLabels: MONTHS_FULL }), month: ym.slice(5) };
  const rows = entries.map(({ asset, observation }, index) => {
    requireAnniversaryPriceComparison(asset, ym, observation?.asOf ?? TODAY);
    const hist = getHistoricalPrice(ids[index], ym);
    const gain = observation ? ((observation.value - hist) / hist) * 100 : null;
    return { asset, observation, hist, gain };
  });
  const [a, b] = rows;
  const both = a.observation && b?.observation;
  const note = both ? anniversaryComparisonNote(a.asset, b.asset, a.observation, b.observation) : '';
  if (both && !note && b.gain > a.gain) rows.reverse();
  return { rows, date, note };
}

function buildAnniversaireText(item, raw) {
  const { rows: [row], date } = item.anniversary ?? buildAnniversaryPublication(item, raw);
  return anniversaryText(row.asset, item.yearsBack, date.label, row.hist, row.observation, row.gain);
}

// Détail annuel (une ligne par année civile complète, pastille verte/rouge selon le signe) —
// remplace l'ancien affichage à un seul pourcentage cumulé sur demande utilisateur du 29/08/2026.
// Le pourcentage par année étant un simple ratio, il reste valide même pour les 3 indices rebasés
// (stoxx600/sp500/msciWorld) : contrairement à un niveau de prix brut, une variation en % ne
// dépend pas de la base de l'indice — plus besoin de la restriction hasComparableLevel ici (elle
// reste utilisée par le format Anniversaire, qui affiche des niveaux bruts).
// Performance cumulée sur toute la période, en composant les rendements annuels réels (équivaut
// mathématiquement au ratio clôture finale / clôture de départ, sans recalculer de prix) — ajoutée
// le 29/08/2026 en plus du détail annuel, jamais à sa place : donne le chiffre choc final sans
// obliger le lecteur à recomposer les lignes lui-même.

// Même bloc pour tous les actifs, sans conclusion ni comparaison annexe.
let performanceSubject
function buildPerformanceBlock({ asset, returns, annualLabels, totalLabel }) {
  performanceSubject ??= performanceSubjects(MARKET_ASSETS.filter(a => performanceYears.get(a.id)?.length));
  return [
    `📈 Performance ${dePhrase(performanceSubject(asset))} ${performancePeriod(returns)} 👇`,
    performanceDisplayBasis(asset, performanceBasis(asset.id)),
    "",
    ...returns.map(({ year: annualYear, pct }, i) => `${pct >= 0 ? "🟢" : "🔴"} ${annualYear} : ${annualLabels[i]}`),
    "",
    `Sur toute la période : ${totalLabel}`,
  ].join("\n");
}

function buildPerformanceDepuisText(item) {
  return formatPerformanceEntries(getPerformanceEntries(item)).map(buildPerformanceBlock).join("\n\n");
}

function buildAnniversaireComparatifText(item, rawA, rawB) {
  const { rows, date, note } = item.anniversary ?? buildAnniversaryPublication(item, rawA, rawB);
  return anniversaryComparisonText(item.yearsBack, date, rows, note);
}

// Comparatif : même bloc par actif, années communes et meilleur cumul en premier.
// Le texte peut dépasser 280 caractères ; le badge de longueur de l’app le signale.
function getPerformanceEntries(item) {
  const ids = item.mode === MODES.COMPARATIF ? [item.assetIdA, item.assetIdB] : [item.assetId];
  let entries = ids.map(id => ({ asset: findAsset(id), returns: getAnnualReturns(id, item.year) }));
  if (!compatibleIndexReturns(entries.map(entry => entry.asset).filter(Boolean))) throw new Error('Les indices doivent utiliser la même convention : dividendes nets ou bruts réinvestis.');
  if (entries.some(entry => !entry.asset || !entry.returns.length)) throw new Error('Actif ou performances annuelles absents');
  const sharedLastYear = Math.min(...entries.map(entry => entry.returns.at(-1).year));
  entries.forEach(entry => { entry.returns = entry.returns.filter(row => row.year <= sharedLastYear); });
  entries = convertPerformanceEntries(entries, item.currency);
  if (entries.every(entry => entry.asset.currency === entries[0].asset.currency)) {
    entries.sort((a, b) => cumulatePct(b.returns) - cumulatePct(a.returns));
  }
  return entries;
}

function getPerformanceCurrencies(item) {
  return performanceCurrencies(getPerformanceEntries({ ...item, currency: 'native' }));
}

function buildPerformanceDepuisComparatifText(item) {
  return buildPerformanceDepuisText(item);
}

function buildPouvoirAchatText(item) {
  return item.result?.text ?? item.error ?? annualItem(item).result?.text ?? ''
}

function buildTweetText(item, extra = {}) {
  const { niveauActuel, niveauActuelB } = extra;
  if (item.format === FORMATS.DILEMME) return buildDilemmeText(item);
  if (item.format === FORMATS.FICHE_LEXIQUE) return getFicheLexiqueText(item.termeId);
  if (item.format === FORMATS.COMPARATIF_ETF) return getComparatifEtfText(item.themeId, item.currency);
  if (item.format === FORMATS.ANNIVERSAIRE) {
    return item.mode === MODES.COMPARATIF
      ? withOpening(buildAnniversaireComparatifText(item, niveauActuel ?? "", niveauActuelB ?? ""), '⚖️ Si vous suivez ces deux actifs, comparez leurs cours à la même date 👇')
      : withOpening(buildAnniversaireText(item, niveauActuel ?? ""), '📅 Si vous suivez cet actif, comparez son cours à celui de l’époque 👇')
  }
  if (item.format === FORMATS.PERFORMANCE_DEPUIS && item.mode === MODES.COMPARATIF) {
    return withOpening(buildPerformanceDepuisComparatifText(item), '⚖️ Comparez ces deux placements année par année 👇')
  }
  if (item.format === FORMATS.PERFORMANCE_DEPUIS) return withOpening(buildPerformanceDepuisText(item), '📊 Comparez vos résultats annuels 👇')
  if (item.format === FORMATS.POUVOIR_ACHAT) {
    const openings = {
      salaire: '💶 Comparez votre salaire aux prix 👇',
      courses: '🛒 Comparez vos tickets de caisse 👇',
      epargne: '💰 Suivez votre pouvoir d’achat 👇',
      prix: '🛒 Comparez vos dépenses 👇',
      passe: '⏳ Comparez votre salaire aux prix d’hier 👇',
    }
    const text = buildPouvoirAchatText(item)
    return item.error ? text : withOpening(text, openings[item.mode])
  }
  return "";
}

return { buildAnniversaryPublication, getPerformanceCurrencies, get ALL_ITEMS() { return allItems() }, poolForFormat, getSubjectsForFormat, getSecondaryOptionsForFormat, pickNext, pickForSelection, buildDilemmeText, getMarketAsset, buildAnniversaireText, buildPerformanceDepuisText, buildAnniversaireComparatifText, getPerformanceEntries, buildPerformanceDepuisComparatifText, buildPouvoirAchatText, buildTweetText };
}

import {anniversaryPriceComparisonIssue} from '../../data/anniversary-price-quality.js'
import { useSelectedRecords } from '../../lib/use-selected-records.js'
import { lazy, Suspense } from 'react'
const LexiqueSources = lazy(() => import('./LexiqueSources.jsx'))
const ComparisonStudio = lazy(() => import('./formats/comparatif/App.jsx'))
const HistoricalContext = lazy(() => import('../../design-system/HistoricalContext.jsx'))
import { notifyPublication, copyPublicationText } from '../../design-system/publicationActions.js'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import WorkspaceActions from '../../design-system/WorkspaceActions'
import AssetPicker from '../../design-system/AssetPicker'
import { exposureGroup } from '../../data/asset-labels.js'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import { useCallback, useEffect, useMemo, useState } from "react";
import { readPreference, writePreference } from "../../lib/publication-preferences.js";
import { Link, useLocation } from 'react-router-dom';
import { getPerformanceAssetId } from '../../data/performance-links.js';
import { getSimulationAssetId, getSimulationHref } from '../../data/simulation-links.js';
import { FORMATS, FORMAT_LABELS, MODES, SUBJECT_ALEATOIRE } from './constants.js'
import { getLengthStatus } from '../../lib/publication-length.js'
import { renderFormatImage, downloadFormatImage } from './format-images.js'
import PageHeader from "../../design-system/PageHeader";
import Button from "../../design-system/Button";
import Card from "../../design-system/Card";

const BADGE_CLASS = "rounded-full border px-2.5 py-0.5 text-[11px] font-medium";
const FORMAT_BADGE_STYLES = {
  [FORMATS.DILEMME]: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  [FORMATS.FICHE_LEXIQUE]: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  [FORMATS.COMPARATIF_ETF]: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  [FORMATS.ANNIVERSAIRE]: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  [FORMATS.PERFORMANCE_DEPUIS]: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  [FORMATS.POUVOIR_ACHAT]: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
};

// Années de départ sélectionnables pour "Pouvoir d'achat" — même plage que le simulateur d'origine
// (PA_YEAR_MIN/PA_YEAR_MAX), pas de redéfinition d'une nouvelle plage ici.


const LENGTH_STATUS_STYLES = {
  ok: "border-teal-500/30 bg-teal-500/10 text-teal-300",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  danger: "border-red-500/30 bg-red-500/10 text-red-300",
};

const SELECTOR_OPTIONS = [
  FORMATS.DILEMME, FORMATS.FICHE_LEXIQUE, FORMATS.COMPARATIF_ETF,
  FORMATS.ANNIVERSAIRE, FORMATS.PERFORMANCE_DEPUIS, FORMATS.POUVOIR_ACHAT, FORMATS.ALEATOIRE,
];

// Libellé de l'étape "années en arrière" / "année de départ" — propre aux deux formats à données
// de marché (Anniversaire, Performance depuis), quel que soit le mode (Simple ou Comparatif).
const SECONDARY_LABELS = {
  [FORMATS.ANNIVERSAIRE]: "Nombre d'années en arrière",
  [FORMATS.PERFORMANCE_DEPUIS]: "Année de départ",
};
function secondaryOptionLabel(format, value) {
  return format === FORMATS.ANNIVERSAIRE ? `${value} an${value > 1 ? "s" : ""}` : String(value);
}

export default function App({ initialFormat = FORMATS.ALEATOIRE, title, description, runtime }) {
  const { search } = useLocation();
  const requested=new URLSearchParams(search).get('asset')
  const excluded=initialFormat===FORMATS.ANNIVERSAIRE?runtime.ui?.ANNIVERSAIRE_EXCLUDED_ASSETS?.find(a=>a.id===requested):null
  const issue=excluded?.anniversaryExclusionReason??(excluded?anniversaryPriceComparisonIssue(excluded,'1900-01',runtime.ui?.resolveAnniversaryLevel?.(requested,'')?.asOf??new Date())??'Période anniversaire non qualifiée.':null)
  if(issue)return <main><PageHeader title={title??'Il y a X ans'} /><p role="alert">{issue}</p><Link to={getSimulationHref(requested)}>Voir le rendement qualifié</Link><p><Link to="/il-y-a-x-ans">Choisir un autre support</Link></p></main>
  // A new link to the same tool must also update its controls and preview.
  return <TweetMidiWorkspace key={search} runtime={runtime} search={search} initialFormat={initialFormat} title={title} description={description} />;
}

function TweetMidiWorkspace({ search, initialFormat, title, description, runtime }) {
  const [studio, setStudio] = useState(false)
  const { pickForSelection, pickNext, getSubjectsForFormat, getSecondaryOptionsForFormat, buildTweetText, getMarketAsset } = runtime.engine;
  const { ANNIVERSAIRE_ELIGIBLE_ASSETS = [], ANNIVERSAIRE_EXCLUDED_ASSETS = [], resolveAnniversaryLevel = () => null,
    AMOUNT_PRESETS: PA_AMOUNT_PRESETS = [], YEAR_PRESETS: PA_YEAR_PRESETS = [], YEAR_MIN: PA_YEAR_MIN = 0, YEAR_MAX: PA_YEAR_MAX = -1,
    POSTES: PA_POSTES = {}, POSTE_ORDER: PA_POSTE_ORDER = [], PRICE_OBSERVATION, RENT_OBSERVATION } = runtime.ui ?? {};
  const PA_YEARS = Array.from({ length: PA_YEAR_MAX - PA_YEAR_MIN + 1 }, (_, i) => PA_YEAR_MIN + i);
  const params = new URLSearchParams(search);
  const requestedAsset = initialFormat === FORMATS.PERFORMANCE_DEPUIS
    ? (params.has('isin') ? getPerformanceAssetId(params.get('isin'))
      : (getSimulationAssetId(params.get('asset')) ?? params.get('asset'))) : initialFormat === FORMATS.ANNIVERSAIRE && ANNIVERSAIRE_ELIGIBLE_ASSETS.some(asset => asset.id === params.get('asset')) ? params.get('asset') : null;
  // Recheck against the actual pool: a removed/unusable history cannot trigger
  // pickForSelection's fallback to an unrelated asset.
  const hasComparisonSubject = useCallback(id => id === SUBJECT_ALEATOIRE || getSubjectsForFormat(initialFormat).some(group => group.items.some(item => item.id === id)), [getSubjectsForFormat, initialFormat]);
  const initialSubject = requestedAsset && getSecondaryOptionsForFormat(initialFormat, MODES.SIMPLE, requestedAsset).length
    ? requestedAsset : initialFormat === FORMATS.COMPARATIF_ETF
      ? (hasComparisonSubject(params.get('subject')) ? params.get('subject') : readPreference('comparison-subject', SUBJECT_ALEATOIRE, hasComparisonSubject))
      : SUBJECT_ALEATOIRE;
  const [format, setFormat] = useState(initialFormat);
  const [mode, setMode] = useState(MODES.SIMPLE);
  const [subject, setSubject] = useState(initialSubject);
  useEffect(() => { if (format === FORMATS.COMPARATIF_ETF) writePreference('comparison-subject', subject, hasComparisonSubject) }, [format, subject, hasComparisonSubject]);
  const [subjectB, setSubjectB] = useState(SUBJECT_ALEATOIRE);
  const [secondary, setSecondary] = useState(SUBJECT_ALEATOIRE);
  const [current, setCurrent] = useState(() => pickForSelection({
    format: initialFormat, subjectId: initialSubject, history: [],
    pouvoirAchat: { amount: 1000, startYear: 2015, paMode: 'brut', posteId: 'loyer' },
  }).item);
  const [history, setHistory] = useState(() => [current.id]);
  const [performanceCurrency, setPerformanceCurrency] = useState(() => readPreference('performance-currency', 'native', value => ['native', 'EUR', 'USD'].includes(value)));
  const supportsCurrency = [FORMATS.PERFORMANCE_DEPUIS, FORMATS.COMPARATIF_ETF].includes(current.format);
  const availableCurrencies = supportsCurrency
    ? (runtime.engine.getPerformanceCurrencies?.(current) ?? []) : [];
  const effectiveCurrency = availableCurrencies.includes(performanceCurrency) ? performanceCurrency : 'native';
  const publicationItem = useMemo(() => supportsCurrency
    ? { ...current, currency: effectiveCurrency } : current, [current, effectiveCurrency, supportsCurrency]);
  const [copied, setCopied] = useState(false);
  const [imageState, setImageState] = useState('idle');
  // Niveau(x) actuel(s) — Format "Il y a X ans" uniquement, un champ en mode Simple, deux en mode
  // Comparatif : jamais mémorisés ni ajoutés à l'historique/l'anti-répétition (cf. lib.js), remis
  // à zéro à chaque nouvelle génération, y compris quand ce format est atteint via "Aléatoire
  // (tous formats)" sans que l'utilisateur l'ait choisi explicitement.
  const [niveauActuel, setNiveauActuel] = useState("");
  const [niveauActuelB, setNiveauActuelB] = useState("");
  const renderPublicationImage = useCallback(() => runtime.images
    ? runtime.images.render(publicationItem)
    : renderFormatImage(publicationItem, niveauActuel, niveauActuelB), [runtime, publicationItem, niveauActuel, niveauActuelB]);
  // Pouvoir d'achat : les 4 paramètres de sélection manuelle, propres à ce format (pas de sujet/
  // secondaire ici, cf. lib.js) — persistent d'une génération à l'autre comme le reste des contrôles
  // de l'app, y compris à travers un changement de format puis un retour à celui-ci.
  const [paAmount, setPaAmount] = useState(1000);
  const [paAmountRaw, setPaAmountRaw] = useState("1000");
  const [paYear, setPaYear] = useState(2015);
  const [paMode, setPaMode] = useState("brut");
  const [paPoste, setPaPoste] = useState("loyer");
  const [paGrowth, setPaGrowth] = useState(null);

  const isMarketFormat = [FORMATS.ANNIVERSAIRE, FORMATS.PERFORMANCE_DEPUIS].includes(format);
  const isPouvoirAchat = format === FORMATS.POUVOIR_ACHAT;

  function resetSubjects() {
    setSubject(SUBJECT_ALEATOIRE);
    setSubjectB(SUBJECT_ALEATOIRE);
    setSecondary(SUBJECT_ALEATOIRE);
  }

  function handleSelectFormat(nextFormat) {
    setFormat(nextFormat);
    setMode(MODES.SIMPLE);
    // Le sujet précédent peut ne pas exister dans le nouveau format : on revient à "Aléatoire"
    // plutôt que de garder une sélection invalide sans que l'utilisateur s'en rende compte.
    resetSubjects();
  }

  function handleSelectMode(nextMode) {
    setMode(nextMode);
    // Les années en arrière / l'année de départ valides dépendent du mode (paire vs actif seul) :
    // retour à "Aléatoire" par sécurité plutôt que de garder une combinaison qui n'a plus de sens.
    resetSubjects();
  }

  function handleSelectSubject(setter, value) {
    setter(value);
    setSecondary(SUBJECT_ALEATOIRE);
  }

  // Une fois un sujet précis choisi (étape 2), "Générer" reste volontairement piocher sur CE
  // sujet (cf. commentaire pickForSelection dans lib.js — un sujet choisi précisément est censé
  // pouvoir être revu autant de fois qu'on veut). Signalé par un utilisateur le 29/08/2026 comme
  // paraissant "bloqué" faute d'un moyen visible de revenir à Aléatoire sans rouvrir les menus un
  // par un : ce bouton fait exactement ça, en un clic.
  const hasPreciseSelection =
    [subject, subjectB, secondary].some(value => value !== SUBJECT_ALEATOIRE);
  function handleResetSelection() {
    notifyPublication('Sélection réinitialisée.');
    resetSubjects();
  }

  function handleGenerate() {
    // Pouvoir d'achat : les 4 champs sont toujours déjà fixés (jamais de sujet/secondaire "Aléatoire"
    // en attente comme les autres formats) — génération directe à partir d'eux, jamais ajoutée à
    // l'historique (cf. lib.js pickForSelection). Le tirage aléatoire de CE format passe par son
    // propre bouton (handlePouvoirAchatRandom), jamais par "Générer".
    if (isPouvoirAchat) {
      const { item } = pickForSelection({
        format, history, pouvoirAchat: { amount: paAmount, startYear: paYear, paMode, posteId: paPoste, growthPct: paGrowth ?? undefined },
      });
      setCurrent(item);
      setCopied(false);
      return;
    }
    let selection;
    try { selection = pickForSelection({
      format, mode, subjectId: subject, subjectIdB: subjectB, secondaryId: secondary, history,
    }); } catch (error) { notifyPublication(error.message, 'error'); return; }
    const { item, addToHistory } = selection;
    if (addToHistory) setHistory((h) => [...h, item.id]);
    setCurrent(item);
    setCopied(false);
    setNiveauActuel("");
    setNiveauActuelB("");
  }

  // Tirage aléatoire propre à Pouvoir d'achat (bouton dédié dans ses contrôles, cf. JSX) : pioche
  // dans POOL_POUVOIR_ACHAT via pickNext, donc dans le même `history` global que tous les autres
  // formats — pas une anti-répétition séparée. Remplit les 4 champs avec la combinaison tirée, pour
  // que l'utilisateur voie exactement ce qui a été choisi (comme dans le simulateur d'origine) et
  // puisse la réutiliser/l'ajuster ensuite via "Générer" sans repiocher.
  function handlePouvoirAchatRandom() {
    const item = pickNext(FORMATS.POUVOIR_ACHAT, history);
    setHistory((h) => [...h, item.id]);
    setPaAmount(item.amount);
    setPaAmountRaw(String(item.amount));
    setPaYear(item.startYear);
    setPaGrowth(null);
    setPaMode(item.mode);
    if (item.mode === "par-poste" && item.posteId) setPaPoste(item.posteId);
    setCurrent(item);
    setCopied(false);
  }

  function handlePaAmountInput(raw) {
    setPaAmountRaw(raw);
    const n = parseFloat(raw.replace(",", "."));
    if (Number.isFinite(n) && n > 0) setPaAmount(n);
  }

  const isAnniversaire = current.format === FORMATS.ANNIVERSAIRE;
  const isComparatifCurrent = current.mode === MODES.COMPARATIF;
  // Les champs de saisie du niveau actuel (Comparatif) doivent nommer le VRAI actif auquel ils
  // correspondent (current.assetIdA/assetIdB), jamais une étiquette générique "actif 1"/"actif 2"
  // qui ne garantit pas de correspondre à l'ordre choisi par l'utilisateur dans les menus
  // déroulants (cf. bug du 29/08/2026 : niveau saisi pour le bon actif affiché sous le mauvais).
  const currentAssetA = isComparatifCurrent ? getMarketAsset(current.assetIdA) : null;
  const currentAssetB = isComparatifCurrent ? getMarketAsset(current.assetIdB) : null;
  const observationA = resolveAnniversaryLevel(isComparatifCurrent ? current.assetIdA : current.assetId, niveauActuel);
  const observationB = resolveAnniversaryLevel(current.assetIdB, niveauActuelB);
  const niveauActuelValide = !!observationA;
  const niveauActuelBValide = !!observationB;
  const records = useSelectedRecords(isAnniversaire ? [current.assetId, current.assetIdA, current.assetIdB] : [], runtime.records);
  // Conserver le sélecteur de formats, même si le tirage initial propose un ETF.
  // Aucun rendu papier historique ne doit pouvoir sortir de cet atelier.
  if (studio || current.format === FORMATS.COMPARATIF_ETF) {
    const search = !studio && current.themeId ? '?subject=' + encodeURIComponent(current.themeId) : ''
    return <>
      <PageHeader title={title ?? "Tweet Midi"} subtitle={description} />
      <p className="mb-2 text-xs font-semibold tracking-widest text-slate-500 uppercase">Étape 1 — Format</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Format">
        {SELECTOR_OPTIONS.map(opt => <Button key={opt}
          variant={opt === FORMATS.COMPARATIF_ETF ? 'primary' : 'secondary'}
          aria-pressed={opt === FORMATS.COMPARATIF_ETF}
          onClick={() => {
            if (opt === FORMATS.COMPARATIF_ETF) return
            setStudio(false)
            handleSelectFormat(opt)
            setCurrent(pickForSelection({ format: opt, history,
              pouvoirAchat: { amount: paAmount, startYear: paYear, paMode, posteId: paPoste, growthPct: paGrowth ?? undefined },
            }).item)
            setCopied(false)
          }}>{FORMAT_LABELS[opt]}</Button>)}
      </div>
      <Suspense fallback={<p role="status">Chargement du comparatif…</p>}>
        <ComparisonStudio search={search} embedded />
      </Suspense>
    </>
  }
  const text = records.ready ? buildTweetText(publicationItem, { niveauActuel, niveauActuelB }) : '';
  const missingLexiconData = records.ready && current.format === FORMATS.FICHE_LEXIQUE && !text;
  const copyDisabled = !records.ready || missingLexiconData ||
    (isAnniversaire && (!niveauActuelValide || (isComparatifCurrent && !niveauActuelBValide)));


  const status = getLengthStatus(text.length);
  const isLongFormat = current.format === FORMATS.FICHE_LEXIQUE || current.format === FORMATS.COMPARATIF_ETF;
  // Les fiches lexique et comparatifs ETF dépassent 280 caractères par nature : le palier
  // "warn" de getLengthStatus dit déjà "nécessite une note longue ou un thread" plutôt que
  // l'alerte rouge "danger" — on ne déclenche jamais le rouge pour un dépassement normal de ces
  // deux formats, seulement s'ils dépassaient vraiment le seuil "danger" (25000 caractères).
  const displayStatus =
    isLongFormat && status.level === "danger"
      ? status
      : isLongFormat && status.level !== "ok"
        ? { level: "warn", label: `${text.length} caractères — format long par nature (fiche/comparatif), pas un tweet simple` }
        : status;

  const subjectGroups = getSubjectsForFormat(format);
  // Pouvoir d'achat a ses propres contrôles dédiés (montant/année/mode/poste, cf. JSX), jamais le
  // sélecteur générique sujet/secondaire — pas de "sujet" au sens des autres formats.
  const showSubjectSelector = format !== FORMATS.ALEATOIRE && !isPouvoirAchat;
  const showSecondarySelector = isMarketFormat;
  const secondaryOptions = showSecondarySelector
    ? getSecondaryOptionsForFormat(format, mode, subject, mode === MODES.COMPARATIF ? subjectB : undefined)
    : [];

  async function handleCopy() {
    try {
      await copyPublicationText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // presse-papier indisponible (permissions navigateur) : on ignore silencieusement
    }
  }

  async function handleImageDownload() {
    setImageState('loading');
    try {
      await (runtime.images
        ? runtime.images.download(publicationItem)
        : downloadFormatImage(publicationItem, niveauActuel, niveauActuelB));
      setImageState('idle');
    } catch {
      setImageState('error'); notifyPublication('Impossible de préparer l’image. Réessaie.', 'error');
    }
  }

  // `excludeId`, mode Comparatif uniquement (cf. renderSubjectSelect ci-dessous) : l'actif déjà
  // choisi dans l'AUTRE menu déroulant n'apparaît plus du tout comme option ici — impossible de
  // sélectionner deux fois le même actif. Avant ce correctif, choisir le même actif des deux
  // côtés ne provoquait ni erreur ni avertissement : le filtre de pickForSelection ne trouvait
  // aucune paire correspondante et retombait silencieusement sur une paire aléatoire différente,
  // sans que l'utilisateur s'en rende compte (cf. audit du 29/08/2026).
  function renderSubjectSelect(id, value, onChange, excludeId) {
    const periodReason=format===FORMATS.ANNIVERSAIRE?getMarketAsset(value)?.anniversaryExclusionReason:null
    return <><AssetPicker id={id} label={id === 'subject-select-b' ? 'Actif B' : id === 'subject-select-a' ? 'Actif A' : 'Sujet'}
      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
      value={value} onChange={onChange} emptyOption={{ id: SUBJECT_ALEATOIRE, label: 'Aléatoire' }}
      items={subjectGroups.flatMap(group => group.items.filter(item => item.id !== excludeId).map(item => ({
        ...item, group: group.categorie ?? exposureGroup(item),
      })))} />{periodReason&&<p role="note" className="mt-2 text-xs text-slate-400">{periodReason}</p>}</>
  }

  return (
    <div>
      <PageHeader
        title={title ?? "Tweet Midi"}
        subtitle={description ?? "Dilemmes, Fiches lexique, Comparatifs ETF, Anniversaires de prix, Performances historiques et Pouvoir d'achat, prêts à publier pour le créneau midi — sans dépendre de l'actualité du jour."}
      />

      <ToolWorkspace renderImage={current.format === FORMATS.DILEMME ? undefined : renderPublicationImage} imageDisabled={copyDisabled} imageAlt={`Visuel ${title ?? "Tweet Midi"}`}>
        <div className="tool-settings">
          <Card className="flex flex-col gap-4 p-5">
            {initialFormat === FORMATS.ALEATOIRE && <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="block text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  Étape 1 — Format
                </label>
                {showSubjectSelector && hasPreciseSelection && (
                  <button
                    type="button"
                    onClick={handleResetSelection}
                    className="text-xs text-teal-400 underline decoration-dotted underline-offset-2 hover:text-teal-300"
                  >
                    ↺ Réinitialiser (retour à Aléatoire)
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {SELECTOR_OPTIONS.map((opt) => (
                  <Button
                    key={opt}
                    type="button"
                    variant={format === opt ? "primary" : "secondary"}
                    onClick={() => opt === FORMATS.COMPARATIF_ETF ? setStudio(true) : handleSelectFormat(opt)}
                    aria-pressed={format === opt}
                  >
                    {FORMAT_LABELS[opt]}
                  </Button>
                ))}
              </div>
            </div>}

            {initialFormat !== FORMATS.ALEATOIRE && hasPreciseSelection && <button type="button" onClick={handleResetSelection} className="text-xs text-teal-400 underline decoration-dotted underline-offset-2">↺ Réinitialiser (retour à Aléatoire)</button>}

            {format === FORMATS.ANNIVERSAIRE && (
              <details className="text-xs text-slate-400">
                <summary>{ANNIVERSAIRE_ELIGIBLE_ASSETS.length} actifs disponibles · pourquoi certaines absences ?</summary>
                <p className="mt-2">Prix, unités ou périodes non qualifiés : {ANNIVERSAIRE_EXCLUDED_ASSETS.map(a => a.label).join(', ')}.</p>
                {ANNIVERSAIRE_EXCLUDED_ASSETS.filter(a=>a.anniversaryCorporateActions?.length||a.anniversaryExclusionReason).map(a=><p key={a.id} className="mt-2">{a.anniversaryExclusionReason??anniversaryPriceComparisonIssue(a,'1900-01',resolveAnniversaryLevel(a.id,'')?.asOf??new Date())}</p>)}
              </details>
            )}

            {isMarketFormat && (
              <div>
                <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">Mode</label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={mode === MODES.SIMPLE ? "primary" : "secondary"}
                    onClick={() => handleSelectMode(MODES.SIMPLE)}
                    aria-pressed={mode === MODES.SIMPLE}
                  >
                    Simple
                  </Button>
                  <Button
                    type="button"
                    variant={mode === MODES.COMPARATIF ? "primary" : "secondary"}
                    onClick={() => handleSelectMode(MODES.COMPARATIF)}
                    aria-pressed={mode === MODES.COMPARATIF}
                  >
                    Comparatif (2 actifs)
                  </Button>
                </div>
              </div>
            )}

            {isPouvoirAchat && (
              <div className="flex flex-col gap-3 border-l-2 border-indigo-500/30 pl-3">
                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">
                    Étape {initialFormat === FORMATS.ALEATOIRE ? 2 : 1} — Montant
                  </label>
                  <div className="mb-2 flex flex-wrap gap-2">
                    {PA_AMOUNT_PRESETS.map((v) => (
                      <Button
                        key={v}
                        type="button"
                        variant={paAmount === v ? "primary" : "secondary"}
                        onClick={() => {
                          setPaAmount(v);
                          setPaAmountRaw(String(v));
                        }}
                      >
                        {v} €
                      </Button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    inputMode="decimal"
                    placeholder="Montant libre"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400"
                    value={paAmountRaw}
                    onChange={(e) => handlePaAmountInput(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">
                    Étape {initialFormat === FORMATS.ALEATOIRE ? 3 : 2} — Année de départ
                  </label>
                  <div className="mb-2 flex flex-wrap gap-2">
                    {PA_YEAR_PRESETS.map((y) => (
                      <Button
                        key={y}
                        type="button"
                        variant={paYear === y ? "primary" : "secondary"}
                        onClick={() => setPaYear(y)}
                      >
                        {y}
                      </Button>
                    ))}
                  </div>
                  <ChoicePicker
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400"
                    value={paYear}
                    onChange={(e) => setPaYear(parseInt(e.target.value, 10))}
                  >
                    {PA_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </ChoicePicker>
                  <p className="mt-1.5 text-[11px] text-slate-500">Comparé aux observations INSEE : prix {PRICE_OBSERVATION.label}, IRL {RENT_OBSERVATION.label}.{PRICE_OBSERVATION.provisional ? " Prix mensuels provisoires." : ""}</p>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">Mode</label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={paMode === "brut" ? "primary" : "secondary"}
                      onClick={() => { setPaMode("brut"); setPaGrowth(null); }}
                      aria-pressed={paMode === "brut"}
                    >
                      Revenu nécessaire
                    </Button>
                    <Button
                      type="button"
                      variant={paMode === "par-poste" ? "primary" : "secondary"}
                      onClick={() => { setPaMode("par-poste"); setPaGrowth(null); }}
                      aria-pressed={paMode === "par-poste"}
                    >
                      Par poste
                    </Button>
                    <Button type="button" variant={paMode === "erosion" ? "primary" : "secondary"}
                      onClick={() => { setPaMode("erosion"); setPaGrowth(null); }} aria-pressed={paMode === "erosion"}>
                      Budget inchangé
                    </Button>
                  </div>
                </div>

                {paMode === "par-poste" && (
                  <div>
                    <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">Poste</label>
                    <div className="flex flex-wrap gap-2">
                      {PA_POSTE_ORDER.map((id) => {
                        const p = PA_POSTES[id];
                        return (
                          <Button
                            key={id}
                            type="button"
                            variant={paPoste === id ? "primary" : "secondary"}
                            onClick={() => { setPaPoste(id); setPaGrowth(null); }}
                          >
                            {p.icon} {p.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(paMode === "brut" || (paMode === "par-poste" && paPoste === "alimentation")) && (
                  <div>
                    <label htmlFor="pa-growth" className="mb-2 block text-xs font-semibold text-slate-500">
                      {paMode === "brut" ? "Hausse de revenu testée (%)" : "Hausse du budget courses testée (%)"}
                    </label>
                    <input id="pa-growth" type="number" min="-99" step="any"
                      value={paGrowth ?? (paMode === "brut" ? 10 : 20)}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (event.target.value && Number.isFinite(value) && value > -100) setPaGrowth(value);
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <p className="mt-1 text-xs text-slate-500">Hypothèse de comparaison, modifiable.</p>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={handlePouvoirAchatRandom} className="w-full">
                  🔀 Aléatoire (cette combinaison)
                </Button>
              </div>
            )}

            {showSubjectSelector && mode === MODES.SIMPLE && (
              <div className="border-l-2 border-teal-500/30 pl-3">
                <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase" htmlFor="subject-select">
                  Étape {initialFormat === FORMATS.ALEATOIRE ? 2 : 1} — Sujet
                </label>
                {renderSubjectSelect("subject-select", subject, (v) => handleSelectSubject(setSubject, v))}
              </div>
            )}

            {showSubjectSelector && mode === MODES.COMPARATIF && (
              <div className="flex flex-col gap-3 border-l-2 border-teal-500/30 pl-3">
                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase" htmlFor="subject-select-a">
                    Étape {initialFormat === FORMATS.ALEATOIRE ? 2 : 1} — Actif 1
                  </label>
                  {renderSubjectSelect(
                    "subject-select-a", subject, (v) => handleSelectSubject(setSubject, v),
                    subjectB !== SUBJECT_ALEATOIRE ? subjectB : undefined,
                  )}
                </div>
                <div>
                  <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase" htmlFor="subject-select-b">
                    Actif 2
                  </label>
                  {renderSubjectSelect(
                    "subject-select-b", subjectB, (v) => handleSelectSubject(setSubjectB, v),
                    subject !== SUBJECT_ALEATOIRE ? subject : undefined,
                  )}
                </div>
              </div>
            )}

            {supportsCurrency && <div>
              <span className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase">Devise des performances</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Devise des performances">
                {['native', ...availableCurrencies].map(currency => <Button key={currency} type="button"
                  variant={effectiveCurrency === currency ? 'primary' : 'secondary'} aria-pressed={effectiveCurrency === currency}
                  onClick={() => { setPerformanceCurrency(currency); writePreference('performance-currency', currency, value => ['native', 'EUR', 'USD'].includes(value)); setCopied(false) }}>
                  {currency === 'native' ? 'Devise d’origine' : currency === 'EUR' ? 'Euros (EUR)' : 'Dollars (USD)'}
                </Button>)}
              </div>
              <p className="mt-2 text-xs text-slate-400">Le texte et l’image suivent la devise choisie. La série officielle dans cette devise est privilégiée lorsqu’elle est raccordée ; sinon, conversion aux taux historiques BCE de fin d’année, sans couverture de change.</p>
              {availableCurrencies.length < 2 && <p className="mt-1 text-xs text-slate-400">Le choix dépend des devises et de l’historique de change disponibles sur toute la période.</p>}
            </div>}

            {showSecondarySelector && (
              <div className="border-l-2 border-teal-500/30 pl-3">
                <label className="mb-2 block text-xs font-semibold tracking-widest text-slate-500 uppercase" htmlFor="secondary-select">
                  Étape {initialFormat === FORMATS.ALEATOIRE ? 3 : 2} — {SECONDARY_LABELS[format]}
                </label>
                <ChoicePicker
                  id="secondary-select"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
                  value={secondary}
                  onChange={(e) => setSecondary(e.target.value)}
                >
                  <option value={SUBJECT_ALEATOIRE}>🔀 Aléatoire</option>
                  {secondaryOptions.map((value) => (
                    <option key={value} value={value}>
                      {secondaryOptionLabel(format, value)}
                    </option>
                  ))}
                </ChoicePicker>
              </div>
            )}

            <Button type="button" variant="primary" onClick={handleGenerate} className="w-full">
              🔄 Générer
            </Button>

            <p className="text-xs text-slate-500">
              {history.length} tirage{history.length > 1 ? "s" : ""} aléatoire{history.length > 1 ? "s" : ""} cette session — pas de
              répétition tant que la bibliothèque n'a pas quasiment tourné une fois. Un sujet choisi précisément peut, lui, être
              revu autant de fois que tu veux.
            </p>
          </Card>
        </div>

        <div className="tool-preview">
          {!records.ready && <p role="status">{records.error ? <>L’historique n’a pas pu être chargé. <button onClick={records.retry}>Réessayer</button></> : 'Chargement de l’historique…'}</p>}
          {isMarketFormat && current && <Suspense fallback={null}><HistoricalContext asset={isComparatifCurrent ? currentAssetA : getMarketAsset(current.assetId)} /></Suspense>}
          <div className="flex flex-col gap-3 lg:sticky lg:top-4 lg:h-fit">
            <div className="publication-text-heading flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold tracking-widest text-slate-500 uppercase">Aperçu du tweet</h2>
                <span
                  className={`${BADGE_CLASS} ${FORMAT_BADGE_STYLES[current.format]}`}
                >
                  {FORMAT_LABELS[current.format]}
                  {isComparatifCurrent ? " · Comparatif" : ""}
                </span>
              </div>
              <span
                className={`${BADGE_CLASS} ${LENGTH_STATUS_STYLES[displayStatus.level]}`}
              >
                {displayStatus.label}
              </span>
            </div>

            {current.format === FORMATS.PERFORMANCE_DEPUIS && getSimulationHref(current.assetId) && (
              <Link className="text-sm text-emerald-300 underline underline-offset-4" to={getSimulationHref(current.assetId)}>
                Simuler un investissement sur cet actif
              </Link>
            )}

            {isAnniversaire && (
              <p className="text-sm font-semibold text-rose-200">
                {[isComparatifCurrent ? currentAssetA : getMarketAsset(current.assetId), ...(isComparatifCurrent ? [currentAssetB] : [])].filter(a => a?.anniversaryVariant).map(a => `${a.label} : ${a.anniversaryVariant}, en points.`).join(' ')}
              </p>
            )}

            {isAnniversaire && !isComparatifCurrent && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                <label className="mb-1.5 block text-xs font-semibold tracking-widest text-rose-300 uppercase" htmlFor="niveau-actuel">
                  Niveau de comparaison (modifiable)
                </label>
                <input
                  id="niveau-actuel"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="Ex. 64267"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400"
                  value={niveauActuel || observationA?.value || ""}
                  onChange={(e) => setNiveauActuel(e.target.value)}
                  title="Dernière observation datée disponible. Toute modification est identifiée comme une saisie manuelle."
                />
                <p className="mt-1.5 text-[11px] text-rose-300/80">
                  {observationA?.label ?? 'Observation automatique indisponible ou trop ancienne : saisir un niveau vérifié.'}
                  {observationA?.sourceUrl && <> · <a href={observationA.sourceUrl} target="_blank" rel="noreferrer" className="underline">Source</a></>}
                </p>
              </div>
            )}

            {isAnniversaire && isComparatifCurrent && (
              <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                <p className="text-[11px] text-rose-300/80">
                  Les observations gardent leur date propre. Toute modification est identifiée comme une saisie manuelle.
                </p>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-widest text-rose-300 uppercase" htmlFor="niveau-actuel-a">
                    Niveau actuel — {currentAssetA?.icon} {currentAssetA?.label} (modifiable)
                  </label>
                  <input
                    id="niveau-actuel-a"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400"
                    value={niveauActuel || observationA?.value || ""}
                    onChange={(e) => setNiveauActuel(e.target.value)}
                  />
                  <p className="mt-1 text-xs">{observationA?.label ?? 'Observation automatique indisponible : saisir un niveau vérifié.'}</p>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-widest text-rose-300 uppercase" htmlFor="niveau-actuel-b">
                    Niveau actuel — {currentAssetB?.icon} {currentAssetB?.label} (modifiable)
                  </label>
                  <input
                    id="niveau-actuel-b"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400"
                    value={niveauActuelB || observationB?.value || ""}
                    onChange={(e) => setNiveauActuelB(e.target.value)}
                  />
                  <p className="mt-1 text-xs">{observationB?.label ?? 'Observation automatique indisponible : saisir un niveau vérifié.'}</p>
                </div>
              </div>
            )}

            <pre className="min-h-[14rem] overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-slate-200">
              {text}
            </pre>

            {current.format === FORMATS.FICHE_LEXIQUE && <Suspense fallback={null}><LexiqueSources id={current.termeId} /></Suspense>}
            {missingLexiconData && <p role="alert">Données de référence indisponibles pour cette fiche.</p>}
            <WorkspaceActions>
            <Button type="button" onClick={handleCopy} disabled={copyDisabled} className="self-start">
              {copied ? "Copié ✓" : !records.ready ? "Chargement de l’historique…" : missingLexiconData ? "Copie indisponible" : copyDisabled ? "Renseigne le(s) niveau(x) actuel(s) pour copier" : "Copier le texte"}
            </Button>
            {(current.format === FORMATS.FICHE_LEXIQUE || current.format === FORMATS.COMPARATIF_ETF || current.format === FORMATS.PERFORMANCE_DEPUIS || isAnniversaire || current.format === FORMATS.POUVOIR_ACHAT) && (
              <Button type="button" variant="secondary" onClick={handleImageDownload} disabled={imageState === 'loading' || copyDisabled} className="self-start">
                {!records.ready ? 'Chargement de l’historique…' : missingLexiconData ? 'PNG indisponible' : copyDisabled ? 'Renseigne le(s) niveau(x) actuel(s) pour télécharger' : imageState === 'loading' ? 'Création du PNG…' : imageState === 'error' ? 'Réessayer le PNG' : 'Télécharger l’image PNG'}
              </Button>
            )}
            </WorkspaceActions>
          </div>
        </div>
      </ToolWorkspace>
    </div>
  );
}

import { instrumentSearchText, instrumentOption } from '../../data/asset-selection.js'
import { downloadImage } from '../../design-system/downloadImage.js'
import { investmentHistory } from './currency.js'
import { monthlyHistoryMethod } from '../../lib/performance-conventions.js'
import { useSelectedHistory } from '../../lib/useSelectedHistory.js'
import HistoricalContext from '../../design-system/HistoricalContext.jsx'
import { readPreference, writePreference } from '../../lib/publication-preferences.js'
import CrisisResult from './CrisisResult.jsx'
import { CRISES, compareCrisis, buildCrisisTweet } from './crisis.js'
const renderCrisisImage = async (...args) => (await import('./crisisImage.js')).renderCrisisImage(...args)
import { historyOptionLabel } from '../../data/history-selection.js'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import WorkspaceActions from '../../design-system/WorkspaceActions'
import AssetPicker from '../../design-system/AssetPicker'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import SettingsDetails from '../../design-system/SettingsDetails'
import { useEffect, useMemo, useState, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getAnnualPerformanceHref } from '../../data/simulation-links.js'
import {
  ASSETS, ASSET_ORDER, MONTHS_FULL, MONTHS_SHORT, YEARS, AMOUNT_PRESETS, DATE_PRESETS,
  getAssetMinDate, SPARSE_MONTHLY_DATA_IDS, INCONSISTENT_MONTHLY_DATA_IDS,
  REDUCED_CONFIDENCE_LAST_POINT, LATEST_YM,
} from '../../data/calculator-history.js'
import { derive, investmentBalance, fmtEUR, investmentVariation, pct, buildTweetText, ymIndex, sparseAssetSeries, applyPriceOverride, currencySymbol } from './lib'
import Sparkline from './Sparkline'
import VideoExport from './VideoExport.jsx'
const renderInvestmentImage = async (...args) => (await import('./imageExport.js')).renderInvestmentImage(...args)
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import './investment-calculator.css'

const INITIAL_STATE = {
  currency: 'EUR',
  scenario: 'standard',
  crisisId: 'covid',
  assetId: 'bitcoin',
  startYear: 2020,
  startMonth: 1,
  amountRaw: '1000',
  mode: 'lump',
  customLabel: '',
  customStart: '',
  customEnd: '',
  overridePriceRaw: '',
}

function validSavedSettings(value) {
  return value && typeof value === 'object' && ['standard', 'crisis'].includes(value.scenario)
    && (value.assetId === 'custom' || Object.hasOwn(ASSETS, value.assetId)) && ['lump', 'dca'].includes(value.mode)
    && CRISES.some(crisis => crisis.id === value.crisisId)
    && Number.isInteger(value.startYear) && value.startYear >= 1900 && value.startYear <= new Date().getFullYear()
    && Number.isInteger(value.startMonth) && value.startMonth >= 1 && value.startMonth <= 12
    && ['crisisId', 'amountRaw', 'customLabel', 'customStart', 'customEnd', 'overridePriceRaw'].every(key => typeof value[key] === 'string' && value[key].length <= 100)
}

function CompareItem({ label, value, deltaVal, currency, highlight, sign }) {
  return (
    <div className={`ic-compare-item${highlight ? ' highlight' : ''}`}>
      <p className="ic-compare-label">{label}</p>
      <p className="ic-compare-value">{fmtEUR(value, currency)}</p>
      <p className={`ic-compare-delta ${deltaVal >= 0 ? 'pos' : 'neg'}`}>{investmentVariation(deltaVal, sign)}</p>
    </div>
  )
}

function ResultCard({ state, d, copied, onCopy }) {
  const [exportMode, setExportMode] = useState('simple')
  const [imageLoading, setImageLoading] = useState(false)
  const [imageError, setImageError] = useState('')
  const current = useRef(state)
  useEffect(() => {
    current.current = state
    setImageError('')
    return () => { current.current = null }
  }, [state])

  async function showImage() {
    setImageLoading(true); setImageError('')
    try {
      const canvas = await renderInvestmentImage(state, d)
      if (current.current !== state) return
      downloadImage(canvas, `investissement-${state.assetId}-${d.effectiveMode}.png`)
    } catch (error) { setImageError(error.message || 'Création de l’image impossible. Réessaie.') }
    finally { setImageLoading(false) }
  }

  const asset = d.isCustom ? null : d.asset ?? ASSETS[state.assetId]
  const monthlyIndex = INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId)
  const assetLabel = d.isCustom ? state.customLabel || 'cet actif' : asset.label
  // Actif coté en dollars (Amazon, S&P 500, Or...) : montant/résultat/comparaisons restent dans
  // cette devise plutôt que mélangés avec un € qui donnerait un faux air de conversion (demande
  // utilisateur du 22/09/2026, plutôt qu'une conversion EUR/USD historique — cf. commentaire sur
  // ic-compare-note plus bas pour Livret A/Inflation, qui restent des produits en euros).
  const currency = d.isCustom ? 'EUR' : asset.currency
  const balance = investmentBalance(d.result, currency)
  const gainPct = pct(d.result.finalValue, d.result.totalInvested)
  const livretPct = d.livretA ? pct(d.livretA.finalValue, d.livretA.totalInvested) : null
  const inflPct = d.inflation ? pct(d.inflation.finalValue, d.inflation.totalInvested) : null
  const monthShort = MONTHS_SHORT[parseInt(d.startYm.split('-')[1], 10) - 1]
  const yearLabel = d.startYm.split('-')[0]
  const endLabel = `${MONTHS_SHORT[Number(d.endYm.split('-')[1]) - 1]} ${d.endYm.split('-')[0]}`
  const observedMonths = asset ? asset.points.filter((point) => ymIndex(point.date) >= ymIndex(d.startYm) && ymIndex(point.date) <= ymIndex(d.endYm)).length : 0
  const simulatedMonths = asset ? ymIndex(d.endYm) - ymIndex(d.startYm) + 1 : 0

  // Vidéo uniquement : série réduite aux vrais points pour un actif à grain annuel (DCA bloqué,
  // donc toujours en mode lump ici) — la grille mensuelle complète de d.result (utilisée pour le
  // Sparkline statique et les stats, INCHANGÉE) rendait mal animée sur ces actifs (retour
  // utilisateur du 14/09/2026, cf. sparseAssetSeries dans lib.js pour le détail).
  const videoResult =
    !d.isCustom && SPARSE_MONTHLY_DATA_IDS.has(state.assetId) && d.effectiveMode !== 'dca'
      ? applyPriceOverride(sparseAssetSeries(asset.points, d.startYm, d.endYm, d.amount), asset.points, state.overridePriceRaw, d.endYm)
      : d.result

  return (
    <div className="ic-card">
      <div className="ic-card-head">
        <div className="ic-card-head-left">
          <div className="ic-asset-badge">{d.isCustom ? '✎' : asset.icon}</div>
          <div>
            <h2>{assetLabel}</h2>
            <p className="ic-period">
              {monthShort} {yearLabel} → {endLabel}{state.overridePriceRaw !== '' && !d.isCustom ? ' (prix saisi)' : ''}
            </p>
          </div>
        </div>
        <span className="ic-mode-pill">{d.effectiveMode === 'dca' ? 'DCA mensuel' : 'Versement unique'}</span>
      </div>

      {!d.isCustom && state.overridePriceRaw === '' && getAnnualPerformanceHref(state.assetId) && (
        <p className="text-sm my-3">
          <Link className="text-emerald-300 underline underline-offset-4" to={getAnnualPerformanceHref(state.assetId)}>
            Voir les performances annuelles de cet actif
          </Link>
        </p>
      )}

      <div className="ic-hero">
        <p className="ic-hero-label">
          {d.effectiveMode === 'dca' ? (
            <>
              Avec <b>{fmtEUR(d.amount, currency)}/mois</b> placés, ton capital serait devenu :
            </>
          ) : (
            <>
              Tes <b>{fmtEUR(d.amount, currency)}</b> seraient devenus :
            </>
          )}
        </p>
        <p className="ic-hero-number">{fmtEUR(d.result.finalValue, currency)}</p>
        <div className="ic-hero-sub">
          <span className={`ic-delta-pill ${gainPct >= 0 ? 'pos' : 'neg'}`}>{investmentVariation(gainPct, balance.sign)} sur les versements</span>
          <span className="ic-gain-abs">
            {balance.label} · {fmtEUR(d.result.totalInvested, currency)} {d.result.totalInvested > 1 ? 'investis' : 'investi'}
          </span>
        </div>
      </div>

      {!d.isCustom && <div className="ic-chart-wrap">
        <div className="ic-chart-legend">
          <span className="ic-legend-item">
            <span className="ic-legend-swatch" style={{ background: '#2dd4bf' }} />
            {assetLabel}
          </span>
          <span className="ic-legend-item">
            <span className="ic-legend-swatch" style={{ background: '#5b6688', opacity: 0.8 }} />
            Capital investi
          </span>
        </div>
        <Sparkline series={d.result.series} invested={d.result.invested} />
        <HistoricalContext asset={asset} assetId={state.assetId} minDate={asset ? getAssetMinDate(state.assetId) : null} />
      </div>}

      <div className="ic-compare">
        <CompareItem label={assetLabel} value={d.result.finalValue} deltaVal={gainPct} sign={balance.sign} currency={currency} highlight />
        {currency === 'EUR' ? (
          <>
            {d.livretA && <CompareItem label="Livret A (indicatif)" value={d.livretA.finalValue} deltaVal={livretPct} currency="EUR" />}
            {d.inflation ? <CompareItem label="Panier de dépenses (inflation indicative)" value={d.inflation.finalValue} deltaVal={inflPct} currency="EUR" />
              : <p className="ic-compare-note">Le repère d’inflation attend les données INSEE pour toute la période.</p>}
          </>
        ) : (
          // Livret A et inflation sont des repères français en euros : les afficher à côté d'un
          // montant en dollars donnerait l'illusion d'une comparaison directe alors qu'aucun taux de
          // change n'est appliqué (demande utilisateur du 22/09/2026 — même principe que le montant
          // simulé, jamais mélanger deux devises sans le dire).
          <p className="ic-compare-note">
            Comparaison Livret A / inflation non affichée : la série de {assetLabel} est en {currency},
            sans conversion vers les euros des repères d’épargne français.
          </p>
        )}
      </div>

      <p className="ic-method-note">
        {asset && <>Série en {currency} : {observedMonths} points présents dans le code sur {simulatedMonths} mois de simulation. {observedMonths < simulatedMonths ? 'Les mois sans point sont interpolés entre les points connus. ' : ''}{state.overridePriceRaw !== '' ? 'Le dernier prix a été saisi manuellement. ' : ''}</>}
        Le versement unique achète au prix de départ ; en DCA, chaque versement mensuel achète au prix du mois. Le pourcentage rapporte le gain ou la perte à la somme versée, sans annualisation. Le panier de dépenses illustre la hausse des prix : ce n'est pas un placement. Le Livret A suit les taux en vigueur, avec versements en fin de mois, intérêts courus inclus et capitalisation annuelle. Comparaison indicative pour un livret initialement vide, omise si un versement dépasse le plafond de 22 950 € ou si les taux manquent. L’inflation suit les variations mensuelles INSEE publiées depuis 2017 (arrondies), et les moyennes annuelles avant 2017.
        {asset?.methodNote ? ` ${asset.methodNote}` : ''}
        {asset && <> {monthlyHistoryMethod(asset)} {asset.returnNote}</>}
        {monthlyIndex ? ' Pour cet indice, la simulation part d’une clôture de décembre et relie uniquement les points annuels vérifiés ; elle ne représente pas la performance nette d’un ETF précis.' : ''}
      </p>

      {exportMode === 'simple' && <details><summary>Lire le texte du post</summary>
        <p style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{buildTweetText(state, d)}</p>
      </details>}
      <div className="ic-card-footer">
        <p className="ic-disclaimer">
          Éducation financière, pas un conseil en investissement. Données historiques parfois approximatives, frais de courtage et fiscalité non pris en compte. Les performances passées ne préjugent pas des performances futures.
        </p>
        <WorkspaceActions>
          {exportMode === 'simple' && <Button type="button" onClick={onCopy}>
            {copied === 'done' ? '✓ Copié' : copied === 'error' ? 'Copie impossible' : '𝕏 Copier le texte du post'}
          </Button>}
          <Button type="button" variant="secondary" onClick={showImage} disabled={imageLoading}>{imageLoading ? 'Création de l’image…' : '📊 Télécharger une image'}</Button>
        </WorkspaceActions>
        {imageError && <p role="alert">{imageError}</p>}
        <VideoExport
          onModeChange={setExportMode}
          videoParams={{
            series: videoResult.series,
            invested: videoResult.invested,
            sourceCredit: asset?.sourceCredit,
            assetLabel: `${d.isCustom ? '✎' : asset.icon} ${assetLabel}`,
            periodLabel: `${monthShort} ${yearLabel} → ${endLabel}`,
            modeLabel: d.effectiveMode === 'dca' ? 'DCA MENSUEL' : 'VERSEMENT UNIQUE',
            totalInvested: videoResult.totalInvested,
            finalValue: videoResult.finalValue,
            gainPct,
            currency,
          }}
          filenameBase={`investissement-${d.isCustom ? 'actif' : state.assetId}-${d.effectiveMode}`}
          comparativeInputs={{
            currency: state.currency ?? 'native',
            amount: d.amount,
            startYm: d.startYm,
            endYm: d.endYm,
            mode: d.effectiveMode,
            periodLabel: `${monthShort} ${yearLabel} → ${endLabel}`,
            modeLabel: d.effectiveMode === 'dca' ? 'DCA MENSUEL' : 'VERSEMENT UNIQUE',
            defaultAssetId: !d.isCustom ? state.assetId : undefined,
            // Reporte le "prix à jour" saisi dans le formulaire Simple, pour que la vidéo Comparatif
            // affiche la même valeur finale que l'aperçu statique quand cet actif y est comparé —
            // au lieu de retomber silencieusement sur le dernier point de data.js (cf. lib.js/
            // applyPriceOverride et computeComparativeSeries dans videoExport.js).
            overrideAssetId: !d.isCustom ? state.assetId : undefined,
            overridePriceRaw: !d.isCustom ? state.overridePriceRaw : '',
          }}
        />
      </div>

    </div>
  )
}

export default function App() {
  const { search } = useLocation()
  const params=new URLSearchParams(search)
  if(params.has('asset')&&!ASSET_ORDER.includes(params.get('asset')))return <main><h1>Calculateur d’investissement</h1><p role="alert">Le support demandé est indisponible. Aucun autre actif n’a été substitué.</p><Link to="/calculateur-investissement">Choisir un support</Link></main>
  return <InvestmentWorkspace key={search} search={search} />
}

function InvestmentWorkspace({ search }) {
  const [state, setState] = useState(() => {
    const params = new URLSearchParams(search)
    const requested=params.get('asset')
    const assetId=ASSET_ORDER.includes(requested)?requested:null
    if (!assetId) return { ...INITIAL_STATE, ...readPreference('investment-settings', INITIAL_STATE, validSavedSettings) }
    const minDate = getAssetMinDate(assetId)
    const maxDate = ASSETS[assetId].points.at(-1).date
    // Keep the preferred currency. Dates must remain within this exact history.
    // the annual tool's December-to-December period is not a monthly start date.
    const preferredDate = minDate > '2020-01' ? minDate : '2020-01'
    const date = preferredDate > maxDate ? maxDate : preferredDate
    const saved = readPreference('investment-settings', INITIAL_STATE, validSavedSettings)
    return { ...INITIAL_STATE, currency: saved.currency ?? 'EUR', assetId, startYear: Number(date.slice(0, 4)), startMonth: Number(date.slice(5)) }
  })
  useEffect(() => { writePreference('investment-settings', state, validSavedSettings) }, [state])
  const history=useSelectedHistory(state.assetId)
  if(!history.ready)return <section className="ic-history-loading" aria-busy={!history.error}><p role="status">{history.error?'L’historique n’a pas pu être chargé.':'Chargement de l’historique…'}</p>{history.error&&<><Button onClick={history.retry}>Réessayer</Button><AssetPicker label="Choisir un actif" value={state.assetId} onChange={assetId=>setState({...state,assetId})} items={ASSET_ORDER.map(id=>({id,label:historyOptionLabel(id,ASSETS[id]),isin:ASSETS[id].isin,group:exposureGroup(ASSETS[id])}))}/></>}</section>
  return <InvestmentEditor state={state} setState={setState}/>
}
function InvestmentEditor({state,setState}){
  const [copied, setCopied] = useState('idle')

  const crisisMode = state.scenario === 'crisis'
  const isCustom = state.assetId === 'custom'
  const monthlyIndex = !isCustom && INCONSISTENT_MONTHLY_DATA_IDS.has(state.assetId)
  const effectiveMode = isCustom || monthlyIndex ? 'lump' : state.mode
  // Actif coté en dollars (Amazon, S&P 500, Or...) : formulaire de saisie dans cette devise plutôt
  // que mélangé avec un € qui donnerait un faux air de conversion (demande utilisateur du
  // 22/09/2026) — cf. le même choix dans ResultCard et videoExport.js.
  const currency = isCustom ? 'EUR' : (['EUR','USD'].includes(state.currency) ? state.currency : ASSETS[state.assetId].currency)
  const amount = parseFloat(state.amountRaw) || 0
  // Un champ vide (ou un texte non numérique, que le navigateur vide automatiquement) n'est pas
  // une erreur : c'est l'état neutre avant saisie. Un montant réellement saisi à 0 ou en négatif,
  // en revanche, ne doit jamais atteindre le calcul de performance — pct() ne peut pas distinguer
  // "pas encore de montant" de "montant invalide saisi" si on la laisse recevoir cette valeur.
  const amountInvalid = state.amountRaw !== '' && amount < 1
  // Même logique pour l'actif "Autre" (saisie manuelle) : computeCustomSeries() (lib.js) fait
  // retomber son ratio à 1 dès que customStart <= 0, qu'il soit vide (pas encore saisi, état
  // neutre légitime) ou réellement invalide (0/négatif saisi) — indiscernable une fois dans
  // lib.js. On bloque donc ici, avant que la valeur invalide n'atteigne le calcul.
  const customStartInvalid = isCustom && state.customStart !== '' && parseFloat(state.customStart) <= 0
  const customEndInvalid = isCustom && state.customEnd !== '' && parseFloat(state.customEnd) <= 0
  // Même protection que côté Tweet Midi (getAssetMinDate, importé de data.js — pas une nouvelle
  // règle redéfinie ici) : LVMH n'a de points réellement vérifiés qu'à partir de 2020-12, les
  // points 2015-01 à 2019-10 étant explicitement marqués "NON VÉRIFIÉS... valeurs illustratives"
  // dans data.js. Le Calculateur n'appliquait cette protection nulle part avant le 04/09/2026 —
  // une date de départ antérieure au plancher calculait silencieusement sur ces points illustratifs.
  const assetMinDate = !isCustom ? getAssetMinDate(state.assetId) : null
  const startYm = state.startYear + '-' + (state.startMonth < 10 ? '0' + state.startMonth : state.startMonth)
  const historyDateIssue = !isCustom ? ASSETS[state.assetId].historyExclusionReasons?.[startYm] : null
  const lastAvailableYm = isCustom ? null : ASSETS[state.assetId].points.at(-1).date
  const startDateAfterLast = !isCustom && ymIndex(startYm) > ymIndex(lastAvailableYm)
  const indexStartInvalid = monthlyIndex && state.startMonth !== 12
  const startDateInvalid = (assetMinDate !== null && ymIndex(startYm) < ymIndex(assetMinDate)) || startDateAfterLast || indexStartInvalid
  const assetMinDateLabel = assetMinDate ? `${MONTHS_SHORT[parseInt(assetMinDate.split('-')[1], 10) - 1]} ${assetMinDate.split('-')[0]}` : null
  // Badge de confiance visible en UI (pas seulement en commentaire de code), à la demande de
  // l'utilisateur (audit "outils" du 14/09/2026) : vrai dès que le plancher vérifié (assetMinDate)
  // est postérieur au tout premier point brut de l'actif — jamais un id codé en dur, pour que
  // tout futur ajout à VERIFIED_MIN_DATE_OVERRIDES déclenche automatiquement le même badge.
  const hasTruncatedHistory = !isCustom && assetMinDate !== null && assetMinDate !== ASSETS[state.assetId].points[0].date
  // Prix actualisé (saisie manuelle, optionnelle) : mêmes règles que montant/customStart/customEnd
  // — vide = état neutre (on garde le dernier niveau connu), une valeur réellement saisie à 0 ou
  // en négatif ne doit jamais atteindre le calcul.
  const overridePriceInvalid = !isCustom && state.overridePriceRaw !== '' && !(parseFloat(state.overridePriceRaw) > 0)
  const hasValidOverride = !isCustom && !overridePriceInvalid && state.overridePriceRaw !== ''
  const calculation = useMemo(() => { try { return { data: crisisMode ? null : derive(state) } } catch (error) { return { error: error.message, data: null } } }, [state, crisisMode])
  const currencyStart = crisisMode ? CRISES.find(c => c.id === state.crisisId).dates[0] : startYm
  const currencyOptions = isCustom ? [] : ['EUR', 'USD'].filter(target => {
    try {
      investmentHistory(ASSETS[state.assetId], target, currencyStart, lastAvailableYm)
      return true
    } catch { return false }
  })
  const resultBlocked = Boolean(calculation.error) || !amount || amountInvalid || (isCustom && (!state.customStart || !state.customEnd || customStartInvalid || customEndInvalid)) || (!crisisMode && (startDateInvalid || overridePriceInvalid))
  const d = calculation.data
  // Bloqué (pas juste un avertissement) : cf. SPARSE_MONTHLY_DATA_IDS dans data.js — ethereum/cac40/lvmh
  // n'ont que des points annuels sur leur plage utilisable, donc un DCA mensuel sur l'un d'eux
  // interpolerait la quasi-totalité des mois plutôt que d'utiliser une vraie clôture mensuelle. Seul
  // le versement unique reste possible pour ces actifs (même règle que le mode Comparatif de la vidéo,
  // cf. getComparativeAssetIssue dans videoExport.js — réutilisée ici, pas redéfinie).
  const sparseDcaAsset = !isCustom && (SPARSE_MONTHLY_DATA_IDS.has(state.assetId) || monthlyIndex)
  // Dernier point RÉELLEMENT en base pour l'actif choisi (jamais LATEST_YM en dur : pour
  // stoxx600/sp500/msciWorld, le dernier point réel est antérieur d'un mois, cf.
  // data.js — donner LATEST_YM ici afficherait une date à laquelle ce prix n'est pas vérifié).
  // Réutilisé à la fois pour la ligne "dernier niveau connu" (étape 1) et pour le rappel de fin de
  // série en mode DCA (étape 4) — utilisateur demande explicitement à voir ce mois pour le DCA, afin
  // de savoir quand redonner des clôtures fraîches plutôt que de laisser la simulation dater
  // silencieusement au fil du temps.
  const lastPoint = !isCustom ? ASSETS[state.assetId].points[ASSETS[state.assetId].points.length - 1] : null
  const lastPointLabel = lastPoint ? `${MONTHS_FULL[parseInt(lastPoint.date.split('-')[1], 10) - 1]} ${lastPoint.date.split('-')[0]}` : null

  const crisisComparison = useMemo(() => crisisMode && compareCrisis({ assetId: state.assetId, crisisId: state.crisisId, amount: amountInvalid ? 0 : amount, mode: effectiveMode, currency: state.currency }), [crisisMode, state.assetId, state.crisisId, amount, amountInvalid, effectiveMode, state.currency])

  const set = (patch) => { setCopied('idle'); setState(s => ({ ...s, ...patch })) }

  async function handleCopy() {
    const text = crisisMode ? buildCrisisTweet(crisisComparison) : buildTweetText(state, d)
    try {
      await copyPublicationText(text)
      setCopied('done')
    } catch {
      setCopied('error')
    }
    setTimeout(() => setCopied('idle'), 2000)
  }

  return (
    <div className="ic-scope">
      <PageHeader
        title="Et si tu avais investi ?"
        subtitle={`Simulateur d'éducation financière — données arrêtées au plus tard en ${MONTHS_FULL[Number(LATEST_YM.split('-')[1]) - 1]} ${LATEST_YM.split('-')[0]}.`}
      />

      <ToolWorkspace reserveActionSpace className="ic-layout" renderImage={() => crisisMode ? renderCrisisImage(crisisComparison) : renderInvestmentImage(state, d)} imageDisabled={resultBlocked || (crisisMode && !crisisComparison.available)} imageAlt={crisisMode || resultBlocked ? 'Graphique du placement' : 'Graphique du placement · ' + investmentBalance(d.result, d.currency).label}>
        <div className="ic-panel tool-settings"><Button variant="secondary" onClick={() => setState(INITIAL_STATE)}>Réinitialiser les réglages</Button>
          <div>
            <p className="ic-eyebrow">Scénario</p>
            <div className="ic-segmented">
              <button type="button" aria-pressed={!crisisMode} className={!crisisMode ? 'active' : ''} onClick={() => set({ scenario: 'standard' })}>Date libre</button>
              <button type="button" aria-pressed={crisisMode} className={crisisMode ? 'active' : ''} onClick={() => set({ scenario: 'crisis' })}>Mauvais moment</button>
            </div>
          </div>
          {crisisMode && <div>
            <p className="ic-eyebrow">Crise à comparer</p>
            <ChoicePicker className="ic-control" aria-label="Crise à comparer" value={state.crisisId} onChange={e => set({ crisisId: e.target.value })}>
              {CRISES.map(crisis => <option value={crisis.id} key={crisis.id}>{crisis.label}</option>)}
            </ChoicePicker>
            <p className="ic-hint">Compare trois départs : avant, pendant et après la crise.</p>
          </div>}
          {!isCustom && <label>Devise de l’investissement <ChoicePicker aria-label="Devise de l’investissement" value={state.currency ?? 'native'} onChange={e => set({ currency: e.target.value })}><option value="native">Devise d’origine ({ASSETS[state.assetId].currency})</option>{['EUR','USD'].map(c => <option key={c} value={c} disabled={!currencyOptions.includes(c)}>{c === 'EUR' ? 'Euros (EUR)' : 'Dollars (USD)'}</option>)}</ChoicePicker></label>}
          {!isCustom && state.currency !== 'native' && !currencyOptions.includes(currency) && <p role="alert">Historique ou change incomplet en {currency} depuis {currencyStart}. Choisissez la devise d’origine ({ASSETS[state.assetId].currency}) ou une autre période.</p>}
          {isCustom && <p className="ic-hint">Saisie manuelle en euros uniquement. Votre choix de devise sera conservé pour les autres actifs.</p>}
          {calculation.error && <p role="alert">{calculation.error}</p>}
          <div>
            <p className="ic-eyebrow">Actif</p>
            <div className="ic-field">
              <div className="ic-select-wrap">
                <AssetPicker className="ic-control" label="Choisir un actif" value={state.assetId}
                  items={ASSET_ORDER.map(id => ({ id, isin:ASSETS[id].isin, search:instrumentSearchText(ASSETS[id]), label: historyOptionLabel(id, ASSETS[id]), group: instrumentOption(ASSETS[id]).group }))}
                  emptyOption={{ id: 'custom', label: 'Autre (saisie manuelle)' }}
                  onChange={(id) => {
                    const requestedStart = `${state.startYear}-${String(state.startMonth).padStart(2, '0')}`
                    const min = id === 'custom' ? requestedStart : getAssetMinDate(id)
                    const max = id === 'custom' ? requestedStart : ASSETS[id].points.at(-1).date
                    const start = requestedStart < min ? min : requestedStart > max ? max : requestedStart
                    set({
                      assetId: id,
                      overridePriceRaw: '',
                      startYear: Number(start.slice(0, 4)),
                      startMonth: INCONSISTENT_MONTHLY_DATA_IDS.has(id) ? 12 : Number(start.slice(5)),
                      mode: id !== 'custom' && (SPARSE_MONTHLY_DATA_IDS.has(id) || INCONSISTENT_MONTHLY_DATA_IDS.has(id)) ? 'lump' : state.mode,
                    })
                  }} />
              </div>
              {hasTruncatedHistory && (
                <p className="ic-field-warning" title={`Les points antérieurs à ${assetMinDateLabel} restent affichés dans le graphique mais ne sont jamais utilisés pour un calcul.`}>
                  ⚠️ Données {ASSETS[state.assetId].label} non vérifiées avant {assetMinDateLabel} (valeurs illustratives) — simulation bloquée avant cette date.
                </p>
              )}
              {!isCustom && lastPoint && (
                <>
                  <p className="ic-current-level">
                    📍 Dernier niveau connu :{' '}
                    <strong>{(ASSETS[state.assetId].priceUnit === 'points' || ASSETS[state.assetId].levelUnit === 'performance-points') ? `${lastPoint.price.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} points` : fmtEUR(lastPoint.price, ASSETS[state.assetId].currency)}</strong>
                    {' '}(au {lastPointLabel})
                  </p>
                  {REDUCED_CONFIDENCE_LAST_POINT[state.assetId] && (
                    <p className="ic-field-warning">⚠️ {REDUCED_CONFIDENCE_LAST_POINT[state.assetId]}</p>
                  )}
                  {ASSETS[state.assetId].allowPriceOverride===false && state.overridePriceRaw && <button type="button" className="ic-control" onClick={() => set({overridePriceRaw:''})}>Effacer le prix saisi</button>}
                  {!crisisMode && ASSETS[state.assetId].allowPriceOverride!==false && <SettingsDetails title="Actualiser le prix" summary={state.overridePriceRaw ? `Prix saisi : ${state.overridePriceRaw}` : 'Facultatif'}>
                    <input
                      className="ic-control"
                      type="number"
                      min="0"
                      step="any"
                      placeholder={`Prix en ${ASSETS[state.assetId].currency} (optionnel) — sinon ${lastPoint.price}`}
                      value={state.overridePriceRaw}
                      onChange={(e) => set({ overridePriceRaw: e.target.value })}
                      aria-invalid={overridePriceInvalid}
                    />
                    {overridePriceInvalid && <p className="ic-field-error">Le prix à jour doit être supérieur à 0.</p>}
                    {!overridePriceInvalid && state.overridePriceRaw !== '' && (
                      <p className="ic-hint">
                        Le prix saisi revalorise les parts acquises ; les versements restent arrêtés au dernier mois documenté ({lastPointLabel}). Vérifie ce prix avant publication.
                      </p>
                    )}
                  </SettingsDetails>}
                </>
              )}
              {isCustom && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                  <input
                    className="ic-control"
                    type="text"
                    placeholder="Nom de l'actif"
                    value={state.customLabel}
                    onChange={(e) => set({ customLabel: e.target.value })}
                  />
                  <div className="ic-row2">
                    <div>
                      <input
                        className="ic-control"
                        type="number"
                        placeholder="Prix de départ"
                        value={state.customStart}
                        onChange={(e) => set({ customStart: e.target.value })}
                        aria-invalid={customStartInvalid}
                      />
                      {customStartInvalid && <p className="ic-field-error">Le prix de départ doit être supérieur à 0.</p>}
                    </div>
                    <div>
                      <input
                        className="ic-control"
                        type="number"
                        placeholder="Prix actuel"
                        value={state.customEnd}
                        onChange={(e) => set({ customEnd: e.target.value })}
                        aria-invalid={customEndInvalid}
                      />
                      {customEndInvalid && <p className="ic-field-error">Le prix actuel doit être supérieur à 0.</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {!crisisMode && <div>
            <p className="ic-eyebrow">Date de départ</p>
            <div className="ic-row2">
              <div className="ic-select-wrap">
                <ChoicePicker
                  aria-label="Mois de départ"
                  className="ic-control"
                  value={state.startMonth}
                  onChange={(e) => set({ startMonth: parseInt(e.target.value, 10) })}
                  aria-invalid={startDateInvalid || Boolean(historyDateIssue)}
                  aria-describedby={historyDateIssue ? 'ic-history-date-issue' : undefined}
                >
                  {MONTHS_FULL.map((mn, i) => (
                    <option key={mn} value={i + 1}>
                      {mn}
                    </option>
                  ))}
                </ChoicePicker>
              </div>
              <div className="ic-select-wrap">
                <ChoicePicker
                  aria-label="Année de départ"
                  className="ic-control"
                  value={state.startYear}
                  onChange={(e) => set({ startYear: parseInt(e.target.value, 10) })}
                  aria-invalid={startDateInvalid || Boolean(historyDateIssue)}
                  aria-describedby={historyDateIssue ? 'ic-history-date-issue' : undefined}
                >
                  {YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </ChoicePicker>
              </div>
            </div>
            <div className="ic-chips">
              {DATE_PRESETS.map((dp) => (
                <button
                  key={dp.label}
                  type="button"
                  className={`ic-chip${dp.y === state.startYear && dp.m === state.startMonth ? ' active' : ''}`}
                  onClick={() => set({ startYear: dp.y, startMonth: dp.m })}
                >
                  {dp.label}
                </button>
              ))}
            </div>
            {historyDateIssue && <p id="ic-history-date-issue" className="ic-field-error">{historyDateIssue}</p>}
            {startDateInvalid && (
              <p className="ic-field-error">
                {startDateAfterLast
                  ? `Aucune donnée ${ASSETS[state.assetId].label} à cette date — choisis un mois au plus tard en ${lastPointLabel}.`
                  : indexStartInvalid
                    ? `Pour ${ASSETS[state.assetId].label}, choisis décembre : les autres mois de l'historique ne sont pas comparables aux clôtures annuelles recalées.`
                    : `Données ${ASSETS[state.assetId].label} non vérifiées avant cette date — choisis une date à partir de ${assetMinDateLabel}.`}
              </p>
            )}
          </div>}

          <div>
            <p className="ic-eyebrow">Montant</p>
            <div className="ic-field">
              <div className="ic-amount-wrap">
                <input
                  className="ic-control"
                  type="number"
                  min="1"
                  value={state.amountRaw}
                  onChange={(e) => set({ amountRaw: e.target.value })}
                  aria-invalid={amountInvalid}
                />
                <span className="ic-amount-suffix">{currencySymbol(currency)}</span>
              </div>
              {amountInvalid && <p className="ic-field-error">Le montant minimum est de 1.</p>}
              <div className="ic-chips">
                {AMOUNT_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`ic-chip${v === amount ? ' active' : ''}`}
                    onClick={() => set({ amountRaw: String(v) })}
                  >
                    {fmtEUR(v, currency)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="ic-eyebrow">Mode</p>
            <div className="ic-segmented">
              <button type="button" className={effectiveMode === 'lump' ? 'active' : ''} disabled={isCustom} onClick={() => set({ mode: 'lump' })}>
                Versement unique
              </button>
              <button type="button" className={effectiveMode === 'dca' ? 'active' : ''} disabled={isCustom || sparseDcaAsset} onClick={() => set({ mode: 'dca' })}>
                Mensuel (DCA)
              </button>
            </div>
            <p className="ic-hint">
              {crisisMode ? (effectiveMode === 'dca' ? 'Un même versement chaque mois, depuis chaque date de départ jusqu’à la dernière clôture disponible.' : 'Une même somme investie en une fois à chacune des trois dates de départ.') : isCustom
                ? 'Le mode DCA nécessite un historique de prix : indisponible en saisie manuelle.'
                : hasValidOverride
                  ? effectiveMode === 'dca'
                    ? `Un versement de ${fmtEUR(amount, currency)} chaque mois jusqu'à ${lastPointLabel}, puis une valorisation au prix que tu as saisi.`
                    : `Un seul versement à la date de départ, valorisé au prix que tu as saisi (historique arrêté en ${lastPointLabel}).`
                  : effectiveMode === 'dca'
                    ? `Un versement de ${fmtEUR(amount, currency)} chaque mois depuis la date de départ jusqu'à ${lastPointLabel} (dernière donnée disponible — au-delà, redonne-moi les clôtures récentes pour actualiser, ou saisis un prix à jour ci-dessus).`
                    : `Un seul versement à la date de départ, valorisé jusqu'à ${lastPointLabel} (dernière donnée disponible — ou saisis un prix à jour ci-dessus).`}
            </p>
            {sparseDcaAsset && (
              <p className="ic-field-warning">
                ⚠️ DCA non disponible pour {ASSETS[state.assetId].label} — {monthlyIndex ? 'série mensuelle incohérente avec les rendements annuels vérifiés' : 'données mensuelles insuffisantes sur cette période'}. Versement unique uniquement.
              </p>
            )}
          </div>
        </div>

        <section className="tool-preview" aria-label="Résultat de la simulation">
        {crisisMode ? <CrisisResult comparison={crisisComparison} copied={copied} onCopy={handleCopy} /> : resultBlocked ? (
          <div className="ic-card ic-card-invalid">
            <p className="ic-invalid-message">
              {calculation.error ? calculation.error : !amount || amountInvalid
                ? 'Indique un montant d’au moins 1 pour voir le résultat de la simulation.'
                  : startDateInvalid
                  ? startDateAfterLast
                    ? `Aucune donnée ${ASSETS[state.assetId].label} après ${lastPointLabel} — choisis une date de départ plus ancienne.`
                    : indexStartInvalid
                      ? `Choisis une clôture de décembre pour ${ASSETS[state.assetId].label} : les autres mois restent à vérifier.`
                      : `Données ${ASSETS[state.assetId].label} non vérifiées avant ${assetMinDateLabel} — choisis une date de départ plus récente.`
                  : 'Corrige le(s) champ(s) de prix en erreur pour voir le résultat de la simulation.'}
            </p>
          </div>
        ) : (
          <ResultCard state={state} d={d} copied={copied} onCopy={handleCopy} />
        )}
        </section>
      </ToolWorkspace>
    </div>
  )
}

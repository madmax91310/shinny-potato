import useCopyRequest from '../../design-system/useCopyRequest.js'
import { useLibrary } from './useLibrary.js'
import { Library } from './library.jsx'
import { compareWorld } from './comparison.js'
import { overlapNotes } from './controls.js'
import { displayWeights, percent } from './weights.js'
import { useLocation } from 'react-router-dom'
import AssetPicker from '../../design-system/AssetPicker.jsx'
import GeneratorControls from './GeneratorControls'
import ModelPortfolioPanel from './ModelPortfolioPanel'
import { buildModelPortfolio, restorePortfolio } from './modelPortfolios.js'
import PortfolioHistoryLinks from '../../design-system/PortfolioHistoryLinks.jsx'
import { lazy, Suspense } from 'react'
const PortfolioExposure = lazy(() => import('../../design-system/PortfolioExposure.jsx'))
import { copyPublicationText } from '../../design-system/publicationActions.js'
import { performanceYears, performanceNotes, formatPerformance, validAllocation } from './performance.js'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import { dataLabels } from './compact.js'
import { instrumentOption } from '../../data/asset-selection.js'
import ReplacementPanel from './ReplacementPanel'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import SettingsDetails from '../../design-system/SettingsDetails'
import { useMemo, useState, useRef, useCallback, useEffect } from 'react'
import {
  generatePortfolio,
  replacePortfolioAsset,
  buildManualPortfolio,
  renderTweetText,
  fmtPct,
  RISK_ORDER,
  RISK_LABELS,
  PROFILES,
  isCompatible,
} from './engine.js'
import {ensurePortfolioAssets} from '../../data/portfolio-asset-loader.js'
import { CATEGORIES, ASSETS, getAsset } from '../../data/portfolio-assets.js'
import { renderPortfolioImage } from './canvasImage.js'
import { getLengthStatus } from '../../lib/publication-length.js'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import './portfolio-generator.css'

// Mode Composition manuelle (demande utilisateur du 22/09/2026) : seuils des garde-fous non
// bloquants, cf. ManualComposer plus bas.
const MANUAL_CONCENTRATION_WARN = 50
const MANUAL_LINE_COUNT_WARN = 8

const RISK_CHIPS = [
  { key: 'auto', label: '🎲 Auto' },
  ...RISK_ORDER.map((key) => ({ key, label: RISK_LABELS[key] })),
]
const PROFILE_CHIPS = [
  { key: 'auto', label: '🎲 Auto' },
  ...PROFILES.map((p) => ({ key: p.id, label: p.label })),
]

// Deux rangées indépendantes : choisir un niveau de risque grise les profils incompatibles
// (et inversement), via isCompatible — jamais de paire invalide accessible depuis l'UI, donc pas
// besoin de logique de "rattrapage" côté génération.
function RiskSelector({ selectedRisk, selectedProfile, onSelect }) {
  return (
    <div className="pg-panel">
      <div className="pg-panel-title">1. Profil de construction</div>
      <div className="pg-tier-chips" role="group" aria-label="Choisir un niveau de risque cible">
        {RISK_CHIPS.map((r) => {
          const disabled =
            r.key !== 'auto' && selectedProfile !== 'auto' && !isCompatible(selectedProfile, r.key)
          return (
            <button
              key={r.key}
              type="button"
              className={`pg-tier-chip${selectedRisk === r.key ? ' active' : ''}`}
              aria-pressed={selectedRisk === r.key}
              disabled={disabled}
              onClick={() => onSelect(r.key)}
            >
              {r.label}
            </button>
          )
        })}
      </div>
      <p className="pg-tier-hint">
        {selectedRisk === 'auto'
          ? 'Le tirage choisit une construction et un seuil historique, pas une perte maximale future.'
          : 'La pire année civile observée doit respecter ce seuil historique. Une baisse en cours d’année peut être plus forte.'}
      </p>
    </div>
  )
}

function ProfileSelector({ selectedRisk, selectedProfile, onSelect }) {
  return (
    <div className="pg-panel">
      <div className="pg-panel-title">2. Profil d'investisseur</div>
      <div className="pg-tier-chips" role="group" aria-label="Choisir un profil d'investisseur">
        {PROFILE_CHIPS.map((p) => {
          const disabled = p.key !== 'auto' && !RISK_ORDER.some(r=>isCompatible(p.key,r) && (selectedRisk==='auto'||selectedRisk===r))
          return (
            <button
              key={p.key}
              type="button"
              className={`pg-tier-chip${selectedProfile === p.key ? ' active' : ''}`}
              aria-pressed={selectedProfile === p.key}
              disabled={disabled}
              onClick={() => onSelect(p.key)}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <p className="pg-tier-hint">
        {selectedProfile === 'auto'
          ? 'Le tirage libre conserve les sept profils historiques. Les trois derniers profils sont disponibles sur sélection, au niveau dynamique si les données le permettent.'
          : 'Les niveaux incompatibles ou sans données suffisantes sont désactivés.'}
      </p>
    </div>
  )
}

function RiskGauge({ riskId, riskLabel, profileName, worst, bound }) {
  const idx = RISK_ORDER.indexOf(riskId)
  const pct = (idx / (RISK_ORDER.length - 1)) * 100
  return (
    <div className="pg-riskgauge">
      <div className="pg-riskgauge-row">
        <span className="pg-riskgauge-label">Construction historique</span>
        <span className="pg-riskgauge-value">{riskLabel}</span>
      </div>
      <div className="pg-riskgauge-track">
        <div className="pg-riskgauge-marker" style={{ left: `${pct}%` }} />
      </div>
      <p className="pg-riskgauge-detail">
        Pire année simulée : <b className={worst.value >= 0 ? 'pos' : 'neg'}>{formatPerformance(worst.value)}</b> {worst.year ? `en ${worst.year}` : ''}
        <span className="pg-riskgauge-bound"> · seuil historique : {bound.text}</span>
      </p>
      <p className="pg-riskgauge-profile">
        Profil : <b>{profileName}</b>
      </p>
    </div>
  )
}

// Pas de gabarit RISK_ORDER pour une composition manuelle (aucun palier imposé) : affiche la pire
// année réellement calculée, plus le palier le plus proche pour comparaison informative uniquement
// (cf. closestRiskId/closestBound sur le portefeuille manuel, engine.js).
function ManualRiskInfo({ worst, closestRiskLabel, closestBound, preset = false }) {
  return (
    <div className="pg-riskgauge">
      <div className="pg-riskgauge-row">
        <span className="pg-riskgauge-label">Pire année simulée</span>
        <span className={`pg-riskgauge-value ${worst.value >= 0 ? 'pos' : 'neg'}`}>
          {formatPerformance(worst.value)} {worst.year ? `en ${worst.year}` : ''}
        </span>
      </div>
      <p className="pg-riskgauge-detail">
        {preset ? 'Allocation fixe.' : 'Composition libre.'} La pire année civile n’est pas une perte maximale ; une baisse en cours d’année peut être plus forte.
        {closestBound && (
          <span className="pg-riskgauge-bound">
            {' '}
            · construction compatible à titre indicatif : {closestRiskLabel} ({closestBound.text})
          </span>
        )}
        {!closestBound && <span className="pg-riskgauge-bound"> · Rapprochement non disponible : historique incomplet ou composition hors du périmètre des profils.</span>}
      </p>
    </div>
  )
}

function ManualComposer({
  profile,
  onProfileChange,
  selection,
  onAdd,
  onRemove,
  onPctChange,
  onGenerate,
  busy,
}) {
  const selectedIds = useMemo(() => new Set(selection.map((s) => s.id)), [selection])
  const total = selection.reduce((sum, s) => sum + s.pct, 0)
  const maxPct = selection.reduce((max, s) => Math.max(max, s.pct), 0)
  const lineCount = selection.length
  const totalValid = validAllocation(selection) && selection.every(r=>r.pct<=100)
  const canGenerate = !busy && totalValid

  return (
    <div className="pg-panel" inert={busy || undefined} aria-busy={busy}>
      <div className="pg-panel-title">Composition manuelle</div>

      <label className="pg-manual-label" htmlFor="pg-manual-profile">
        Profil (étiquette de la composition)
      </label>
      <ChoicePicker
        id="pg-manual-profile"
        className="pg-manual-select"
        value={profile}
        onChange={(e) => onProfileChange(e.target.value)}
      >
        {PROFILES.filter(p=>!p.focused).map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </ChoicePicker>

      <AssetPicker label="Ajouter un actif" value="" onChange={onAdd} hideIdleResults clearSearchOnSelect inputClassName="pg-manual-search" optionsClassName="pg-manual-available"
        items={ASSETS.filter(a=>!selectedIds.has(a.id)).map(instrumentOption)}/>

      {selection.length > 0 && (
        <ul className="pg-manual-selection-list">
          {selection.map((s) => {
            const asset = getAsset(s.id)
            return (
              <li key={s.id} className="pg-manual-selection-row">
                <span className="pg-manual-selection-name">
                  {asset.emoji} {asset.name}
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  className="pg-manual-pct-input"
                  value={s.pct}
                  onChange={(e) => onPctChange(s.id, Number(e.target.value))}
                  aria-label={`Pourcentage pour ${asset.name}`}
                />
                <span className="pg-manual-pct-sign">%</span>
                <button
                  type="button"
                  className="pg-manual-remove"
                  onClick={() => onRemove(s.id)}
                  aria-label={`Retirer ${asset.name}`}
                >
                  ✕
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className={`pg-manual-total ${totalValid ? 'ok' : 'bad'}`}>
        Total : <b>{Number(total.toFixed(6)).toLocaleString('fr-FR')}%</b>
        {!totalValid && (
          <span className="pg-manual-total-hint">
            {total < 100 ? ` — il manque ${100 - total}%` : ` — ${total - 100}% en trop`}
          </span>
        )}
      </div>

      {maxPct > MANUAL_CONCENTRATION_WARN && (
        <p className="pg-manual-warning">⚠️ Une ligne dépasse {MANUAL_CONCENTRATION_WARN}% du portefeuille — concentration très élevée.</p>
      )}
      {lineCount > MANUAL_LINE_COUNT_WARN && (
        <p className="pg-manual-warning">⚠️ {lineCount} lignes : le tweet risque d'être très long.</p>
      )}

      <Button type="button" className="w-full text-base" disabled={!canGenerate} onClick={onGenerate}>
        {busy ? 'Chargement des données…' : 'Générer le tweet'}
      </Button>
    </div>
  )
}

function AllocationList({ selection }) {
  const weights = displayWeights(selection)
  return (
    <ul className="pg-alloc-list">
      {selection
        .slice()
        .sort((a, b) => b.pct - a.pct)
        .map((s) => (
          <li key={s.id} className="pg-alloc-row">
            <span className="pg-alloc-swatch" style={{ background: CATEGORIES[s.cat].color }} />
            <span className="pg-alloc-name">
              <span className="pg-alloc-name-text">
                {s.emoji} {s.name}
              </span>
              <PortfolioHistoryLinks isin={s.isin} />
              {dataLabels(s).map(label => (
                <span key={label} className="pg-data-label" title={s.confidenceNote}>{label}</span>
              ))}
            </span>
            <span className="pg-alloc-cat">{CATEGORIES[s.cat].label}</span>
            <span className="pg-alloc-pct">{percent(weights.get(s))}</span>
            <div className="pg-alloc-bar-track">
              <div className="pg-alloc-bar-fill" style={{ width: `${s.pct}%`, background: CATEGORIES[s.cat].color }} />
            </div>
          </li>
        ))}
    </ul>
  )
}

function CategorySummary({ selection }) {
  const totals = selection.reduce((acc, asset) => {
    acc[asset.cat] = (acc[asset.cat] || 0) + asset.pct
    return acc
  }, {})
  return (
    <div className="pg-category-summary" aria-label="Répartition par grandes catégories">
      <p>Vue par grandes catégories</p>
      <ul>
        {Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([cat, pct]) => (
          <li key={cat}><span style={{ background: CATEGORIES[cat].color }} aria-hidden="true" />{CATEGORIES[cat].label} : <strong>{Number(pct.toFixed(1))} %</strong></li>
        ))}
      </ul>
      <small>Selon la catégorie de chaque ligne. Les ETF peuvent détenir les mêmes titres ; cette vue ne mesure pas les doublons ni les pays détenus.</small>
    </div>
  )
}

function PerfChart({ perf }) {
  const YEARS = performanceYears(perf)
  const values = YEARS.map((y) => perf[y])
  const maxAbs = Math.max(1, ...values.filter(Number.isFinite).map((v) => Math.abs(v)))
  const half = 62
  return (
    <div className="pg-chart-wrap">
      <div className="pg-chart-title-row">
        <span className="pg-chart-title">Performance annuelle simulée du portefeuille</span>
        <span className="pg-chart-legend">
          <i className="pg-dot" style={{ background: 'var(--positive)' }} /> Positive
          <i className="pg-dot" style={{ background: 'var(--negative)' }} /> Négative
        </span>
      </div>
      <div className="pg-chart-area">
        <div className="pg-chart-baseline" style={{ top: half }} />
        {YEARS.map((y, i) => {
          const v = values[i]
          if (!Number.isFinite(v)) return <div className="pg-bar-col" key={y} title={`${y} : non disponible`}><span className="pg-bar-year">{y} · n.d.</span></div>
          const h = Math.max(2, (Math.abs(v) / maxAbs) * half)
          const positive = v >= 0
          return (
            <div className="pg-bar-col" key={y} title={`${y} : ${fmtPct(v)}`} tabIndex={0}>
              <div
                className={`pg-bar-fill ${positive ? 'pos' : 'neg'}`}
                style={positive ? { bottom: half, height: h } : { top: half, height: h }}
              />
              <span
                className={`pg-bar-value ${positive ? 'pos' : 'neg'}`}
                style={positive ? { bottom: half + h + 4 } : { top: half + h + 4 }}
              >
                {fmtPct(v)}
              </span>
              <span className="pg-bar-year">{y}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function App(){const {search}=useLocation();return <GeneratorWorkspace key={search} search={search}/>}
function GeneratorWorkspace({search}) {
  const requested=ASSETS.find(a=>a.id===new URLSearchParams(search).get('asset'))
  const [mode, setMode] = useState(requested?'manual':'auto')
  const [selectedRisk, setSelectedRisk] = useState('auto')
  const [selectedProfile, setSelectedProfile] = useState('auto')
  const [history, setHistory] = useState(() => [generatePortfolio([], 'auto', 'auto')])
  const [copyState, setCopyState] = useState('idle')
  const [locked, setLocked] = useState([])
  const [generationError, setGenerationError] = useState('')
  const [replacementNotice, setReplacementNotice] = useState('')
  const textareaRef = useRef(null)

  // Composition manuelle : état séparé du tirage auto, jamais mélangé (cf. engine.js,
  // buildManualPortfolio/pickManualHookPair scopés sur riskId === "manuel").
  const [manualProfile, setManualProfile] = useState(PROFILES[0].id)
  const [manualSelection, setManualSelection] = useState(()=>requested?[{id:requested.id,pct:100}]:[])
  const [manualSearch, setManualSearch] = useState('')
  const [manualEditing, setManualEditing] = useState(true)
  const [manualLoading,setManualLoading]=useState(false)
  const [modelFamily, setModelFamily] = useState('all-weather')
  const [modelPreset, setModelPreset] = useState('euro')

  const current = mode === 'manual' && manualEditing ? null
    : history.findLast(portfolio => portfolio.mode === (mode === 'models' ? 'preset' : mode === 'auto' ? 'auto' : 'manual'))
  const store=useLibrary()
  const [editing,setEditing]=useState(false)
  const [compare,setCompare]=useState(false)
  const [include,setInclude]=useState(false)
  const [draft,setDraft]=useState(null)
  const comparison=current && compare ? compareWorld(current.selection) : null
  const generated=useMemo(()=>current?renderTweetText(current)+(include && comparison?.ok?'\n\n'+comparison.text:''):'',[current,comparison?.ok,comparison?.text,include])
  const rows=current?.selection.map(({id,pct,isin})=>({id,pct,isin}))
  const context=JSON.stringify([rows,current?.perf,current?.profileId,current?.riskId,current?.familyId,current?.presetId,compare,include,comparison?.text,generated])
  const stale=draft && draft.context!==context
  const tweetText=draft?.text??generated
  const snapshot=current && {version:1,name:'Brouillon · '+current.title,at:Date.now(),mode:current.mode,
    profileId:current.profileId,riskId:current.riskId,familyId:current.familyId,presetId:current.presetId,
    recipeId:current.recipeId,hookId:current.hookId,selectedRisk,selectedProfile,rows,locks:locked.map(r=>r.id),compare,include,context,generated,text:tweetText}
  function edit(text){
    const key=store.write({...snapshot,text},draft?.key,draft?.saved)
    setDraft({text,context,key,saved:{...snapshot,text}})
    setCopyState('idle')
  }
  async function reopen(item){
    try{
      await ensurePortfolioAssets(item.rows.map(r=>r.id))
      if(item.rows.some(r=>!getAsset(r.id)|| (getAsset(r.id).isin??null)!==(r.isin??null)))throw Error('Part absente ou modifiée. Consultez la version archivée.')
      const p=restorePortfolio(item)
      if(typeof item.hookId==="string")p.hookId=item.hookId
      setHistory(h=>[...h,p])
      setMode(p.mode==='preset'?'models':p.mode)
      setLocked(p.mode==='auto'?p.selection.filter(r=>item.locks.includes(r.id)).map(({id,pct})=>({id,pct})):[])
      if(p.mode==='preset'){setModelFamily(p.familyId);setModelPreset(p.presetId)}
      if(p.mode==='manual'){setManualSelection(item.rows);setManualProfile(p.profileId);setManualEditing(false)}
      if(p.mode==='auto'){setSelectedProfile(item.selectedProfile==='auto'?'auto':p.profileId);setSelectedRisk(item.selectedRisk==='auto'?'auto':p.riskId)}
      setCompare(item.compare===true);setInclude(item.include===true)
      setDraft({text:item.text,context:item.context})
      setCopyState('idle')
      store.warn('Version actualisée. Le texte archivé reste disponible dans la bibliothèque.')
    }catch(error){store.warn(error.message)}
  }
  const [imageAttempt, setImageAttempt] = useState(0)
  const { imageDataUrl, imageError } = useMemo(() => {
    // A retry rebuilds the same image for both the preview and the download.
    void imageAttempt
    if (!current) return {}
    try {
      const url = renderPortfolioImage(current).toDataURL('image/png')
      if (!url.startsWith('data:image/png;base64,')) throw new Error('Export PNG indisponible')
      return { imageDataUrl: url }
    } catch {
      return { imageError: 'Impossible de préparer le visuel.' }
    }
  }, [current, imageAttempt])
  const prepareImage = useMemo(() => imageDataUrl ? async () => imageDataUrl : undefined, [imageDataUrl])

  const handleGenerate = useCallback(
    (riskOverride, profileOverride) => {
      const risk = riskOverride ?? selectedRisk
      const profile = profileOverride ?? selectedProfile
      const retained = riskOverride !== undefined || profileOverride !== undefined ? [] : locked
      if (!retained.length) setLocked([])
      try {
        const next = generatePortfolio(history, retained.length ? current.riskId : risk,
          retained.length ? current.profileId : profile, { locked: retained })
        setHistory(h => [...h, next])
        setGenerationError('')
      } catch (error) { setGenerationError(error.message) }
      setReplacementNotice('')
      setCopyState('idle')
    },
    [selectedRisk, selectedProfile, locked, history, current],
  )

  const handleSelectRisk = useCallback(
    (riskKey) => {
      setSelectedRisk(riskKey)
      handleGenerate(riskKey, selectedProfile)
    },
    [handleGenerate, selectedProfile],
  )

  const handleSelectProfile = useCallback(
    (profileKey) => {
      setSelectedProfile(profileKey)
      handleGenerate(selectedRisk, profileKey)
    },
    [handleGenerate, selectedRisk],
  )

  const handleModeChange = useCallback((next) => {
    try {
      if (next === 'models') {
        const portfolio = buildModelPortfolio(modelFamily, modelPreset, history)
        setHistory(h => [...h, portfolio])
      }
      setMode(next)
      setLocked([])
      setGenerationError('')
      setReplacementNotice('')
      setCopyState('idle')
      if (next === 'manual') setManualEditing(true)
    } catch (error) { setGenerationError(error.message) }
  }, [modelFamily, modelPreset, history])

  const handleModelSelect = useCallback((familyId, presetId) => {
    try {
      const portfolio = buildModelPortfolio(familyId, presetId, history)
      setHistory(h => [...h, portfolio])
      setModelFamily(familyId)
      setModelPreset(presetId)
      setGenerationError('')
      setReplacementNotice('')
      setCopyState('idle')
    } catch (error) { setGenerationError(error.message) }
  }, [history])

  const handleModelEdit = useCallback((preset) => {
    setManualSelection(preset.assets.map(({ id, pct }) => ({ id, pct })))
    setManualProfile('generaliste')
    setManualSearch('')
    setManualEditing(true)
    setMode('manual')
    setLocked([])
    setCopyState('idle')
  }, [])

  const handleManualAdd = useCallback((id) => {
    setManualSelection((sel) => (sel.some((s) => s.id === id) ? sel : [...sel, { id, pct: 0 }]))
  }, [])
  const handleManualRemove = useCallback((id) => {
    setManualSelection((sel) => sel.filter((s) => s.id !== id))
  }, [])
  const handleManualPctChange = useCallback((id, pct) => {
    setManualSelection((sel) => sel.map((s) => (s.id === id ? { ...s, pct } : s)))
  }, [])
  const handleManualGenerate = useCallback(async () => {
    if(manualLoading)return
    setManualLoading(true);setGenerationError('')
    try {
      await ensurePortfolioAssets(manualSelection.map(s=>s.id))
      setHistory((h) => [...h, buildManualPortfolio(manualSelection, manualProfile, h)])
      setCopyState('idle');setManualEditing(false)
    } catch(error) {setGenerationError(error.message+' — réessayez pour recharger les données.')}
    finally {setManualLoading(false)}
  }, [manualSelection, manualProfile,manualLoading])

  const beginCopy = useCopyRequest(context, tweetText)
  useEffect(() => { setCopyState('idle') }, [context, tweetText])
  const handleCopy = useCallback(async () => {
    const signal = beginCopy()
    try {
      await copyPublicationText(tweetText, signal)
      if (signal.aborted) return
      setCopyState('done')
    } catch {
      if (signal.aborted) return
      const ta = textareaRef.current
      if (ta) {
        ta.value = tweetText
        ta.style.display = 'block'
        ta.focus()
        ta.select()
      }
      setCopyState('error')
    }
    window.setTimeout(() => { if (!signal.aborted) setCopyState('idle') }, 2200)
  }, [tweetText, beginCopy])

  return (
    <div className="pg-scope">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Générateur de portefeuilles"
          subtitle="Portefeuilles illustratifs par profil d'investisseur et niveau de risque."
        />
        <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 font-mono text-xs text-slate-400">
          {history.length} portefeuille{history.length > 1 ? 's' : ''} généré{history.length > 1 ? 's' : ''} cette session
        </span>
      </div>

      <Library store={store} snapshot={stale?null:snapshot} open={reopen}/>
      <ToolWorkspace renderImage={prepareImage} imageAlt={current ? `Répartition ${current.title}` : undefined} className="pg-main" actions={current && <>
          <div className="pg-tweet-actions">
            <Button type="button" variant="secondary" className="w-full" disabled={!!stale || !tweetText.trim()} onClick={handleCopy}>
              {copyState === 'done' ? '✅ Copié !' : copyState === 'error' ? '⚠️ Copie manuelle requise' : '📋 Copier le texte'}
            </Button>
          </div>
            {imageDataUrl ? <a className="pg-image-download" href={imageDataUrl} download="repartition-portefeuille.png">⬇️ Télécharger l’image PNG</a>
              : imageError ? <div><p role="alert">{imageError}</p><Button type="button" onClick={() => setImageAttempt(attempt => attempt + 1)}>Réessayer le visuel</Button></div>
                : <p role="status">Préparation du visuel…</p>}
        </>}>
        <section className="pg-tweet-col tool-preview">
          {current ? <article className="pg-tweet-card pg-library">
  <label><input type="checkbox" checked={compare} onChange={e=>{setCompare(e.target.checked);setInclude(false)}}/> Comparer au MSCI World</label>
  {comparison && <><p>{comparison.text}</p>{comparison.ok && <label><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/> Inclure dans le texte</label>}</>}
  {stale && <div role="alert">La composition, les données ou la comparaison ont changé. Votre brouillon est conservé. Relisez la nouvelle version avant de copier.
    <pre>{generated}</pre>
    <button onClick={()=>edit(tweetText)}>J’ai relu, conserver mon texte</button>
  </div>}
  <button onClick={()=>setEditing(v=>!v)}>{editing?'Voir le texte':'Modifier le texte'}</button>
  {editing ? <label>Texte de la publication
    <textarea rows={18} readOnly={!!stale} value={tweetText} onChange={e=>edit(e.target.value)}/>
  </label> : <div className="pg-tweet-body">{tweetText.split('\n\n').map((part,i)=><p key={i} className={i===0?'pg-tweet-title':undefined}>{part}</p>)}</div>}
  <p aria-live="polite">{getLengthStatus(tweetText.length).label}</p>
  {draft && <button onClick={()=>{setDraft(null);setCopyState('idle')}}>Restaurer le texte généré</button>}
  {!!overlapNotes(current.selection).length && <details><summary>Concentrations et risques communs</summary>{overlapNotes(current.selection).map(n=><p key={n}>{n}</p>)}</details>}
</article> : <p role="status">Composez le portefeuille, puis générez le texte et son visuel.</p>}

          <textarea ref={textareaRef} className="pg-clipboard-fallback" readOnly />
        </section>

        <section className="pg-control-col tool-settings">
          <div className="pg-mode-toggle" role="group" aria-label="Mode de génération">
            <button
              type="button"
              className={`pg-mode-btn${mode === 'auto' ? ' active' : ''}`}
              aria-pressed={mode === 'auto'}
              onClick={() => handleModeChange('auto')}
            >
              🎲 Auto
            </button>
            <button
              type="button"
              className={`pg-mode-btn${mode === 'manual' ? ' active' : ''}`}
              aria-pressed={mode === 'manual'}
              onClick={() => handleModeChange('manual')}
            >
              ✍️ Composition manuelle
            </button>
            <button type="button" className={`pg-mode-btn${mode === 'models' ? ' active' : ''}`}
              aria-pressed={mode === 'models'} onClick={() => handleModeChange('models')}>
              📚 Portefeuilles modèles
            </button>
          </div>

          {mode === 'auto' ? (
            <>
              <RiskSelector selectedRisk={selectedRisk} selectedProfile={selectedProfile} onSelect={handleSelectRisk} />
              <ProfileSelector selectedRisk={selectedRisk} selectedProfile={selectedProfile} onSelect={handleSelectProfile} />
              <Button type="button" className="w-full text-base" onClick={() => handleGenerate()}>
                🔄 Générer un nouveau portefeuille
              </Button>
            </>
          ) : mode === 'models' ? (
            <ModelPortfolioPanel familyId={modelFamily} presetId={modelPreset} onSelect={handleModelSelect} onEdit={handleModelEdit} />
          ) : manualEditing ? (
            <ManualComposer
              profile={manualProfile}
              onProfileChange={setManualProfile}
              selection={manualSelection}
              onAdd={handleManualAdd}
              onRemove={handleManualRemove}
              onPctChange={handleManualPctChange}
              search={manualSearch}
              onSearchChange={setManualSearch}
              busy={manualLoading}
              onGenerate={handleManualGenerate}
            />
          ) : (
            <div className="pg-panel pg-manual-result-panel">
              <div className="pg-panel-title">Composition manuelle</div>
              <p className="pg-fine-print">
                {manualSelection.length} ligne{manualSelection.length > 1 ? 's' : ''} · profil {PROFILES.find((p) => p.id === manualProfile)?.label}
              </p>
              <div className="pg-manual-result-actions">
                <Button type="button" variant="secondary" className="w-full" onClick={() => setManualEditing(true)}>
                  ✏️ Modifier la composition
                </Button>
                <Button type="button" className="w-full" onClick={handleManualGenerate}>
                  🔄 Nouveau texte, même composition
                </Button>
              </div>
            </div>
          )}

          {generationError && <p role="alert">{generationError}</p>}
          {current && <><div className="pg-panel">
            {current.mode !== 'auto' ? (
              <ManualRiskInfo worst={current.worst} closestRiskLabel={current.closestRiskLabel} closestBound={current.closestBound} preset={current.mode === 'preset'} />
            ) : (
              <RiskGauge
                riskId={current.riskId}
                riskLabel={current.riskLabel}
                profileName={current.profileName}
                worst={current.worst}
                bound={current.bound}
              />
            )}
          </div>

          <div className="pg-panel">
            <div className="pg-panel-title">Répartition — {current.selection.length} lignes</div>
            {current.recipeLabel && <p className="pg-fine-print pg-recipe-label">{current.recipeLabel}</p>}
            <AllocationList selection={current.selection} />
            {current.mode === 'auto' && mode === 'auto' && <GeneratorControls portfolio={current} history={history} locked={locked} onLock={setLocked} />}
            <CategorySummary selection={current.selection} />
            <Suspense fallback={<p>Chargement des expositions…</p>}><PortfolioExposure lines={current.selection} /></Suspense>
            {current.mode === 'auto' && <ReplacementPanel key={current.id} portfolio={current} locked={locked} onReplace={(assetId, replacementId) => {
              const updated = replacePortfolioAsset(current, assetId, replacementId, history.slice(0, -1))
              setHistory(previous => [...previous.slice(0, -1), updated])
              setCopyState('idle')
              setReplacementNotice('Support remplacé. Répartition, calculs, tweet et image actualisés.')
            }} />}
            <p role="status">{replacementNotice}</p>
          </div>

          <SettingsDetails title="Détail des performances annuelles">
            <PerfChart perf={current.perf} />
          </SettingsDetails>

          <p className="pg-method-summary">{performanceNotes(current.selection)}</p>
          {current.selection.some((asset) => asset.confidenceNote) && (
            <details className="pg-panel pg-panel-muted">
              <summary>Sources et méthode</summary>
              <ul>
                {current.selection.filter((asset) => asset.confidenceNote).map((asset) => (
                  <li key={asset.id}><strong>{asset.name}</strong> : {asset.confidenceNote}</li>
                ))}
              </ul>
            </details>
          )}

          <SettingsDetails title="Comprendre le calcul">
            <p className="pg-fine-print">
              Les performances utilisent les historiques qualifiés de chaque support et les années communes affichées. Les simulations sur indice déjà autorisées restent explicitement signalées et distinctes de la performance de la part. Les poids sont rétablis chaque année ; les rendements annuels sont ensuite capitalisés pour calculer la performance annualisée, hors courtage et fiscalité. Les conversions utilisent les taux BCE aux bornes annuelles. En mode automatique, les plafonds de composition et le seuil historique du profil sont contrôlés. En manuel, le rapprochement exige six années communes complètes et les mêmes plafonds ; il ne prédit pas le risque futur.
            </p>
          </SettingsDetails></>}
        </section>
      </ToolWorkspace>
    </div>
  )
}

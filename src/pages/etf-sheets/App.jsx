import {sheetClock} from './sheetClock.js'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import { annualPerformanceCurrencies } from '../../data/annual-performance-currency.js'
import { usePublicationPreference } from '../../lib/usePublicationPreference.js'
import { notifyPublication, copyPublicationText, startPublicationDownload } from '../../design-system/publicationActions.js'
import { getPresentationCopy } from './editorial.js'
import { Link, useLocation } from 'react-router-dom'
import AssetToolLinks from '../../design-system/AssetToolLinks.jsx'
import { getPerformanceHref } from '../../data/performance-links.js'
import ActionMenu from '../../design-system/ActionMenu'
import { downloadImage } from '../../design-system/downloadImage'
import AssetPicker from '../../design-system/AssetPicker'
import SupportAlternatives from './SupportAlternatives'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ETFS, OPTIONS, readSheetRecord } from './records.js'
import { formatTweetPerformance, getAnnualPerformance } from './annualPerformance'
import { accountLabel, buildText } from './lib'
const renderETFImage = async etf => (await import('./canvasImage')).renderETFImage(etf)
import { commodityAllocationLines } from '../../data/commodity-allocation'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import './etf-sheets.css'

const byId = Object.fromEntries(ETFS.map((e) => [e.id, e]))



function triggerAnchorDownload(dataUrl, filename) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  startPublicationDownload(a)
  document.body.removeChild(a)
}

function EtfDetails({ etf }) {
  const annual = getAnnualPerformance(etf)
  const commodities = commodityAllocationLines(etf.isin)

  return (
    <details className="es-details">
      <summary>Détails et performances</summary>
      <ul className="es-facts">
        <li className="mono">
          <span className="es-fi">🆔</span>
          <span className="es-fv">ISIN : {etf.isin}</span>
        </li>
        {etf.listing && <li><span className="es-fi">📍</span><span className="es-fv">Cotation : {etf.listing.exchange} · {etf.listing.currency}</span></li>}
        <li>
          <span className="es-fi">💸</span>
          <span className="es-fv">{etf.feeLabel} : {etf.ter}</span>
        </li>
        {etf.swapFee && <li><span className="es-fi">💸</span><span className="es-fv">Frais de swap : {etf.swapFee}</span></li>}
        {etf.positions && <li>
          <span className="es-fi">📦</span>
          <span className="es-fv">{etf.positions}</span>
        </li>}
        <li>
          <span className="es-fi">💰</span>
          <span className="es-fv">
            Encours : {etf.aum}
          </span>
        </li>
        <li>
          <span className="es-fi">🔄</span>
          <span className="es-fv">{etf.distribution}</span>
        </li>
        <li>
          <span className="es-fi">🏦</span>
          <span className="es-fv">{accountLabel(etf)}</span>
        </li>
        <li>
          <span className="es-fi">📍</span>
          <span className="es-fv">{etf.location}</span>
        </li>
        {etf.shareCurrency && <li><span className="es-fi">💱</span><span className="es-fv">Devise de la part : {etf.shareCurrency}</span></li>}
        {etf.currencyHedge && <li><span className="es-fi">💱</span><span className="es-fv">{etf.currencyHedge}</span></li>}
        {annual && <li>
          <span className="es-fi">📈</span>
          <span className="es-fv">{formatTweetPerformance(annual, { includeIcon: false })}</span>
        </li>}
      </ul>

      {commodities.length > 0 && <section className="es-block">
        <h3 className="es-block-title">{commodities[0]}</h3>
        {commodities.slice(1).map(line => <p key={line}>{line}</p>)}
      </section>}

      <section className="es-block">
        <h3 className="es-block-title">Exposition et composition</h3>
        <p>{etf.whatIs}</p>
        {etf.riskMetric && <p>{etf.riskMetric}</p>}
      </section>
    </details>
  )
}

function Lightbox({ dataUrl, filename, title, onClose, currentPreview }) {
  const [shareLabel, setShareLabel] = useState('📤 Partager / Enregistrer')
  const [downloadLabel, setDownloadLabel] = useState('⬇️ Télécharger')

  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose])

  async function shareOrSave() {
    if (!currentPreview()) return
    if (navigator.share) {
      try {
        const res = await fetch(dataUrl)
        const blob = await res.blob()
        if (!currentPreview()) return
        let file = null
        try {
          file = new File([blob], filename, { type: 'image/png' })
        } catch {
          file = null
        }
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title })
          setShareLabel('✅ Partagé')
        } else {
          triggerAnchorDownload(dataUrl, filename)
          setShareLabel('✅ Téléchargement lancé')
        }
      } catch (err) {
        if (!currentPreview() || err?.name === 'AbortError') return
        triggerAnchorDownload(dataUrl, filename)
        setShareLabel('✅ Téléchargement lancé')
      }
    } else {
      triggerAnchorDownload(dataUrl, filename)
      setShareLabel('✅ Téléchargement lancé')
    }
    setTimeout(() => setShareLabel('📤 Partager / Enregistrer'), 1800)
  }

  function download() {
    if (!currentPreview()) return
    triggerAnchorDownload(dataUrl, filename)
    setDownloadLabel('✅ Téléchargement lancé')
    setTimeout(() => setDownloadLabel('⬇️ Télécharger'), 1800)
  }

  return (
    <div className="es-lightbox">
      <div className="es-lightbox-backdrop" onClick={onClose} />
      <div className="es-lightbox-panel" role="dialog" aria-modal="true" aria-label={`Aperçu : ${title}`}>
        <button type="button" className="es-lightbox-close" aria-label="Fermer l'aperçu" onClick={onClose}>
          ✕
        </button>
        <div className="es-lightbox-imgwrap">
          <img src={dataUrl} alt={`${title} prêt à être enregistré`} />
        </div>
        <p className="es-lightbox-hint">
          📱 Sur mobile : appuie longuement sur l'image puis choisis « Enregistrer l'image » pour l'ajouter à tes
          photos. 💻 Sur ordinateur : clic droit → « Enregistrer l'image sous » — ou utilise les boutons ci-dessous.
        </p>
        <div className="es-lightbox-actions">
          <Button type="button" onClick={shareOrSave}>
            {shareLabel}
          </Button>
          <Button type="button" variant="secondary" onClick={download}>
            {downloadLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { search } = useLocation()
  return <EtfWorkspace key={search} search={search} />
}

function EtfWorkspace({ search }) {
  const requested = ETFS.find(etf => etf.isin === new URLSearchParams(search).get('isin'))
  const [savedId, setSavedId] = usePublicationPreference('etf-sheet', 'sp500', id => Object.hasOwn(byId, id))
  const [linkedId, setLinkedId] = useState(requested?.id ?? null)
  const currentId = linkedId ?? savedId
  const setCurrentId = id => { setLinkedId(null); setSavedId(id) }
  const [copied, setCopied] = useState(false)
  const [lightbox, setLightbox] = useState(null)
  const [imageBusy, setImageBusy] = useState(false)
  const [imageError, setImageError] = useState('')
  const seenThisSession = useRef([currentId])

  const selectedRef = useRef(currentId)
  selectedRef.current = currentId
  useEffect(() => { setLightbox(null) }, [currentId])
  const [currency, setCurrency] = usePublicationPreference('etf-performance-currency', 'native', value => ['native','EUR','USD'].includes(value))
  const sourceEtf = readSheetRecord(currentId)
  const currencies = annualPerformanceCurrencies(getAnnualPerformance(sourceEtf))
  const effectiveCurrency = currencies.includes(currency) ? currency : 'native'
  const [,refreshClock] = useState(0)
  const {validUntil,aumExpired,historical} = sheetClock(sourceEtf,getAnnualPerformance(sourceEtf))
  useEffect(() => {
    if (!Number.isFinite(validUntil)) return
    let timer
    function check() {
      clearTimeout(timer)
      const delay = validUntil - Date.now()
      if (delay < 0) refreshClock(n=>n+1)
      else timer = setTimeout(check,Math.min(delay+1,2147483647))
    }
    const events = ['focus','pageshow','visibilitychange']
    events.forEach(event=>window.addEventListener(event,check))
    check()
    return () => {
      clearTimeout(timer)
      events.forEach(event=>window.removeEventListener(event,check))
    }
  },[validUntil])
  const copy = getPresentationCopy({ ...sourceEtf, performanceCurrency: effectiveCurrency })
  const currentEtf = aumExpired ? {...copy,aum:'Indisponible'} : copy
  const postText = buildText(currentEtf)
  const exportKey = `${currentId}:${effectiveCurrency}:${validUntil}`
  selectedRef.current = exportKey
  useEffect(() => { setLightbox(null); setCopied(false) }, [exportKey])
  const performanceHref = getPerformanceHref(currentEtf.isin)

  const options = useMemo(() => OPTIONS, [])

  function selectETF(id) {
    setCurrentId(id)
    setCopied(false)
    if (!seenThisSession.current.includes(id)) seenThisSession.current.push(id)
  }

  function pickRandom() {
    let pool = ETFS.filter((e) => !seenThisSession.current.includes(e.id))
    if (pool.length === 0) {
      seenThisSession.current = currentId ? [currentId] : []
      pool = ETFS.filter((e) => e.id !== currentId)
    }
    const candidates = pool.filter((e) => e.id !== currentId)
    const finalPool = candidates.length ? candidates : pool
    const choice = finalPool[Math.floor(Math.random() * finalPool.length)]
    selectETF(choice.id)
  }

  function currentPreview() {
    if (selectedRef.current !== exportKey) return false
    if (Date.now() <= validUntil) return true
    refreshClock(n=>n+1)
    return false
  }

  async function copyCurrent() {
    if (!currentPreview()) return
    try {
      await copyPublicationText(postText)
      if (!currentPreview()) return
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { setCopied(false) }
  }

  async function generateSummaryImage(directDownload = false) {
    if (imageBusy || !currentPreview()) return
    setImageBusy(true)
    setImageError('')
    try {
      const canvas = await renderETFImage(currentEtf)
      if (selectedRef.current !== exportKey || Date.now() > validUntil) return
      if (directDownload) downloadImage(canvas, `${currentEtf.id}-fiche-etf.png`)
      else setLightbox({ dataUrl: canvas.toDataURL('image/png'), filename: currentEtf.id + '-fiche-etf.png', title: currentEtf.name })
    } catch (error) {
      setImageError(error.message || 'L’image n’a pas pu être créée. Réessaie.'); notifyPublication('Impossible de préparer l’image. Réessaie.', 'error')
    } finally {
      setImageBusy(false)
    }
  }


  return (
    <div className="es-scope">
      <PageHeader
        title="Présentation d'ETF"
        subtitle={`Bibliothèque de ${ETFS.length} ETF`}
      />

      <ToolWorkspace validUntil={validUntil} renderImage={() => renderETFImage(currentEtf)} imageAlt={`Fiche ETF ${currentEtf.name}`} actions={<>
        <Button type="button" variant="secondary" onClick={copyCurrent}>{copied ? '✅ Copié !' : '📋 Copier le texte'}</Button>
        <Button type="button" onClick={() => generateSummaryImage(true)} disabled={imageBusy}>{imageBusy ? 'Création de l’image…' : 'Télécharger l’image'}</Button>
        <ActionMenu><Button type="button" variant="secondary" onClick={() => generateSummaryImage()} disabled={imageBusy}>🖼️ Image récapitulative</Button>
        </ActionMenu>
      </>}>
        <section className="es-preparation tool-settings" aria-labelledby="es-preparation-title">
          <div className="es-panel-heading"><h2 id="es-preparation-title">Réglages de la fiche</h2></div>
          <div className="es-controls">
            <div className="es-select-shell">
              <AssetPicker id="es-etf-select" className="es-select" label="Choisir un ETF" items={options} value={currentId} onChange={selectETF} selectOnGroupChange />
            </div>
            <label>Devise des performances <ChoicePicker aria-label="Devise des performances" value={effectiveCurrency} onChange={e => setCurrency(e.target.value)}><option value="native">Devise d’origine</option>{currencies.map(c => <option key={c} value={c}>{c === 'EUR' ? 'Euros (EUR)' : 'Dollars (USD)'}</option>)}</ChoicePicker></label>
            <Button type="button" variant="secondary" onClick={pickRandom}>🔄 ETF aléatoire</Button>
            <AssetToolLinks isin={currentEtf.isin} exclude="sheet" />
            {performanceHref && <Button as={Link} to={performanceHref} variant="secondary">Voir sa performance</Button>}
          </div>
          <SupportAlternatives key={currentId} etf={currentEtf} onSelect={selectETF} />
          {imageError && <p role="alert" className="es-disclaimer">{imageError}</p>}
        </section>
        <section className="tool-preview" aria-label="Publication ETF">
          <div className="es-preview-heading"><h2>Aperçu de la publication</h2></div>
          <article className="es-card">
            <div className="es-post-text">{postText}</div>
            <EtfDetails key={currentId} etf={currentEtf} />
          </article>
          <p className="es-disclaimer" style={{ marginTop: 16 }}>{historical || aumExpired
            ? [historical && 'Performances historiques uniquement. Vérification du calendrier en attente.', aumExpired && 'Encours en attente de vérification.'].filter(Boolean).join(' ')
            : 'Données actualisées automatiquement, sans cotation en temps réel.'}</p>
        </section>
      </ToolWorkspace>

      {lightbox && <Lightbox currentPreview={currentPreview} {...lightbox} onClose={() => setLightbox(null)} />}
    </div>
  )
}

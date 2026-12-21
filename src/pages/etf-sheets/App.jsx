import PublicationChecks from '../../design-system/PublicationChecks'
import { sheetChecks } from './checks.js'
import { publication } from './publication.js'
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
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ETFS, OPTIONS, readSheetRecord, ETF_PUBLICATION_DATA } from './records.js'
import { getAnnualPerformance } from './annualPerformance'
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

function EtfDetails({ model }) {
  const {e,place,pea,assets,structure,history,composition,benchmark}=model
  const commodities = model.basket ? commodityAllocationLines(e.isin) : []
  const facts = [
    'ISIN : '+e.isin,
    'Cotation : '+place.exchange+' · '+place.currency+' · '+place.ticker,
    e.feeLabel+' : '+model.fee,
    e.swapFee && 'Frais de swap : '+e.swapFee,
    assets && 'Encours : '+assets.label+' · '+assets.value,
    pea+(model.peaEvidence?' · '+model.peaEvidence:''),
    'Caractéristiques vérifiées le '+model.factsDate+' · Cotation vérifiée le '+place.checkedAt.split('-').reverse().join('/'),
    model.dividend,
    model.domicile,structure,e.shareCurrency && 'Devise de la part : '+e.shareCurrency,
    benchmark,composition,history,...commodities,
  ]
  return <details className="es-details">
    <summary>Détails et performances</summary>
    <ul className="es-facts">{facts.filter(Boolean).map(f=><li key={f}><span className="es-fv">{f}</span></li>)}</ul>
    {model.peaUrl && <a href={model.peaUrl} target="_blank" rel="noreferrer">Source du statut PEA</a>}
  </details>
}

function Lightbox({ dataUrl, filename, title, onClose, currentDay }) {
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
    if (!currentDay()) return
    if (navigator.share) {
      try {
        const res = await fetch(dataUrl)
        const blob = await res.blob()
        if (!currentDay()) return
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
        if (!currentDay() || err?.name === 'AbortError') return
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
    if (!currentDay()) return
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

  const [currency, setCurrency] = usePublicationPreference('etf-performance-currency', 'native', value => ['native','EUR','USD'].includes(value))
  const sourceEtf = readSheetRecord(currentId)
  const currencies = annualPerformanceCurrencies(getAnnualPerformance(sourceEtf))
  const effectiveCurrency = currencies.includes(currency) ? currency : 'native'
  const [selectedPlace,setPlace] = useState(null)
  const places = ETF_PUBLICATION_DATA[sourceEtf.isin].listings
  const currentEtf = useMemo(()=>getPresentationCopy({...sourceEtf,performanceCurrency:effectiveCurrency}),[sourceEtf,effectiveCurrency])
  const listing = selectedPlace?.id===currentId ? places[selectedPlace.index] : sourceEtf.listing
  // The validity windows are whole UTC days. Recheck a suspended tab on wake.
  const [day,setDay]=useState(()=>new Date().toISOString().slice(0,10))
  useEffect(()=>{
    function refresh(){ setDay(new Date().toISOString().slice(0,10)) }
    const timer=setTimeout(refresh,Math.max(1,Date.parse(day)+86400000-Date.now()))
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('focus',refresh)
    window.addEventListener('pageshow',refresh)
    return ()=>{
      clearTimeout(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('focus',refresh)
      window.removeEventListener('pageshow',refresh)
    }
  },[day])
  function currentDay() {
    const today=new Date().toISOString().slice(0,10)
    if(day===today) return true
    setDay(today)
    return false
  }
  const model = useMemo(()=>publication(currentEtf,listing,new Date(day)),[currentEtf,listing,day])
  const reviewNote = model.reservations?.length>0 && <p className="es-disclaimer" role="note">
    {model.reservations.join(' ')}
    {model.swapSource && <> <a href={model.swapSource} target="_blank" rel="noreferrer">Source du swap</a></>}
  </p>
  const blocked = Boolean(model.blocked)
  const postText = model.long
  const exportKey = JSON.stringify([day,currentId,effectiveCurrency,listing?.mic,listing?.ticker,listing?.currency])
  const render = useMemo(()=>{
    // Share the exact encoded pixels between preview and download for this selection only.
    let pending
    return () => pending ??= renderETFImage(model).then(canvas=>{
      if (new Date().toISOString().slice(0,10)!==day) throw new Error('Actualisez la fiche avant de télécharger.')
      return canvas.toDataURL('image/png')
    })
      .catch(error=>{pending=null;throw error})
  },[model,day])
  useLayoutEffect(() => {
    selectedRef.current = exportKey
    setImageError('')
    setLightbox(null)
    setCopied(false)
    return () => { selectedRef.current = null }
  }, [exportKey])

  const performanceHref = getPerformanceHref(currentEtf.isin)

  const options = useMemo(() => OPTIONS, [])

  function selectETF(id) {
    if (id!==currentId) selectedRef.current = null
    setPlace(null)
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

  async function copyCurrent() {
    if (blocked || !currentDay()) return
    try {
      await copyPublicationText(postText)
      if (selectedRef.current !== exportKey || !currentDay()) return
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { setCopied(false) }
  }

  async function generateSummaryImage(directDownload = false) {
    if (blocked || imageBusy || !currentDay()) return
    setImageBusy(true)
    setImageError('')
    try {
      const png = await render()
      if (selectedRef.current !== exportKey || !currentDay()) return
      if (directDownload) downloadImage(png, `${currentEtf.id}-fiche-etf.png`)
      else setLightbox({ exportKey, dataUrl: png, filename: currentEtf.id + '-fiche-etf.png', title: currentEtf.name })
    } catch (error) {
      if (selectedRef.current !== exportKey || !currentDay()) return
      setImageError(error.message || 'L’image n’a pas pu être créée. Réessaie.'); notifyPublication('Impossible de préparer l’image. Réessaie.', 'error')
    } finally {
      setImageBusy(false)
    }
  }


  return (
    <div className="es-scope">
      <PageHeader
        title="Présentation d'ETF"
        subtitle={`Bibliothèque de ${ETFS.length} supports`}
      />

      <ToolWorkspace className="es-layout" key={day} validUntil={Date.parse(day)+86400000-1} renderImage={render} imageDisabled={blocked} imageFilename={currentId+'-fiche-etf.png'} imageAlt={`Fiche ETF ${currentEtf.name}`} actions={<>
        <PublicationChecks checks={sheetChecks(currentEtf, listing, model, new Date(day))} />
        <Button type="button" variant="secondary" disabled={blocked} onClick={copyCurrent}>{copied ? '✅ Copié !' : '📋 Copier le texte'}</Button>
        <Button type="button" onClick={() => generateSummaryImage(true)} disabled={blocked || imageBusy}>{imageBusy ? 'Création de l’image…' : 'Télécharger l’image'}</Button>
        <ActionMenu><Button type="button" variant="secondary" onClick={() => generateSummaryImage()} disabled={blocked || imageBusy}>🖼️ Image récapitulative</Button>
        </ActionMenu>
      </>}>
        <section className="es-preparation tool-settings" aria-labelledby="es-preparation-title">
          <div className="es-panel-heading"><h2 id="es-preparation-title">Réglages de la fiche</h2></div>
          <div className="es-controls">
            <div className="es-select-shell">
              <AssetPicker id="es-etf-select" className="es-select" label="Choisir un ETF" items={options} value={currentId} onChange={selectETF} selectOnGroupChange />
            </div>
            <label className="es-listing">Cotation
              <ChoicePicker key={currentId} aria-label="Cotation" value={places.findIndex(x=>x.ticker===listing?.ticker && x.mic===listing?.mic && x.currency===listing?.currency)}
                onChange={event=>{ setPlace({id:currentId,index:Number(event.target.value)}) }}>
                {places.map((x,index)=><option key={index} value={index}>{x.ticker} · {x.exchange} · {x.currency}</option>)}
              </ChoicePicker>
            </label>
            <label>Devise des performances <ChoicePicker aria-label="Devise des performances" value={effectiveCurrency} onChange={e => { if(e.target.value!==effectiveCurrency) selectedRef.current=null; setCurrency(e.target.value) }}><option value="native">Devise d’origine</option>{currencies.map(c => <option key={c} value={c}>{c === 'EUR' ? 'Euros (EUR)' : 'Dollars (USD)'}</option>)}</ChoicePicker></label>
            <Button type="button" variant="secondary" onClick={pickRandom}>🔄 ETF aléatoire</Button>
            <AssetToolLinks isin={currentEtf.isin} exclude="sheet" />
            {performanceHref && <Button as={Link} to={performanceHref} variant="secondary">Voir sa performance</Button>}
          </div>
          {!blocked && <p className="es-date">{model.note}</p>}
          {reviewNote}
          <SupportAlternatives key={currentId} etf={currentEtf} onSelect={selectETF} />
          {imageError && <p role="alert" className="es-disclaimer">{imageError}</p>}
        </section>
        <section className="tool-preview" aria-label="Publication ETF">
          <div className="es-preview-heading"><h2>Aperçu de la publication</h2></div>
          {blocked ? <p role="alert">{model.blocked}</p> : <article className="es-card" data-isin={currentEtf.isin} data-currency={effectiveCurrency}>
            <p className="es-date">{model.note}</p>
            {reviewNote}
            <div className="es-post-text">{postText}</div>
            <p>{Array.from(postText).length.toLocaleString('fr-FR')} caractères · Publication longue</p>
            <EtfDetails key={exportKey} model={model} />
          </article>}
          <p className="es-disclaimer" style={{ marginTop: 16 }}>Vérifiez les sources et la date d’arrêté avant de publier.</p>
        </section>
      </ToolWorkspace>

      {lightbox?.exportKey === exportKey && <Lightbox currentDay={currentDay} {...lightbox} onClose={() => setLightbox(null)} />}
    </div>
  )
}

import { MODEL_INVESTORS, investorModel, modelNatureLabel } from '../../data/investor-models.js'
const PortfolioDetails = lazy(() => import('./PortfolioDetails.jsx'))
import {
  notifyPublication,
  copyPublicationText,
  startPublicationDownload,
} from '../../design-system/publicationActions.js'
import { downloadImage } from '../../design-system/downloadImage.js'
import { session } from './d4/session.js'
import { publicationIssue } from './eligibility.js'
const DraftEditor = lazy(() => import('./DraftEditor.jsx'))
const Panel = lazy(() => import('./d4/Panel.jsx'))
const legacy = new URLSearchParams(location.search).get('investorRender') === 'legacy'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import WorkspaceActions from '../../design-system/WorkspaceActions'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import { lazy, Suspense, useEffect, useState, useRef, useMemo, useLayoutEffect } from 'react'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import { ATTRIBUTION, buildTweet, dateFR, holdingName, INVESTORS, loadPortfolio, percentage } from './data.js'
import { portraitCredits } from './media.js'
import {
  INVESTOR_PROFILES,
  investorIntroduction as profileIntroduction,
} from '../../data/investor-profiles.js'
import { publicationPlan, portfolioOwner, cash, reportedAmount } from './publication.js'
import { draftBasis, editorialCopy, quarterLabel } from './editorial.js'
import { readPreference, writePreference } from '../../lib/publication-preferences.js'
import './style.css'

// Load the Canvas renderer when the user opens or downloads the image.

const investorIntroduction = (slug) => investorModel(slug)?.intro ?? profileIntroduction(slug)
const draftKey = (slug) => `investor-draft:${slug}`
const validDraft = (value) => typeof value?.text === 'string' && typeof value.basis === 'string'
const introKey = (slug) => `investor-intro:${slug}`
const stringValue = (value) => typeof value === 'string'
const timestampFR = (value) => {
  const date = new Date(value || NaN)
  return Number.isNaN(date.valueOf())
    ? 'inconnue'
    : `${date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' })} UTC`
}

export default function InvestorPortfolio() {
  const retained = useRef(new Map())
  const [retry, setRetry] = useState(0)
  const [slug, setSlug] = useState('tepper')
  const [choosing, choose] = useState(false)
  const [byTitle, setByTitle] = useState(false)
  const [loaded, setPortfolio] = useState(null)
  const portfolio = loaded?.identity.slug === slug ? loaded : null
  const [intro, setIntro] = useState(() => investorIntroduction('tepper'))
  const [modelDraft, setModelDraft] = useState('')
  const [drafts, setDrafts] = useState({})
  const [tweetLength, setTweetLength] = useState(null)
  const [limitInput, setLimitInput] = useState('')
  const [storageFailed, setStorageFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [pngError, setPngError] = useState('')
  const [copyError, setCopyError] = useState('')
  const [exporting, setExporting] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const previous = retained.current.get(slug)
    setPortfolio((current) => (current?.identity.slug === slug ? current : null))
    setIntro(
      investorModel(slug)
        ? investorIntroduction(slug)
        : readPreference(introKey(slug), investorIntroduction(slug), stringValue),
    )
    setModelDraft('')
    setDrafts((values) =>
      Object.hasOwn(values, slug)
        ? values
        : { ...values, [slug]: readPreference(draftKey(slug), null, validDraft) },
    )
    setLoading(true)
    setError('')
    setCopied(false)
    setCopyError('')
    loadPortfolio(slug, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        if (
          previous &&
          (previous.snapshot.periodEnd > next.snapshot.periodEnd ||
            (previous.snapshot.periodEnd === next.snapshot.periodEnd &&
              previous.snapshot.filedAt > next.snapshot.filedAt))
        )
          throw Error('Relevé antérieur reçu. Actualisation à vérifier.')
        retained.current.set(slug, {
          snapshot: { periodEnd: next.snapshot.periodEnd, filedAt: next.snapshot.filedAt },
        })
        setPortfolio(next)
        if (next.kind === 'model') setModelDraft(buildTweet(next))
      })
      .catch((problem) => {
        if (!controller.signal.aborted && problem.name !== 'AbortError') setError(problem.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [slug, retry])

  const model = investorModel(slug)
  useEffect(() => {
    if (model || tweetLength) return
    let active = true
    import('twitter-text/dist/parseTweet.js')
      .then(({ default: parseTweet }) => {
        if (active) setTweetLength(() => (text) => parseTweet(text).weightedLength)
      })
      .catch(() => {
        if (active) setTweetLength(() => (text) => [...text].length)
      })
    return () => {
      active = false
    }
  }, [model, tweetLength])
  const portrait = portfolio && !model ? portraitCredits(portfolio) : null
  const issue = useMemo(() => publicationIssue(portfolio), [portfolio])
  const ready = portfolio && !loading && !issue && !error
  const review = useMemo(
    () => (portfolio?.identity.slug === slug && !model ? editorialCopy(portfolio) : null),
    [portfolio, model, slug],
  )
  const basis = useMemo(() => (!model ? draftBasis(portfolio) : null), [portfolio, model])
  const saved = drafts[slug]
  const draft = model ? modelDraft : (saved?.text ?? (portfolio ? buildTweet(portfolio) : ''))
  const limit = Number(limitInput) || 280
  const count = tweetLength?.(draft) ?? 0
  const needsReview = ready && !model && (saved ? saved.basis !== basis : review.status === 'review')
  const canCopy = ready && Boolean(draft.trim()) && !needsReview
  const plan = legacy && ready && !model ? publicationPlan(portfolio) : null
  const shown = plan?.entries || portfolio?.holdings.slice(0, model ? undefined : 8) || []
  const job = useMemo(() => session(portfolio, byTitle, legacy), [portfolio, byTitle, loading, retry])
  useLayoutEffect(() => {
    if (job.controller.signal.aborted) job.controller = new AbortController()
    setExporting(false)
    setPngError('')
    return () => job.controller.abort()
  }, [job])
  const file =
    'portefeuille-' +
    slug +
    '-' +
    (model ? model.checkedAt : portfolio?.snapshot.periodEnd) +
    '-' +
    'd4r2-' + (model ? 'modele' : byTitle ? 'titres' : 'consolide')
  const imageFilename = legacy
    ? `portefeuille-${slug}-${model ? 'allocation-modele' : portfolio?.snapshot.periodEnd}.png`
    : file + '-001.png'
  const renderImage = job.image
  const sources = INVESTOR_PROFILES[slug]?.sourceUrls ?? model?.sourceUrls ?? []

  function updateIntro(value) {
    setIntro(value)
    setCopied(false)
    if (model && portfolio) setModelDraft(buildTweet(portfolio, value))
    else if (!writePreference(introKey(slug), value, stringValue)) setStorageFailed(true)
  }

  function saveDraft(text, reviewedBasis = saved?.basis ?? (needsReview ? 'pending' : basis)) {
    setCopied(false)
    if (model) return setModelDraft(text)
    const record = { text, basis: reviewedBasis }
    setDrafts((values) => ({ ...values, [slug]: record }))
    setStorageFailed(!writePreference(draftKey(slug), record, validDraft))
  }

  async function copy(text, short = false) {
    setCopyError('')
    setCopied(false)
    try {
      await copyPublicationText(text)
      if (short) notifyPublication('Version courte copiée.')
      else setCopied(true)
    } catch {
      setCopyError('Copie impossible. Sélectionne le texte à copier.')
    }
  }

  function save(content, type, suffix) {
    const url = URL.createObjectURL(new Blob([content], { type })),
      link = document.createElement('a')
    link.href = url
    link.download = `portefeuille-${slug}-${portfolio.snapshot.periodEnd}.${suffix}`
    startPublicationDownload(link)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  async function downloadData(format) {
    setError('')
    try {
      const { detailedExport, detailedCSV } = await import('./exports.js')
      job.controller.signal.throwIfAborted()
      save(
        format === 'json' ? JSON.stringify(detailedExport(portfolio), null, 2) : detailedCSV(portfolio),
        format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
        format,
      )
    } catch (problem) {
      if (!job.controller.signal.aborted) notifyPublication(problem.message, 'error')
    }
  }
  async function downloadDetails() {
    setExporting(true)
    setError('')
    try {
      const [{ detailedExport, detailedCSV, renderDetailedPages }, { zipStore, dataURLBytes }] =
        await Promise.all([import('./exports.js'), import('../../lib/zip-store.js')])
      const pages = await renderDetailedPages(portfolio)
      const files = pages.map((png, i) => ({ name: `detail-${i + 1}.png`, bytes: dataURLBytes(png) }))
      const encode = (value) => new TextEncoder().encode(value)
      files.push(
        { name: 'positions.json', bytes: encode(JSON.stringify(detailedExport(portfolio), null, 2)) },
        { name: 'positions.csv', bytes: encode(detailedCSV(portfolio)) },
      )
      job.controller.signal.throwIfAborted()
      save(zipStore(files), 'application/zip', 'zip')
    } catch (problem) {
      if (!job.controller.signal.aborted) notifyPublication(problem.message, 'error')
    } finally {
      if (!job.controller.signal.aborted) setExporting(false)
    }
  }
  async function download() {
    setExporting(true)
    setPngError('')
    try {
      const image = await renderImage()
      job.controller.signal.throwIfAborted()
      downloadImage(image, imageFilename)
    } catch (problem) {
      if (job.controller.signal.aborted) return
      setPngError(problem.message || 'Rendu indisponible.')
    } finally {
      if (!job.controller.signal.aborted) setExporting(false)
    }
  }

  return (
    <div className="ip-scope">
      <PageHeader
        title="Portefeuille d’investisseur"
        subtitle="Déclarations 13F et allocations modèles publiées, avec texte modifiable et visuel assorti."
      />
      {error && (
        <p role="alert" className="ip-error">
          {error}{' '}
          <Button type="button" onClick={() => setRetry((value) => value + 1)}>
            Réessayer le chargement
          </Button>
        </p>
      )}
      {pngError && ready && (
        <div role="alert" className="ip-error">
          Image indisponible.{' '}
          <Button type="button" onClick={download} disabled={exporting}>
            Réessayer le PNG
          </Button>
          <details>
            <summary>Diagnostic</summary>
            {pngError}
          </details>
        </div>
      )}
      <ToolWorkspace
        renderImage={renderImage}
        imageFilename={imageFilename}
        imageDisabled={!ready}
        imageAlt={`Portefeuille ${portfolio ? portfolioOwner(portfolio) : 'investisseur'}`}
      >
        <section className="ip-panel tool-settings">
          <div className="asset-picker ip-choose">
            <label htmlFor="ip-investor">Choisir un investisseur</label>
            <Button variant="secondary" aria-expanded={choosing} onClick={() => choose(!choosing)}>
              Modifier
            </Button>
            <div hidden={!choosing}>
              <ChoicePicker
                id="ip-investor"
                value={slug}
                onChange={(event) => {
                  choose(false)
                  setByTitle(false)
                  setSlug(event.target.value)
                }}
              >
                <optgroup label="Déclarations de sociétés ou de fonds · 13F">
                  {INVESTORS.map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Méthodes · allocations modèles et adaptations">
                  {MODEL_INVESTORS.map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              </ChoicePicker>
            </div>
          </div>
          {ready && !legacy && (
            <Suspense fallback={<p>Chargement…</p>}>
              <Panel {...{ job, p: portfolio, byTitle, setByTitle, file }} />
            </Suspense>
          )}
          {portfolio && issue && <p role="status">{issue}</p>}
          <p className="ip-bio">{intro.trim() || investorIntroduction(slug)}</p>
          {loading && <p role="status">Chargement du portefeuille…</p>}
        </section>
        <section className="ip-panel tool-preview">
          {portfolio && (
            <>
              <div className="ip-meta">
                <strong>
                  {portfolio.identity.displayName} · {portfolio.identity.entityName}
                </strong>
                {model ? (
                  <>
                    <span>
                      {modelNatureLabel(model)} · {model.publication}
                    </span>
                    <span>{model.scope}</span>
                    <span>
                      Source contrôlée le {dateFR(model.checkedAt)} · {model.locator}
                    </span>
                  </>
                ) : (
                  <span>
                    {ready ? 'Positions' : 'Période du relevé incomplet'} ·{' '}
                    {quarterLabel(portfolio.snapshot.periodEnd)} · {dateFR(portfolio.snapshot.periodEnd)}
                    {portfolio.snapshot.filedAt && ` · déposées le ${dateFR(portfolio.snapshot.filedAt)}`}
                  </span>
                )}
                <span>
                  {portfolio.holdings.length}{' '}
                  {model ? 'classes d’actifs · poids cibles' : 'positions accessibles · hors options'}
                </span>
                {!model && (
                  <>
                    <span role="status">
                      {issue
                        ? `Données incomplètes : ${issue}`
                        : portfolio.snapshot.coverReconciliation
                          ? 'Données prêtes · écart entre la page de garde et les lignes SEC signalé'
                          : 'Données prêtes · montants et total cohérents'}
                    </span>
                    {portfolio.snapshot.reconciliationWarning && (
                      <span role="status">{portfolio.snapshot.reconciliationWarning}</span>
                    )}
                    {portfolio.lastError && (
                      <span role="alert">
                        Dernière actualisation en échec : {portfolio.lastError}. Dernier relevé conservé.
                      </span>
                    )}
                    <span>
                      {ready
                        ? `Relevé SEC vérifié le ${timestampFR(portfolio.positionsCollectedAt || portfolio.fetchedAt)}`
                        : 'Aucun relevé SEC qualifié.'}
                    </span>
                    <span>Dernière tentative de collecte le {timestampFR(portfolio.lastAttemptAt)}</span>
                    {!portfolio.snapshot.filedAt && (
                      <span>Date de publication non transmise par la source.</span>
                    )}
                    {portfolio.snapshot.reconciliationDifference !== undefined &&
                      portfolio.snapshot.reconciliationDifference !== 0 && (
                        <span>
                          {portfolio.snapshot.coverReconciliation
                            ? 'Écart entre la page de garde et la somme des lignes SEC'
                            : 'Écart d’arrondi de la déclaration'}{' '}
                          : {Math.abs(portfolio.snapshot.reconciliationDifference).toLocaleString('fr-FR')}{' '}
                          $US. Les poids utilisent la somme des lignes.
                        </span>
                      )}
                    {portfolioOwner(portfolio) !== portfolio.identity.displayName && (
                      <span>
                        Lien de gestion non confirmé pour cette période : publication au nom de l’entité
                        déclarante.
                      </span>
                    )}
                    {portfolio.identity.declaringCik && (
                      <span>Déclarant SEC : CIK {portfolio.identity.declaringCik}</span>
                    )}
                    {portfolio.snapshot.securityIdentityNote && (
                      <span>{portfolio.snapshot.securityIdentityNote}</span>
                    )}
                    {portfolio.total && (
                      <span>
                        Valeur des positions déclarées hors options :{' '}
                        {cash(portfolio.total, portfolio.snapshot.currency)}
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setRetry((value) => value + 1)}
                      disabled={loading}
                    >
                      Actualiser les données disponibles
                    </Button>
                  </>
                )}
              </div>
              <div className="ip-grid">
                <div
                  className="ip-preview"
                  aria-label={model ? 'Répartition cible complète' : 'Positions du visuel'}
                >
                  {!model && !legacy && <strong>Principaux titres hors options</strong>}
                  {shown.map((row, i) => (
                    <div className="ip-row" key={`${row.ticker}-${i}`}>
                      <span
                        className="ip-dot"
                        style={{ background: ['#dcba75', '#54d5b0', '#6da9e7', '#d9928b', '#a89bd9'][i % 5] }}
                      />
                      <span>
                        {row.label || row.displayLabel || holdingName(row)}{' '}
                        <small>
                          {row.ticker}
                          {Number.isFinite(row.value) && ` · ${reportedAmount(row)}`}
                        </small>
                      </span>
                      <strong>{percentage(row.weight)}</strong>
                    </div>
                  ))}
                </div>
                <Suspense fallback={<p>Chargement du texte…</p>}>
                  <DraftEditor
                    {...{
                      intro,
                      updateIntro,
                      investorIntroduction,
                      slug,
                      sources,
                      draft,
                      saveDraft,
                      model,
                      ready,
                      needsReview,
                      saved,
                      review,
                      basis,
                      storageFailed,
                      tweetLength,
                      limitInput,
                      setLimitInput,
                      count,
                      limit,
                      copy,
                    }}
                  />
                </Suspense>
              </div>
              <WorkspaceActions>
                <Button type="button" onClick={() => copy(draft)} disabled={!canCopy}>
                  {copied ? '✅ Copié' : '📋 Copier le tweet'}
                </Button>
                <Button type="button" onClick={download} disabled={exporting || !ready}>
                  {exporting ? 'Création du PNG…' : '⬇️ Télécharger le PNG'}
                </Button>
              </WorkspaceActions>
              {copyError && (
                <p role="alert" className="ip-error">
                  {copyError}
                </p>
              )}
              {!model && (
                <>
                  <details open={legacy || undefined}>
                    <summary>Sources, crédits et méthode</summary>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!ready}
                      onClick={() => downloadData('json')}
                    >
                      Télécharger le détail JSON et les crédits
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!ready}
                      onClick={() => downloadData('csv')}
                    >
                      Télécharger toutes les positions CSV
                    </Button>
                    {legacy && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={downloadDetails}
                        disabled={exporting || !ready}
                      >
                        Télécharger les PNG détaillés (ZIP)
                      </Button>
                    )}
                    <Suspense fallback={<p>Chargement du détail…</p>}>
                      <PortfolioDetails {...{ portfolio, portrait, plan }} />
                    </Suspense>
                  </details>
                </>
              )}
              {model && (
                <>
                  <p className="ip-note">{model.method}</p>
                  <p className="ip-note">{model.caution}</p>
                  <p className="ip-note">
                    Cibles théoriques, sans performance ni conversion en produits UCITS. Le visuel utilise les
                    poids du modèle ; une modification manuelle du texte ne modifie pas ces cibles.
                  </p>
                </>
              )}
              <p className="ip-credit">
                {model
                  ? 'Source : publication de la méthode'
                  : portfolio.identity.dataProvider === 'FolioFact'
                    ? 'Données : FolioFact · déclarations SEC 13F'
                    : portfolio.identity.dataProvider === 'SEC'
                      ? 'Données : SEC EDGAR'
                      : ATTRIBUTION}{' '}
                ·{' '}
                <a href={portfolio.sourceUrl} target="_blank" rel="noreferrer">
                  Voir{' '}
                  {model
                    ? 'la publication'
                    : portfolio.identity.dataProvider === 'FolioFact'
                      ? 'FolioFact'
                      : portfolio.identity.dataProvider === 'SEC'
                        ? 'la déclaration'
                        : 'Tracefour'}{' '}
                  ↗
                </a>
              </p>
            </>
          )}
          {!portfolio && (
            <p role="status">
              {loading ? 'Chargement du portefeuille…' : 'Choisis un investisseur dans les réglages.'}
            </p>
          )}
        </section>
      </ToolWorkspace>
    </div>
  )
}

import { publicationDates } from './x-history.js'

import { notifyPublication } from '../../design-system/publicationActions.js'
import { contentValidity, renderBankCopy, bankToday, reviewPolicy } from './validity.js'
import { forwardRef, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TWEETS as ARCHIVED_TWEETS, CATEGORIES, GOLD_CATEGORIES, COOLDOWN_DAYS } from './data'
import { categoryLabel, selectBank, publicationBadge, todayStr, isInCooldown } from './lib'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import './tweet-bank.css'
import { groupTweetVariants, curateTweet } from '../../lib/tweet-discovery.js'

import { DRAFTS_KEY, LAST_PUBLICATION_KEY } from './storage.js'
import { useBankRecord } from './useBankRecord.js'

const SundayPanel = lazy(() => import('./SundayPanel.jsx'))
const QuestionCounter = lazy(() => import('./QuestionCounter.jsx'))
const ARCHIVES = ARCHIVED_TWEETS.map(curateTweet)

// Repli en cascade Clipboard API → execCommand → sélection manuelle — même pattern que les autres
// outils de l'app (cf. etf-sheets/App.jsx, investment-calculator/App.jsx), jamais partagé entre
// dossiers d'outils dans ce repo (petite fonction dupliquée par design, pas une donnée).
function fallbackCopy(text, textareaEl) {
  if (textareaEl) {
    textareaEl.select()
    textareaEl.setSelectionRange(0, text.length)
    try {
      return document.execCommand('copy')
    } catch {
      return false
    }
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  ta.style.left = '-9999px'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(ta)
  return ok
}

const BankFilters = lazy(() => import('./BankFilters.jsx'))
const frenchDate = value => value.split('-').reverse().join('/')

// forwardRef : le <textarea> lui-même doit être accessible au parent (TweetCard), qui s'en sert
// comme dernier repli de copie (sélection manuelle du texte) si Clipboard API ET execCommand
// échouent tous les deux — jamais un <div> englobant, sur lequel .select()/.setSelectionRange
// n'existent pas.
const TweetText = forwardRef(function TweetText({ text, onChange }, ref) {
  useLayoutEffect(() => {
    const el = ref?.current
    if (!el) return
    const resize = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight + 2}px`
    }
    resize()
    let width = el.clientWidth
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return
      width = el.clientWidth
      resize()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [text, ref])
  return <textarea ref={ref} className="tb-tweet-text" aria-label="Texte de la publication" value={text} onChange={(e) => onChange(e.target.value)} spellCheck={false} rows={2} />
})

function TweetCard({ tweet, draft, onDraftChange, familyDate, lastPublished, onMarkToday, onSetDate, onClearDate, today }) {
  const textareaRef = useRef(null)
  const [manualCopy, setManualCopy] = useState('')
  const [copyLabel, setCopyLabel] = useState('📋 Copier')
  const badge = publicationBadge(familyDate, today)
  const isQuestion = tweet.category === 'Question dimanche'
  const resting = isInCooldown(familyDate, today)
  const validity = contentValidity(tweet, draft, today)
  const text = draft?.text ?? tweet.text
  const updateDraft = patch => onDraftChange(tweet.id, { ...draft, first:false, text, ...patch, checkedAt: null, verifiedText: null, verifiedAsOf: null })

  async function handleCopy(override) {
    if (isInCooldown(familyDate)) return
    if (!contentValidity(tweet, draft).ready) return
    const copyText = override ?? renderBankCopy(tweet, draft)
    let copied = false
    if (navigator.clipboard?.writeText) {
      try {
        // Timeout de sécurité : dans certains contextes restreints (webview, onglet sans focus —
        // reproduit en Chromium headless lors des tests), la Clipboard API ne rejette jamais et ne
        // résout jamais non plus, ce qui bloquerait indéfiniment le repli execCommand ci-dessous
        // sans lui — cf. "repli en cascade" demandé, précisément pour ce genre de cas.
        await Promise.race([
          navigator.clipboard.writeText(copyText),
          new Promise((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), 800)),
        ])
        copied = true
      } catch {
        copied = false
      }
    }
    if (!copied) copied = fallbackCopy(copyText)
    if (copied) {
      notifyPublication('Texte copié.')
      setCopyLabel('✅ Copié')
      setTimeout(() => setCopyLabel('📋 Copier'), 1500)
    } else {
      notifyPublication('Copie indisponible. Sélectionne le texte pour le copier.', 'error')
      setManualCopy(copyText)
      setCopyLabel('Copie manuelle disponible')
      setTimeout(() => setCopyLabel('📋 Copier'), 2200)
    }
  }

  return (
    <article data-tweet-id={tweet.id} className={`tb-tweet${badge?.status === 'cooldown' ? ' cooldown' : ''}`}>
      <div className="tb-tweet-meta">
        <span className="tb-tag-month">{tweet.month}{tweet.month === 'Intemporel' ? '' : ' 2026'}</span>
        <span className={`tb-tag-cat${GOLD_CATEGORIES.includes(tweet.category) ? ' gold' : ''}`}>{categoryLabel(tweet.category)}</span>
        {tweet.theme && <span className="tb-tag-format">{tweet.theme}</span>}
        {(tweet.formats || []).filter(f => f !== tweet.category).map((f) => (
          <span key={f} className="tb-tag-format">
            {f}
          </span>
        ))}
        {badge && <span className={`tb-pub-badge ${badge.status}`}>{badge.label}</span>}
      </div>

      {resting && <p>Disponible le {new Date(Date.parse(familyDate) + COOLDOWN_DAYS * 86400000).toLocaleDateString('fr-FR', { timeZone:'UTC' })} · repos commun aux versions</p>}
      {[20, 28].includes(tweet.id) && <p>À relire avant copie · {tweet.id === 20 ? 'satire sur la retraite' : 'opinion sur le risque immobilier'}</p>}
      {!isQuestion && <div className="tb-flags">
        <label><input type="checkbox" checked={!!draft?.favorite} onChange={e => onDraftChange(tweet.id, {...draft, favorite:e.target.checked})} /> Favori local</label>
        {!lastPublished && !tweet.xHistory?.length && <label><input type="checkbox" checked={!!draft?.first} onChange={e => onDraftChange(tweet.id, {...draft, first:e.target.checked})} /> Je confirme ce texte inédit</label>}
      </div>}
      {tweet.xHistory?.map(post => <p key={post.status}>
        <a href={`https://x.com/epargnantlibre/status/${post.status}`} target="_blank" rel="noopener noreferrer">
          X · {post.date.split('-').reverse().join('/')} à {new Date(Number(BigInt(post.status) >> 22n) + 1288834974657).toLocaleTimeString('fr-FR', { timeZone:'Europe/Paris' })} (Paris){post.variant ? ' · variante de la question' : post.excerpt ? ' · début du texte reconnu' : ' · texte reconnu'}
        </a>
      </p>)}
      {tweet.relatedPost && <p>
        <a href={`https://x.com/epargnantlibre/status/${tweet.relatedPost.status}`} target="_blank" rel="noopener noreferrer">
          Sujet proche sur X · {tweet.relatedPost.date.split('-').reverse().join('/')} · hors délai de repos
        </a>
      </p>}
      <p className={`tb-validity${validity.ready ? ' ready' : ''}`} role="status">{validity.ready ? '✅' : '🕒'} {validity.label}</p>
      {tweet.title && <h2 className="tb-story-title">{tweet.title}</h2>}
      {tweet.alternativeHook && <p className="tb-story-length">Post long sur X · compte autorisant plus de 280 caractères requis · {Array.from(text).length.toLocaleString('fr-FR')} caractères · {tweet.angle}</p>}
      <TweetText ref={textareaRef} text={text} onChange={value => updateDraft({ text: value })} />
      {isQuestion && <Suspense fallback={<p>Comptage des caractères…</p>}><QuestionCounter text={text} /></Suspense>}
      {isQuestion && draft && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, tweet.personal ? { ...draft, text: tweet.text } : null)}>Revenir au texte {tweet.personal ? 'initial' : 'fourni'}</Button>}
      {tweet.image && <figure className="tb-tweet-image">
        <a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} target="_blank" rel="noreferrer" aria-label="Ouvrir l’image en taille réelle">
          <img src={`${import.meta.env.BASE_URL}${tweet.image.src}`} alt={tweet.image.alt} loading="lazy" width={1024} height={1536} />
        </a>
        <figcaption>{tweet.image.note && <p>{tweet.image.note}</p>}<a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} download={tweet.image.filename}>Télécharger l’image PNG</a></figcaption>
      </figure>}
      {!isQuestion && (!validity.ready || draft?.text !== undefined) && <div className="tb-review">
        <p>{reviewPolicy(tweet).kind === 'personal' ? 'Actualise ton bilan ou replace-le explicitement dans sa période d’origine.' : 'Vérifie les chiffres, la période, les hypothèses et les sources avant de réutiliser ce texte.'}</p>
        <label>Date de référence <input type="date" value={draft?.asOf ?? ''} max={today} onInput={event => updateDraft({ asOf: event.currentTarget.value })} /></label>
        <Button type="button" variant="secondary" onClick={() => updateDraft({ asOf: today })}>Utiliser la date d’aujourd’hui</Button>
        <label><input type="checkbox" checked={validity.ready && Boolean(draft?.checkedAt)} disabled={!draft?.asOf || !text.trim() || draft.asOf > bankToday()} onChange={event => onDraftChange(tweet.id, { ...draft, text, checkedAt: event.target.checked ? bankToday() : null, verifiedText: event.target.checked ? text : null, verifiedAsOf: event.target.checked ? draft.asOf : null })} /> J’ai vérifié ce texte et sa date de référence.</label>
        <small>{tweet.timeline ? 'Les preuves et la date de relecture restent séparées du récit copié.' : 'La date de référence sera ajoutée au texte copié. Les bilans et chiffres de marché sont à revérifier le jour de leur réutilisation.'}</small>
        {draft?.text !== undefined && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, draft.favorite ? {favorite:true} : null)}>Revenir au texte archivé</Button>}
      </div>}
      {tweet.alternativeHook && <details className="tb-sources">
        <summary>Accroche alternative</summary>
        <p>{tweet.alternativeHook}</p>
        <Button type="button" variant="secondary" disabled={!validity.ready || resting} onClick={() => handleCopy(tweet.alternativeHook)}>Copier l’accroche alternative</Button>
      </details>}
      {tweet.timeline && <details className="tb-sources tb-evidence">
        <summary>Dossier de preuves et limites</summary>
        <p><strong>Protagonistes.</strong> {tweet.protagonists}</p>
        <ol>{tweet.timeline.map(step => <li key={step.date}><strong>{step.date}.</strong> {step.fact} <span>({step.sources.join(', ')})</span></li>)}</ol>
        <p><strong>Points non établis et limites</strong></p>
        <ul>{tweet.uncertainties.map(item => <li key={item}>{item}</li>)}</ul>
      </details>}
      {tweet.reviewNotes?.length > 0 && <details className="tb-sources"><summary>Revue du guide et limites</summary><ul>{tweet.reviewNotes.map(note => <li key={note}>{note}</li>)}</ul></details>}
      {tweet.sources?.length > 0 && <details className="tb-sources">
        <summary>Sources de ce texte</summary>
        <ul>{tweet.sources.map((source, index) => <li key={`${source.url}-${index}`}>
          <a href={source.url} target="_blank" rel="noreferrer">{source.id ? `${source.id} · ` : ''}{source.label} ↗</a>
          {source.note && <p>{source.note} Document : {source.publishedAt} · consulté le {source.checkedAt}.</p>}
        </li>)}</ul>
      </details>}

      {resting && <p role="status">Ce sujet est encore au repos. La copie sera disponible après {COOLDOWN_DAYS} jours depuis sa dernière publication.</p>}
      {manualCopy && !resting && <label>Texte complet à copier <textarea aria-label="Copie manuelle avec date de référence" value={manualCopy} readOnly rows={6} onFocus={event => event.target.select()} /></label>}
      <div className="tb-tweet-actions">
        <Button type="button" onClick={() => handleCopy()} disabled={!validity.ready || resting}>
          {copyLabel}
        </Button>
        {isQuestion ? <label className="tb-published"><input type="checkbox" checked={Boolean(lastPublished)} onChange={event => event.target.checked ? onMarkToday(tweet.id) : onClearDate(tweet.id)} /> Publié</label> : <Button type="button" variant="secondary" disabled={!validity.ready} onClick={() => onMarkToday(tweet.id)}>
          Marquer publié aujourd'hui
        </Button>}
        {isQuestion && lastPublished && badge?.status === 'available' && <Button type="button" variant="secondary" disabled={!validity.ready} onClick={() => onMarkToday(tweet.id)}>Marquer republié aujourd’hui</Button>}
        <input
          type="date"
          className="tb-date-input"
          aria-label="Date de dernière publication"
          value={lastPublished || ''}
          max={todayStr()}
          title="Corriger ou saisir la date de dernière publication"
          onInput={(e) => {
            const field = e.currentTarget
            if (tweet.category === 'Guide ETF' && field.validity.rangeOverflow) {
              field.value = lastPublished || ''
              notifyPublication('Choisis une date de publication au plus tard aujourd’hui.', 'error')
              return
            }
            onSetDate(tweet.id, field.value)
          }}
        />
        {lastPublished && (
          <Button type="button" variant="ghost" onClick={() => onClearDate(tweet.id)}>
            Effacer la date
          </Button>
        )}
      </div>
    </article>
  )
}

function TweetVariantCard({ group, drafts, lastPub, tweets, ...props }) {
  const [selectedId, setSelectedId] = useState(null)
  const selected = group.variants.find(t => String(t.id) === String(selectedId))
    || group.variants.find(t => drafts[t.id]?.text !== undefined) || group.variants[0]
  const original = tweets.find(t => t.id === selected.id)
  return <section className="tb-variant-group">
    {group.variants.length > 1 && <div className="tb-variant-picker">
      <div>Versions de ce tweet <ChoicePicker aria-label={`Versions : ${group.title}`} value={selected.id} onChange={e => setSelectedId(e.target.value)}>
        {group.variants.map((t,i) => <option key={t.id} value={t.id}>{t.versionLabel || (String(t.id).replace(/^archive:/, '') === 'guide:multi-asset' ? 'Guide multi-actifs original · 5 ETF' : i === 0 ? 'Version de référence' : `Autre version ${i}`)} · archive {String(t.id)}{lastPub[t.id] ? ` · publiée le ${frenchDate(lastPub[t.id])}` : ''}</option>)}
      </ChoicePicker></div>
      {group.latestPublication && <p>Dernière publication du groupe : {frenchDate(group.latestPublication)}</p>}
    </div>}
    <TweetCard key={selected.id} {...props} tweet={original} draft={drafts[selected.id]} familyDate={group.latestPublication} lastPublished={lastPub[selected.id]} />
  </section>
}

export default function App() {
  const [searchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const [today, setToday] = useState(bankToday)
  useEffect(() => { const timer = setInterval(() => setToday(bankToday()), 60_000); return () => clearInterval(timer) }, [])
  const [overrides, setLastPub, datesError] = useBankRecord(LAST_PUBLICATION_KEY)
  const [drafts, setDrafts, draftsError] = useBankRecord(DRAFTS_KEY)
  function changeDraft(id, value) { setDrafts(previous => { const next = { ...previous }; if (value) next[id] = value; else delete next[id]; return next }) }
  const TWEETS = useMemo(() => [...ARCHIVES, ...Object.values(drafts).filter(d => d.question).map(d => d.question)], [drafts])
  const lastPub = useMemo(() => publicationDates(TWEETS, overrides), [TWEETS, overrides])
  const [randomId, setRandomId] = useState(null)
  const [filters, setFilters] = useState({
    theme: null,
    unpublished: false,
    archiveView: "",
    month: null,
    category: CATEGORIES.includes(requestedCategory) ? requestedCategory : null,
    format: null,
    search: '',
    hideCooldown: false,
    sortByAge: true,
  })


  const set = (patch) => { setRandomId(null); setFilters((f) => ({ ...f, ...patch })) }
  useEffect(() => {
    setFilters(previous => ({ ...previous, category: CATEGORIES.includes(requestedCategory) ? requestedCategory : null }))
  }, [requestedCategory])

  const groups = useMemo(() => groupTweetVariants(TWEETS.map(tweet => ({...tweet, copyReady:contentValidity(tweet,drafts[tweet.id],today).ready, text:drafts[tweet.id]?.text ?? tweet.text, last_published:lastPub[tweet.id] || ''}))), [TWEETS,lastPub,drafts,today])
  const groupDates = useMemo(() => Object.fromEntries(groups.map(t => [t.id,t.latestPublication])), [groups])
  const sunday = filters.category === 'Question dimanche'
  const list = useMemo(() => selectBank(groups, drafts, filters, today), [groups, drafts, filters, today])
  const displayedList = randomId ? list.filter(t => t.id === randomId) : list
  const available = groups.filter(g => !isInCooldown(g.latestPublication,today) && g.variants.some(v => v.copyReady)).length

  function markToday(id) {
    setDate(id, todayStr())
  }
  function setDate(id, value) {
    if (value && drafts[id]?.first) changeDraft(id, {...drafts[id], first:false})
    setLastPub((m) => {
      if (!value) {
        const next = { ...m }
        if (ARCHIVES.some(t => t.id === id && t.last_published)) next[id] = ''
        else delete next[id]
        return next
      }
      return { ...m, [id]: value }
    })
  }
  function clearDate(id) {
    setDate(id, null)
  }
  return (
    <div className={`tb-scope${sunday ? ' is-sunday' : ''}`}>
      <PageHeader
        title="Banque de tweets à recycler"
        subtitle={`${TWEETS.length} textes archivés — la fraîcheur du contenu et le repos de ${COOLDOWN_DAYS} jours sont contrôlés séparément.`}
      />

      <nav className="tb-sunday-access" aria-label="Espaces de la banque">
        <Button type="button" variant={sunday ? 'secondary' : 'primary'} onClick={() => set({ state:'', outside:false, topic:'', favorite:false, first:false, unpublished:false, archiveView: '', category: null, month: null, format: null, theme: null, search: '', hideCooldown: false })}>Toute la banque</Button>
        <Button type="button" variant={sunday ? 'primary' : 'secondary'} onClick={() => set({ state:'', outside:false, topic:'', favorite:false, first:false, unpublished:false, archiveView: '', category: 'Question dimanche', month: null, format: null, search: '', hideCooldown: false })}>☀️ Question dimanche</Button>
      </nav>
      {sunday && <Suspense fallback={<p>Chargement des questions…</p>}><SundayPanel tweets={TWEETS} drafts={drafts} setDrafts={setDrafts} resetFilters={set} list={list} groupDates={groupDates} randomId={randomId} setRandomId={setRandomId} /></Suspense>}
      {!sunday && <section className="tb-cloud" aria-label="Mes tweets">
        <div>
          <h2>Mes tweets · espace privé</h2>
          <p>Ici, les brouillons, les favoris et les corrections restent dans ce navigateur. Connectez-vous à Mes tweets pour consulter vos textes privés.</p>
        </div>
        <div className="tb-cloud-actions">
          <a href="https://epargnant-libre-mes-tweets.vvairat.chatgpt.site/?new=1">＋ Ajouter un tweet</a>
          <a href="https://epargnant-libre-mes-tweets.vvairat.chatgpt.site/">Ouvrir la banque complète</a>
        </div>
      </section>}

      {!sunday && <div className="tb-summary">
        <div className="tb-summary-cell">
          <div className="tb-summary-num">{TWEETS.length}</div>
          <div className="tb-summary-lbl">versions · {groups.length} sujets</div>
        </div>
        <div className="tb-summary-cell">
          <div className="tb-summary-num">{groups.filter(tweet => publicationBadge(tweet.latestPublication,today)?.status === 'cooldown').length}</div>
          <div className="tb-summary-lbl">sujets en repos (&lt; {COOLDOWN_DAYS}j)</div>
        </div>
        <div className="tb-summary-cell">
          <div className="tb-summary-num">{available}</div>
          <div className="tb-summary-lbl">sujets prêts</div>
        </div>
      </div>}

      {!sunday && <p>{TWEETS.filter(tweet => !contentValidity(tweet, drafts[tweet.id], today).ready).length} textes à vérifier ou actualiser. Le mois d’archive n’est pas une date de vérification des chiffres.</p>}
      {draftsError && <p role="alert">La sauvegarde des brouillons est indisponible sur ce navigateur. {draftsError}</p>}
      {datesError && <p role="alert">Le suivi des dates de publication ne peut pas être enregistré. {datesError}</p>}
      <Suspense fallback={<p>Chargement des filtres…</p>}>
        <BankFilters sunday={sunday} filters={filters} set={set} />
      </Suspense>

      <p className="tb-count-line">
        {displayedList.length} sujet(s) · {displayedList.reduce((sum,g) => sum + g.variants.length, 0)} version(s)
      </p>

      {displayedList.length === 0 ? (
        <div className="tb-empty">Aucun tweet ne correspond à ces filtres.</div>
      ) : (
        <div className="tb-list">
          {displayedList.map((t) => (
            <TweetVariantCard key={t.id} group={t} tweets={TWEETS} drafts={drafts} lastPub={lastPub} onDraftChange={changeDraft} today={today} onMarkToday={markToday} onSetDate={setDate} onClearDate={clearDate} />
          ))}
        </div>
      )}
    </div>
  )
}


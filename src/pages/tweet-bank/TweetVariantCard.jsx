import BankChoice from './BankChoice.jsx'
import { forwardRef, lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { notifyPublication } from '../../design-system/publicationActions.js'
import { contentValidity, renderBankCopy, bankToday, reviewPolicy } from './validity.js'
import { GOLD_CATEGORIES, COOLDOWN_DAYS } from './data.js'
import { categoryLabel, publicationBadge, todayStr, isInCooldown } from './lib.js'
import { tools,metric,matchesView } from './selection.js'
import { score } from './history.js'
import { THEMES, tweetThemes } from '../../lib/tweet-discovery.js'
import Button from '../../design-system/Button'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
const QuestionCounter = lazy(() => import('./QuestionCounter.jsx'))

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


const frenchDate = value => value.split('-').reverse().join('/')

// forwardRef : le <textarea> lui-même doit être accessible au parent (TweetCard), qui s'en sert
// comme dernier repli de copie (sélection manuelle du texte) si Clipboard API ET execCommand
// échouent tous les deux — jamais un <div> englobant, sur lequel .select()/.setSelectionRange
// n'existent pas.
const TweetText = forwardRef(function TweetText({ text, onChange, readOnly }, ref) {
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
  return <textarea ref={ref} className="tb-tweet-text" aria-label="Texte de la publication" readOnly={readOnly} value={text} onChange={(e) => onChange(e.target.value)} spellCheck={false} rows={2} />
})

function TweetCard({ onLocalChange, tweet, draft, onDraftChange, familyDate, lastPublished, onMarkToday, onSetDate, onClearDate, today }) {
  const textareaRef = useRef(null)
  const [manualCopy, setManualCopy] = useState('')
  const [copyLabel, setCopyLabel] = useState('📋 Copier')
  const badge = publicationBadge(familyDate, today)
  const isQuestion = tweet.category === 'Question dimanche'
  const resting = isInCooldown(familyDate, today)
  const validity = contentValidity(tweet, draft, today)
  const text = draft?.text ?? tweet.text
  const changeMeta = patch => tweet.recovered ? onLocalChange(tweet,patch) : onDraftChange(tweet.id,{...draft,...patch})
  const updateDraft = patch => onDraftChange(tweet.id, { ...draft, first:false, text, ...patch, checkedAt: null, verifiedText: null, verifiedAsOf: null })

  async function handleCopy(override, original = false) {
    if (isInCooldown(familyDate)) return
    if (!tweet.recovered && !contentValidity(tweet, original ? null : draft).ready) return
    const copyText = tweet.recovered ? tweet.text : override ?? renderBankCopy(tweet, draft)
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
        <span className="tb-tag-month">{tweet.month}{tweet.recovered || tweet.month === 'Intemporel' ? '' : ' 2026'}</span>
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
      {<div className="tb-flags">
        <label><input type="checkbox" checked={!!(tweet.recovered ? tweet.favorite : draft?.favorite)} onChange={e => changeMeta({favorite:e.target.checked})} /> Favori local</label>
        {!isQuestion && !lastPublished && !tweet.xHistory?.length && <label><input type="checkbox" checked={!!draft?.first} onChange={e => onDraftChange(tweet.id, {...draft, first:e.target.checked})} /> Je confirme ce texte inédit</label>}
      </div>}
      {!isQuestion && <Classification key={tweet.id} tweet={tweet} draft={draft} save={changeMeta} />}
      {tweet.xHistory?.map(post => <p key={post.status}>
        <a href={`https://x.com/epargnantlibre/status/${post.status}`} target="_blank" rel="noopener noreferrer">
          X · {post.date.split('-').reverse().join('/')} à {post.time || new Date(Number(BigInt(post.status) >> 22n) + 1288834974657).toLocaleTimeString('fr-FR', { timeZone:'Europe/Paris' })} (Paris){post.variant ? ' · variante de la question' : post.excerpt ? ' · début du texte reconnu' : ' · texte reconnu'}
        </a>
        {post.time && <span className="tb-metrics">
          {post.likes ?? '—'} J’aime · {post.reposts ?? '—'} reposts · {post.replies ?? '—'} réponses · {post.impressions ?? '—'} impressions
           · {post.bookmarks ?? '—'} signets
          {metric(post,'engagement')!=null && <> · {metric(post,'engagement').toFixed(2)} % {post.impressions<100 && '(faible audience)'}</>}
          <br/>Score {score(post) ?? '—'} · relevé {post.measured ? frenchDate(post.measured) : 'non daté'}
        </span>}
        {(post.winner || matchesView(post,'guides')) && <span className="tb-selection">
          <strong>Sélectionné · {post.winner && 'Succès historique '}{matchesView(post,'guides') && 'Guide complémentaire'}{tweet.recovered ? ' · À confirmer' : ' · Rattaché'}</strong>
          <br/>{post.reason}
          {post.checked && <><br/>Dernier contrôle le {frenchDate(post.checked)} · Mise à jour non validée</>}
          {post.update && <><br/>À actualiser · {post.update}</>}
          {Object.hasOwn(tools,post.tool) && <><br/><a href={import.meta.env.BASE_URL+tools[post.tool][1]}>{tools[post.tool][0]} ↗</a></>}
        </span>}
      </p>)}
      {tweet.xHistory?.filter(post=>post.archivedText && post.archivedText!==tweet.text).map(post=>
        <details key={post.status} className="tb-history"><summary>Texte X disponible au {frenchDate(post.date)} · extrait possible</summary>
          <p className="tb-original">{post.archivedText}</p>
        </details>)}
      {tweet.relatedPost && <p>
        <a href={`https://x.com/epargnantlibre/status/${tweet.relatedPost.status}`} target="_blank" rel="noopener noreferrer">
          Sujet proche sur X · {tweet.relatedPost.date.split('-').reverse().join('/')} · hors délai de repos
        </a>
      </p>}
      <p className={`tb-validity${validity.ready ? ' ready' : ''}`} role="status">{validity.ready ? '✅' : '🕒'} {validity.label}</p>
      {tweet.recovered && <p>Copie de travail uniquement · en attente de validation. Enregistrez le lot pour conserver favoris et classement.</p>}
      {tweet.title && <h2 className="tb-story-title">{tweet.title}</h2>}
      {tweet.alternativeHook && <p className="tb-story-length">Post long sur X · compte autorisant plus de 280 caractères requis · {Array.from(text).length.toLocaleString('fr-FR')} caractères · {tweet.angle}</p>}
      {draft?.text !== undefined && draft.text !== tweet.text && <details className="tb-history">
        <summary>Original archivé</summary><p className="tb-original">{tweet.text}</p>
        <Button type="button" disabled={resting || !contentValidity(tweet,null,today).ready} onClick={()=>handleCopy(tweet.text,true)}>Copier l’original</Button>
      </details>}
      {draft?.text !== undefined && draft.text !== tweet.text && <b>Actualisation locale</b>}
      <TweetText readOnly={tweet.recovered} ref={textareaRef} text={text} onChange={value => updateDraft({ text: value })} />
      {isQuestion && <Suspense fallback={<p>Comptage des caractères…</p>}><QuestionCounter text={text} /></Suspense>}
      {isQuestion && draft && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, tweet.personal ? { ...draft, text: tweet.text } : null)}>Revenir au texte {tweet.personal ? 'initial' : 'fourni'}</Button>}
      {tweet.image && <figure className="tb-tweet-image">
        <a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} target="_blank" rel="noreferrer" aria-label="Ouvrir l’image en taille réelle">
          <img src={`${import.meta.env.BASE_URL}${tweet.image.src}`} alt={tweet.image.alt} loading="lazy" width={1024} height={1536} />
        </a>
        <figcaption>{tweet.image.note && <p>{tweet.image.note}</p>}<a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} download={tweet.image.filename}>Télécharger l’image PNG</a></figcaption>
      </figure>}
      {!tweet.recovered && !isQuestion && (!validity.ready || draft?.text !== undefined) && <div className="tb-review">
        <p>{reviewPolicy(tweet).kind === 'personal' ? 'Actualise ton bilan ou replace-le explicitement dans sa période d’origine.' : 'Vérifie les chiffres, la période, les hypothèses et les sources avant de réutiliser ce texte.'}</p>
        <label>Date de référence <input type="date" value={draft?.asOf ?? ''} max={today} onInput={event => updateDraft({ asOf: event.currentTarget.value })} /></label>
        <Button type="button" variant="secondary" onClick={() => updateDraft({ asOf: today })}>Utiliser la date d’aujourd’hui</Button>
        <label><input type="checkbox" checked={validity.ready && Boolean(draft?.checkedAt)} disabled={!draft?.asOf || !text.trim() || draft.asOf > bankToday()} onChange={event => onDraftChange(tweet.id, { ...draft, text, checkedAt: event.target.checked ? bankToday() : null, verifiedText: event.target.checked ? text : null, verifiedAsOf: event.target.checked ? draft.asOf : null })} /> J’ai vérifié ce texte et sa date de référence.</label>
        <small>{tweet.timeline ? 'Les preuves et la date de relecture restent séparées du récit copié.' : 'La date de référence sera ajoutée au texte copié. Les bilans et chiffres de marché sont à revérifier le jour de leur réutilisation.'}</small>
        {draft?.text !== undefined && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, draft.favorite || draft.topic || draft.subtopic ? {favorite:draft.favorite,topic:draft.topic,subtopic:draft.subtopic} : null)}>Revenir au texte archivé</Button>}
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
        <Button type="button" title={draft?.text && draft.text !== tweet.text ? 'Copier l’actualisation' : 'Copier le texte'} onClick={() => handleCopy()} disabled={(!tweet.recovered && !validity.ready) || resting}>
          {tweet.recovered && copyLabel === '📋 Copier' ? 'Copier l’original pour relecture' : copyLabel}
        </Button>
        {!tweet.recovered && <>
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
        </>}
      </div>
    </article>
  )
}

export default function TweetVariantCard({ group, drafts, lastPub, tweets, ...props }) {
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


function Classification({tweet,draft,save}) {
  const suggested = tweet.recovered ? tweet.suggested : tweet.proposedTopic || tweetThemes(tweet)[0]
  const current = tweet.recovered ? tweet.topic : draft?.topic
  const sub = tweet.recovered ? tweet.subtopic : draft?.subtopic
  const [topic,setTopic] = useState(current || suggested || '')
  const [detail,setDetail] = useState(sub ?? tweet.proposedDetail ?? '')
  return <details className="tb-history">
    <summary>{current || suggested || 'Thème à préciser'}{sub ? ' · '+sub : ''} · classement</summary>
    <p>Suggestion · {suggested || 'à préciser'} {tweet.proposedDetail} · {categoryLabel(tweet.category)}. Les formats et la catégorie d’origine sont conservés.</p>
    <div className="tb-flags">
      <BankChoice aria-label="Thème principal" value={topic} onChange={e=>setTopic(e.target.value)}>
        <option value="">À préciser</option>{Object.keys(THEMES).map(t=><option key={t} value={t}>{t}</option>)}
      </BankChoice>
      <input aria-label="Sous-thème" placeholder="Sous-thème" maxLength={70} value={detail} onChange={e=>setDetail(e.target.value)}/>
      <button className="tb-chip" onClick={()=>save({topic,subtopic:detail.trim()})}>Appliquer le classement</button>
      <button className="tb-chip" onClick={()=>{
        const initial = tweet.initialDetail || ''
        setTopic(suggested || '');setDetail(initial)
        save({topic:tweet.recovered ? suggested : '',subtopic:initial})
      }}>Rétablir le classement initial</button>
    </div>
  </details>
}

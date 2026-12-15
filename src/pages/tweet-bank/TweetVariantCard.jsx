import ArchiveImage from './ArchiveImage.jsx'
import { copyPayload, matchesReference, resumeVersion } from './versions.js'
import BankChoice from './BankChoice.jsx'
import { forwardRef, lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { notifyPublication } from '../../design-system/publicationActions.js'
import { contentValidity, reviews, bankToday, reviewPolicy } from './validity.js'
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
  const [manualCopy, setManualCopy] = useState(null)
  const [view, setView] = useState('current')
  const review = reviews.get(tweet.id)
  const [reference, setReference] = useState(null)
  useLayoutEffect(() => {
    if (!review) return
    let active = true
    matchesReference(tweet.text, review.hash).catch(() => false).then(matches => {
      if (active) setReference({ text:tweet.text, matches })
    })
    return () => { active = false }
  }, [review, tweet.text])
  const matches = !review || (reference?.text === tweet.text ? reference.matches : null)
  const saved = draft?.savedVersions ?? []
  const personal = draft?.text !== undefined
  const preview = view !== 'current'
  const version = view === 'original' ? null : view === 'proposal' ? { text:review.proposal }
    : preview ? saved[view] : draft
  const [acknowledged, setAcknowledged] = useState(null)
  const blocked = view === 'proposal' || matches !== true && acknowledged !== tweet.text
  const choose = next => { setManualCopy(null); setView(next) }
  const badge = publicationBadge(familyDate, today)
  const isQuestion = tweet.category === 'Question dimanche'
  const resting = isInCooldown(familyDate, today)
  const validity = contentValidity(tweet, version, today)
  const text = version?.text ?? tweet.text
  const changeMeta = patch => tweet.recovered ? onLocalChange(tweet,patch) : onDraftChange(tweet.id,{...draft,...patch})
  const updateDraft = patch => onDraftChange(tweet.id, { ...draft, first:false, text, ...patch, checkedAt: null, verifiedText: null, verifiedAsOf: null })

  async function handleCopy(publish = false, hook) {
    let checked = tweet
    if (publish && String(tweet.id).startsWith('etf-guide:')) {
      try {
        const {readChecks, attachCheck} = await import('./guideChecks.js')
        const report = await readChecks()
        if (tweet.guideCheck?.checkedAt > report.run) throw Error()
        checked = await attachCheck(tweet, report, bankToday())
        if (!contentValidity(checked, version).ready) throw Error()
      } catch {
        notifyPublication('Contrôle indisponible ou guide suspendu. Actualise la Banque avant de copier.', 'error')
        return
      }
    }
    const payload = copyPayload({tweet:checked, version, familyDate, blocked}, publish)
    if (!payload) return
    const copyText = hook ? copyPayload({tweet, version:{text:hook}}, false) : payload
    setManualCopy(null)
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
      notifyPublication(publish ? 'Texte copié.' : 'Brouillon copié')
    } else {
      notifyPublication('Copie indisponible. Sélectionne le texte pour le copier.', 'error')
      setManualCopy({ copyText, text, view, publish })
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
      {review && <div>
        {review.reserve && <p>À vérifier · {review.reserve}</p>}
        {matches === false && <strong role="alert">Référence modifiée ou empreinte indisponible. Relecture nécessaire avant publication.</strong>}
        {matches === null && 'Contrôle de la référence…'}
        {matches === false && <label><input type="checkbox" checked={acknowledged === tweet.text}
          onChange={event => setAcknowledged(event.target.checked ? tweet.text : null)} /> J’ai relu la nouvelle référence.</label>}
      </div>}
      {!isQuestion && !tweet.recovered && (personal || review?.proposal) && <div className="tb-tweet-actions" role="group" aria-label="Texte affiché">
        <Button type="button" aria-pressed={!personal ? !preview : view === 'original'} onClick={() => choose(personal ? 'original' : 'current')}>Original</Button>
        {review?.proposal && matches && <Button type="button" aria-pressed={view === 'proposal'} onClick={() => choose('proposal')}>Proposition</Button>}
        {personal && <Button type="button" aria-pressed={!preview} onClick={() => choose('current')}>Mon brouillon</Button>}
        {saved.map((_, i) => <Button type="button" key={i} aria-pressed={view === i} onClick={() => choose(i)}>Brouillon conservé {i+1}</Button>)}
      </div>}
      {view === 'proposal' && <p>{review.reason} Pour publier, reprends la proposition puis vérifie son texte et sa date.</p>}
      {review?.references?.length > 0 && <details className="tb-history"><summary>Contrôles du 14/12/2026</summary>{review.references.map(ref => <p key={ref}>{ref.startsWith('https:') ? <a href={ref} target="_blank" rel="noreferrer">{new URL(ref).hostname} ↗ </a> : ref}</p>)}</details>}
      <TweetText readOnly={tweet.recovered || preview} ref={textareaRef} text={text} onChange={value => updateDraft({ text: value })} />
      {preview && <Button type="button" variant="secondary" onClick={() => {
        onDraftChange(tweet.id, resumeVersion(draft, text))
        choose('current')
      }}>Reprendre pour modifier{personal ? ' · conserver le brouillon actuel' : ''}</Button>}
      {isQuestion && <Suspense fallback={<p>Comptage des caractères…</p>}><QuestionCounter text={text} /></Suspense>}
      {isQuestion && draft && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, tweet.personal ? { ...draft, text: tweet.text } : null)}>Revenir au texte {tweet.personal ? 'initial' : 'fourni'}</Button>}
      {tweet.archivedFees && tweet.image ? <ArchiveImage key={tweet.image.src} image={tweet.image} /> : tweet.image && <figure className="tb-tweet-image">
        <a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} target="_blank" rel="noreferrer" aria-label="Ouvrir l’image en taille réelle">
          <img src={`${import.meta.env.BASE_URL}${tweet.image.src}`} alt={tweet.image.alt} loading="lazy" width={1024} height={1536} />
        </a>
        <figcaption>{tweet.image.note && <p>{tweet.image.note}</p>}<a href={`${import.meta.env.BASE_URL}${tweet.image.src}`} download={tweet.image.filename}>Télécharger l’image PNG</a></figcaption>
      </figure>}
      {!tweet.archivedFees && !tweet.recovered && !isQuestion && !preview && (!validity.ready || draft?.text !== undefined) && <div className="tb-review">
        <p>{reviewPolicy(tweet).kind === 'personal' ? 'Actualise ton bilan ou replace-le explicitement dans sa période d’origine.' : 'Vérifie les chiffres, la période, les hypothèses et les sources avant de réutiliser ce texte.'}</p>
        <label>Date de référence <input type="date" value={draft?.asOf ?? ''} max={today} onInput={event => updateDraft({ asOf: event.currentTarget.value })} /></label>
        <Button type="button" variant="secondary" onClick={() => updateDraft({ asOf: today })}>Utiliser la date d’aujourd’hui</Button>
        <label><input type="checkbox" checked={validity.ready && Boolean(draft?.checkedAt)} disabled={review?.holdOriginal && text === tweet.text || !draft?.asOf || !text.trim() || draft.asOf > bankToday()} onChange={event => onDraftChange(tweet.id, { ...draft, text, checkedAt: event.target.checked ? bankToday() : null, verifiedText: event.target.checked ? text : null, verifiedAsOf: event.target.checked ? draft.asOf : null })} /> J’ai vérifié ce texte et sa date de référence.</label>
        <small>{tweet.timeline ? 'Les preuves et la date de relecture restent séparées du récit copié.' : 'La date de référence sera ajoutée à la copie pour publication. Les bilans et chiffres de marché sont à revérifier le jour de leur réutilisation.'}</small>
        {personal && draft.text !== tweet.text && <Button type="button" variant="ghost" onClick={() => onDraftChange(tweet.id, resumeVersion(draft, tweet.text))}>Revenir au texte archivé</Button>}
      </div>}
      {tweet.alternativeHook && <details className="tb-sources">
        <summary>Accroche alternative</summary>
        <p>{tweet.alternativeHook}</p>
        <Button type="button" variant="secondary" disabled={!validity.ready || resting} onClick={() => handleCopy(false, tweet.alternativeHook)}>Copier l’accroche alternative</Button>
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
          {!source.note && source.checkedAt && <span> · consulté le {source.checkedAt}</span>}
          {source.note && <p>{source.note} Document : {source.publishedAt} · consulté le {source.checkedAt}.</p>}
        </li>)}</ul>
      </details>}

      {resting && <p role="status">Ce sujet est encore au repos. La copie pour publication sera disponible après {COOLDOWN_DAYS} jours depuis sa dernière publication.</p>}
      {manualCopy && manualCopy.text === text && manualCopy.view === view &&
        (!manualCopy.publish || (!blocked && validity.ready && !resting && manualCopy.copyText === copyPayload({tweet, version, familyDate}, true))) &&
        <label>Texte complet à copier <textarea aria-label="Copie manuelle" value={manualCopy.copyText} readOnly rows={6} onFocus={event => event.target.select()} /></label>}
      <div className="tb-tweet-actions">
        <Button type="button" variant="secondary" onClick={() => handleCopy()} disabled={!text.trim()}>Copier le brouillon</Button>
        <Button type="button" onClick={() => handleCopy(true)} disabled={blocked || !validity.ready || resting}>Copier pour publication</Button>
        {!tweet.recovered && <>
        {isQuestion ? <label className="tb-published"><input type="checkbox" checked={Boolean(lastPublished)} onChange={event => event.target.checked ? onMarkToday(tweet.id) : onClearDate(tweet.id)} /> Publié</label> : <Button type="button" variant="secondary" disabled={blocked || !validity.ready} onClick={() => onMarkToday(tweet.id)}>
          Marquer publié aujourd'hui
        </Button>}
        {isQuestion && lastPublished && badge?.status === 'available' && <Button type="button" variant="secondary" disabled={blocked || !validity.ready} onClick={() => onMarkToday(tweet.id)}>Marquer republié aujourd’hui</Button>}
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

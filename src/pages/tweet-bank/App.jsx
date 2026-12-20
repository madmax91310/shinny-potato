import { publicationDates } from './x-history.js'

import { enrichBank } from './history.js'
import { contentValidity, bankToday } from './validity.js'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TWEETS as ARCHIVED_TWEETS, CATEGORIES, COOLDOWN_DAYS } from './data'
import { selectBank, publicationBadge, todayStr, isInCooldown } from './lib'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'

import './tweet-bank.css'
import { groupTweetVariants, curateTweet } from '../../lib/tweet-discovery.js'

import { DRAFTS_KEY, LAST_PUBLICATION_KEY } from './storage.js'
import { useBankRecord } from './useBankRecord.js'

const PrivateReview = lazy(() => import('./PrivateReview.jsx'))
const SundayPanel = lazy(() => import('./SundayPanel.jsx'))
const BankFilters = lazy(() => import('./BankFilters.jsx'))
const TweetVariantCard = lazy(() => import('./TweetVariantCard.jsx'))
const ARCHIVES = ARCHIVED_TWEETS.map(curateTweet)

const Profile = lazy(() => import('./Profile.jsx'))
const Thursday = lazy(() => import('./Thursday.jsx'))

export default function App() {
  const [profile,change]=useState(null)
  return <Bank key={profile?.id || 'guest'} profile={profile} change={change}/>
}

function Bank({profile,change}) {
  const [searchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const [today, setToday] = useState(bankToday)
  useEffect(() => { const timer = setInterval(() => setToday(bankToday()), 60_000); return () => clearInterval(timer) }, [])
  const latest = useRef()
  const [bank, setBank] = useState()
  useEffect(() => {
    let active = true
    import('./guideChecks.js').then(({checkedBank}) => checkedBank(ARCHIVES,today,latest.current))
      .then(result => {if (active) {latest.current = result; setBank(result)}})
    return () => {active = false}
  }, [today])
  const [overrides, setLastPub, datesError] = useBankRecord(LAST_PUBLICATION_KEY,profile?.value.dates)
  const [drafts, setDrafts, draftsError] = useBankRecord(DRAFTS_KEY,profile?.value.drafts)
  function changeDraft(id, value) { setDrafts(previous => { const next = { ...previous }; if (value) next[id] = value; else delete next[id]; return next }) }
  const [items,setItems] = useState(profile?.value.items || [])
  const [reserve,setReserve]=useState(profile?.value.reserve || [])
  const [review,toggle]=useState(Boolean(profile?.value.reserve?.length || profile?.value.items.some(r=>r.review)))
  const [status,report]=useState('Profil local ouvert')
  useEffect(()=>{
    if (!profile || (items===profile.value.items && drafts===profile.value.drafts && overrides===profile.value.dates && (!profile.value.reserve || reserve===profile.value.reserve))) return
    let active=true
    report('Enregistrement…')
    profile.save({...profile.value,items,drafts,dates:overrides,reserve}).then(()=>{
      if(active) report('Profil enregistré sur cet appareil')
    },error=>{
      if(active) report(error.name==='Error' ? error.message : 'Échec de sauvegarde. Exportez avant de quitter.')
    })
    return ()=>{active=false}
  },[profile,items,drafts,overrides,reserve])
  const [savedFilters,saveFilters] = useState(null)
  const initial = useMemo(() => [...(bank?.rows ?? ARCHIVES), ...Object.values(drafts).filter(d => d.question).map(d => d.question)], [bank,drafts])

  const [randomId, setRandomId] = useState(null)
  const [filters, setFilters] = useState({
    view:'bank', origin:'initial',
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


  const TWEETS = useMemo(() => enrichBank(initial,items,filters.origin),[initial,items,filters.origin])
  const lastPub = useMemo(() => publicationDates(TWEETS, overrides), [TWEETS, overrides])
  const set = (patch) => { setRandomId(null); setFilters((f) => ({ ...f, ...patch })) }
  useEffect(() => {
    setFilters(previous => ({ ...previous, view:'bank', origin:'initial', best:false, once:false, period:'', age:'', subtopic:'', category: CATEGORIES.includes(requestedCategory) ? requestedCategory : null }))
  }, [requestedCategory])

  const groups = useMemo(() => groupTweetVariants(TWEETS.map(tweet => ({...tweet, topic:drafts[tweet.id]?.topic || tweet.topic, subtopic:drafts[tweet.id]?.subtopic || tweet.subtopic, copyReady:contentValidity(tweet,drafts[tweet.id],today).ready, text:drafts[tweet.id]?.text ?? tweet.text, last_published:lastPub[tweet.id] || ''}))), [TWEETS,lastPub,drafts,today])
  const groupDates = useMemo(() => Object.fromEntries(groups.map(t => [t.id,t.latestPublication])), [groups])
  const sunday = filters.category === 'Question dimanche'
  const list = useMemo(() => selectBank(groups, drafts, filters, today), [groups, drafts, filters, today])
  const displayedList = !bank ? list.filter(t=>!String(t.id).startsWith('etf-guide:')) : randomId ? list.filter(t => t.id === randomId) : list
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
        subtitle={review ? "Archives privées · sur cet appareil uniquement" : `${TWEETS.length} textes archivés — la fraîcheur du contenu et le repos de ${COOLDOWN_DAYS} jours sont contrôlés séparément.`}
      />

      <Suspense><Profile profile={profile} change={change} status={status}/></Suspense>
      {profile && <Suspense fallback={<p>Ouverture des archives…</p>}>
        <PrivateReview profile={profile} items={items} archives={initial} reserve={reserve} active={review} toggle={toggle}
          status={status} dates={{...overrides,...lastPub}} drafts={drafts} changeDraft={changeDraft}
          replace={next=>{setItems(next.items);setReserve(next.reserve)}}/>
      </Suspense>}
      {!review && <>
      <nav className="tb-flags" aria-label="Vues de la banque">
        {Object.entries({bank:'Ma banque',winners:'Mes meilleurs tweets',guides:'Guides et classements',favorites:'Favoris'}).map(([view,label])=>
          <button key={view} className={'tb-chip'+(!sunday && filters.view===view?' active':'')} aria-pressed={!sunday && filters.view===view}
            onClick={()=>set({view,origin:view==='bank'?'initial':'all',metric:'likes',best:false,once:false,period:'',age:'',subtopic:'',state:'',outside:false,topic:'',favorite:false,first:false,unpublished:false,archiveView:'',category:null,month:null,format:null,theme:null,hideCooldown:false})}>{label}</button>)}
      </nav>
      <nav className="tb-sunday-access"  aria-label="Espaces de la banque">
        <Button type="button" variant={sunday ? 'secondary' : 'primary'} onClick={() => set({ view:'bank', origin:'initial', best:false, once:false, period:'', age:'', subtopic:'', state:'', outside:false, topic:'', favorite:false, first:false, unpublished:false, archiveView: '', category: null, month: null, format: null, theme: null, search: '', hideCooldown: false })}>Toute la banque</Button>
        <Button type="button" variant={sunday ? 'primary' : 'secondary'} onClick={() => set({ view:'bank', origin:'initial', best:false, once:false, period:'', age:'', subtopic:'', state:'', outside:false, topic:'', favorite:false, first:false, unpublished:false, archiveView: '', category: 'Question dimanche', month: null, format: null, search: '', hideCooldown: false })}>☀️ Question dimanche</Button>
      </nav>
      {sunday && <Suspense fallback={<p>Chargement des questions…</p>}><SundayPanel tweets={TWEETS} drafts={drafts} setDrafts={setDrafts} resetFilters={set} list={list} groupDates={groupDates} randomId={randomId} setRandomId={setRandomId} /></Suspense>}
      {filters.category === 'Guide ETF' && <Suspense><Thursday bank={bank} today={today} drafts={drafts} dates={lastPub}
        choose={search=>set({search,view:'bank',origin:'initial',archiveView:'',age:'',subtopic:'',favorite:false,first:false,best:false,once:false,period:'',outside:false,month:null,format:null,state:'',topic:'',theme:null,unpublished:false,hideCooldown:false})}/></Suspense>}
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
        <BankFilters profile={profile} sunday={sunday} filters={filters} set={set} items={items} drafts={drafts} list={list} archives={initial} tweets={TWEETS} replace={(next,restore)=>{
          setItems(next)
          if (restore && savedFilters) {
            setFilters(savedFilters)
            saveFilters(null)
          } else {
            saveFilters(filters)
            set({view:'bank', origin:'initial', period:'', best:false, once:false, age:'', subtopic:''})
          }
        }} />
      </Suspense>

      <p className="tb-count-line">
        {displayedList.length} sujet(s) · {displayedList.reduce((sum,g) => sum + g.variants.length, 0)} version(s)
      </p>

      {displayedList.length === 0 ? (
        <div className="tb-empty">Aucun tweet ne correspond à ces filtres.</div>
      ) : (
        <Suspense fallback={<p>Chargement des fiches…</p>}><div className="tb-list">
          {displayedList.map((t) => (
            <TweetVariantCard key={t.id} group={t} onLocalChange={(tweet,patch) => {
              const ids = new Set(tweet.xHistory.map(p=>p.status))
              setItems(old=>old.map(p=>ids.has(p.status) ? {...p,...patch} : p))
            }} tweets={TWEETS} drafts={drafts} lastPub={lastPub} onDraftChange={changeDraft} today={today} onMarkToday={markToday} onSetDate={setDate} onClearDate={clearDate} />
          ))}
        </div></Suspense>
      )}
      </>}
    </div>
  )
}


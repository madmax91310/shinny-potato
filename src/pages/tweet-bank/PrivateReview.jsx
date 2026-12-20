import { useState } from 'react'
import BankChoice from './BankChoice.jsx'
import { planReview, importReview, views, statuses, reviewLists } from './review.js'
import './review.css'

const kinds={add:'Ajouts',link:'Rattachements',reserve:'Réserve',annotate:'Fiches à compléter',skip:'Déjà présents',conflict:'Conflits'}
const empty={theme:'',date:'',state:'',search:''}
const day=d=>d?.split('-').reverse().join('/') || 'Inconnue'
function originalUrl(row) {
  const match=typeof row.url==='string' && row.url.match(/^https:\/\/x\.com\/\w+\/status\/(\d+)$/)
  return match && match[1]===row.status ? row.url : 'https://x.com/i/status/'+row.status
}
function ReviewCard({row,dates,draft,setDraft}) {
  const [message,report]=useState('')
  const m=row.review
  const last=[...row.targets,'recovered:'+row.status].map(id=>dates[id]).filter(d=>d>row.date).sort().at(-1)
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      report('Copié pour relecture. Aucune publication enregistrée.')
    } catch { report('Copie indisponible. Sélectionnez le texte manuellement.') }
  }
  return <article className="tb-history tb-review-card">
    <div className="tb-flags">
      <time dateTime={row.date}>{day(row.date)}</time>
      <button className="tb-chip" onClick={()=>copy(row.text)}>Copier l’original</button>
    </div>
    {row.action==='reserve' && <strong>Document uniquement · hors suggestions et tirage</strong>}
    {m.warning && <p className="tb-review-warning">{m.warning}</p>}
    <p className="tb-original">{row.text}</p>
    <p>{m.theme} · {m.state}</p>
    <details>
      <summary>À vérifier et historique</summary>
      <p><b>{m.title}</b></p>
      <p>{m.check}</p>
      <p>{m.source}</p>
      <p>{row.reason}</p>
      <p>{row.likes ?? '—'} J’aime · {row.reposts ?? '—'} reposts · {row.replies ?? '—'} réponses · {row.impressions ?? '—'} vues · {row.bookmarks ?? '—'} signets</p>
      <p>— = indisponible · Dernière republication connue après cet original · {day(last)}</p>
      <a target="_blank" rel="noreferrer" href={originalUrl(row)}>Original sur X ↗</a>
    </details>
    {draft==null ? <button className="tb-chip" onClick={()=>setDraft(row.text)}>Créer une variante</button> :
      <div>
        <label>Variante privée · à relire
          <textarea spellCheck={false} rows={7} value={draft} onChange={e=>setDraft(e.target.value)}/>
        </label>
        <button className="tb-chip" disabled={!draft.trim()} onClick={()=>copy(draft)}>Copier la variante</button>
      </div>}
    <span role="status">{message}</span>
  </article>
}

export default function PrivateReview({profile,status,items,reserve,archives,replace,drafts,changeDraft,dates,active,toggle}) {
  const [plan,show]=useState([])
  const [undo,remember]=useState(null)
  const [message,report]=useState('')
  const [busy,wait]=useState(false)
  const [view,choose]=useState('all')
  const [filters,set]=useState(empty)
  const [limit,more]=useState(12)
  const rows=items.filter(r=>r.review)
  const lists=reviewLists(rows,reserve,filters)
  const themes=[...new Set([...rows,...reserve].map(r=>r.review.theme))].sort()
  const count=plan.filter(p=>!['skip','conflict'].includes(p.kind)).length
  const blocked=busy || !['Profil local ouvert','Profil enregistré sur cet appareil'].includes(status)
  function reset() { set(empty);more(12);choose('all') }
  function field(key) {return {value:filters[key],onChange:e=>{set({...filters,[key]:e.target.value});more(12)}}}
  async function inspect(e) {
    const file=e.target.files[0]
    if(!file) return
    e.target.value=''
    wait(true);show([]);report('')
    try {
      if(file.size>12000000) throw Error()
      show(planReview(JSON.parse(await file.text()),items,reserve,archives))
    } catch {report('Fichier invalide. Aucun changement.')}
    finally {wait(false)}
  }
  function apply() {
    // The other device may have finished importing while this preview was open.
    const current=planReview({schema:'private-review-1',items:plan.map(p=>p.row)},items,reserve,archives)
    if(current.some((p,i)=>p.kind!==plan[i].kind)){
      show(current)
      report('Profil modifié depuis l’aperçu. Vérifiez les nouveaux compteurs avant de confirmer.')
      return
    }
    const next=importReview(current,items,reserve)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([profile.exportRaw()],{type:'application/json'}))
    a.download='avant-import-'+Date.now()+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    remember(()=>next.undo)
    replace(next);reset();show([])
    report('Import appliqué. Vérifiez le téléchargement et la confirmation de sauvegarde.')
  }
  return <section className="tb-review" aria-label="Archives privées">
    <button className={'tb-chip'+(active?' active':'')} onClick={()=>{show([]);toggle(!active)}} disabled={busy}>
      {active?'Retour à ma banque':'Mes archives privées'} · {rows.length} publications · {reserve.length} idées
    </button>
    {active && <>
      <details className="tb-history" open={!rows.length && !reserve.length}>
        <summary>Importer une sélection privée</summary>
        <p>Le fichier est lu localement. En mode synchronisé, les ajouts sont transmis chiffrés. Vérifiez les compteurs avant de charger. Une sauvegarde chiffrée du profil sera proposée au téléchargement.</p>
        <label>Aperçu du fichier privé <input type="file" accept=".json,application/json" disabled={blocked} onChange={inspect}/></label>
        {!!plan.length && <>
          <p>{Object.entries(kinds).map(([k,label])=>label+' '+plan.filter(p=>p.kind===k).length).join(' · ')}</p>
          <details><summary>Examiner les lignes et les conflits</summary>
            {plan.map(({row,kind})=><p key={row.status}>{kinds[kind]} · {day(row.date)} · {row.review.title}</p>)}
          </details>
          <p>Les conflits sont ignorés et vos modifications sont conservées.</p>
          <button className="tb-chip" disabled={blocked || !count} onClick={apply}>Sauvegarder et importer ({count})</button>
          <button className="tb-chip" onClick={()=>show([])}>Fermer l’aperçu</button>
        </>}
      </details>
      {undo && <button className="tb-chip" disabled={blocked} onClick={()=>{
        const next=undo(items,reserve)
        if (profile.privateSite && !window.confirm('Annuler le dernier import sur ce profil et ses appareils ? Il restera '+next.items.length+' publications et '+next.reserve.length+' idées.')) return
        replace(next);remember(null);show([]);reset();report('Dernier import annulé. Variantes conservées.')
      }}>Annuler cet import</button>}
      <p role="status">{message}</p>
      <nav aria-label="Mes sélections" className="tb-review-tabs">
        {Object.entries(views).map(([key,title])=><button key={key} aria-pressed={view===key}
          className={'tb-chip'+(view===key?' active':'')} onClick={()=>{choose(key);more(12)}}>{title} · {lists[key].length}</button>)}
      </nav>
      <p>{view==='winner'?'Sélection provisoire. ':''}Tout regroupe les publications principales. La réserve est séparée. Aucune copie ne valide un texte.</p>
      <input type="search" className="tb-search" aria-label="Rechercher dans les archives" placeholder="Texte, sujet ou identifiant X" spellCheck={false} autoComplete="off" {...field('search')}/>
      <div className="tb-flags">
        <BankChoice aria-label="Thème" {...field('theme')}><option value="">Tous</option>{themes.map(t=><option key={t} value={t}>{t}</option>)}</BankChoice>
        <BankChoice aria-label="Statut" {...field('state')}><option value="">Tous</option>{statuses.map(t=><option key={t} value={t}>{t}</option>)}</BankChoice>
        <label>Date X <input type="date" {...field('date')}/></label>
        <button className="tb-chip" onClick={reset}>Réinitialiser</button>
      </div>
      {!lists[view].length && <p>Aucune publication pour cette sélection.</p>}
      {lists[view].slice(0,limit).map(row=>{
        const key='review:'+row.status
        return <ReviewCard key={key} row={row} dates={dates} draft={drafts[key]?.variant}
          setDraft={variant=>changeDraft(key,{...drafts[key],variant})}/>
      })}
      {lists[view].length>limit && <button className="tb-chip" onClick={()=>more(limit+12)}>Afficher la suite</button>}
    </>}
  </section>
}

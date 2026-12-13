import BankChoice from './BankChoice.jsx'
import { metrics,metric,relevant } from './selection.js'
import LocalHistory from './LocalHistory.jsx'
import { score, uniquePosts } from './history.js'
import { SUNDAY_THEMES } from './sunday-questions.js'
import { MONTHS, CATEGORIES, FORMATS, COOLDOWN_DAYS } from './data.js'
import { THEMES } from '../../lib/tweet-discovery.js'
import { categoryLabel } from './lib.js'

function ChipRow({ options, allLabel, value, onChange, gold }) {
  return (
    <div className="tb-chiprow" role="group">
      <button type="button" className={`tb-chip${gold ? ' gold' : ''}${value === null ? ' active' : ''}`} onClick={() => onChange(null)}>
        {allLabel}
      </button>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className={`tb-chip${gold ? ' gold' : ''}${value === o ? ' active' : ''}`}
          onClick={() => onChange(o)}
        >
          {categoryLabel(o)}
        </button>
      ))}
    </div>
  )
}

export default function BankFilters({ profile, sunday, filters, set, archives, tweets, items, replace, list, drafts }) {
  const subs = [...new Set(tweets.map(t=>drafts[t.id]?.subtopic || t.subtopic).filter(Boolean))]
  const winners=filters.view==='winners'
  const candidates=relevant(items,filters)
  const posts = uniquePosts(list.flatMap(g=>g.variants.flatMap(v=>v.xHistory || [])))
    .filter(p=>!filters.period || p.date.startsWith(filters.period))
  const scores = posts.map(score).filter(n=>n!==null).sort((a,b)=>a-b)
  const n = scores.length
  return (
      <div className="tb-controls">
        {!sunday && <>
          <div className="tb-flags">
            <BankChoice aria-label="Origine" value={filters.origin} onChange={e=>set({origin:e.target.value,subtopic:''})}>
              <option value="initial">Banque initiale</option><option value="recovered">Anciens tweets récupérés</option><option value="all">Toutes les origines</option>
            </BankChoice>
            {winners ? <BankChoice aria-label="Indicateur" value={filters.metric} onChange={e=>set({metric:e.target.value})}>
              {Object.entries(metrics).map(([key,label])=><option key={key} value={key}>{label} ({candidates.filter(p=>metric(p,key)!=null).length})</option>)}
            </BankChoice> : <label><input type="checkbox" checked={!!filters.best} onChange={e=>set({best:e.target.checked})}/> Meilleures performances</label>}
          </div>
          {winners && <p>Vues et réponses reçues sont distinctes. Les chiffres inconnus sont exclus du tri. Taux = 100 × (J’aime + reposts + réponses) / vues. Prudence sous 100 vues.</p>}
          <details className="tb-history">
            <summary>Publication, période et sous-thèmes</summary>
            <div className="tb-flags">
              <label><input type="checkbox" checked={!!filters.once} onChange={e=>set({once:e.target.checked})}/> Une publication X connue</label>
              <BankChoice aria-label="Dernière publication" value={filters.age || ''} onChange={e=>set({age:e.target.value})}>
                <option value="">Toute ancienneté</option>{[3,6,12].map(m=><option key={m} value={m}>Au moins {m} mois</option>)}
              </BankChoice>
              <label>Mois sur X <input type="month" value={filters.period || ''} onChange={e=>set({period:e.target.value})}/></label>
              <BankChoice aria-label="Sous-thème" value={filters.subtopic || ''} onChange={e=>set({subtopic:e.target.value})}>
                <option value="">Tous les sous-thèmes</option>{subs.sort().map(t=><option key={t} value={t}>{t}</option>)}
              </BankChoice>
            </div>
          </details>
          <LocalHistory profile={profile} items={items} archives={archives} replace={replace}/>
          {(!winners && (filters.best || filters.period || items.length>0)) && <p>{posts.length} publications uniques · score = J’aime + reposts · {n ? 'médiane '+((scores[Math.floor((n-1)/2)]+scores[Math.floor(n/2)])/2).toLocaleString('fr-FR')+' sur '+n+' scores connus' : 'aucun score connu'}. Classement par meilleur événement de la période. Les données manquantes sont indiquées par —.</p>}
        </>}
        <input
          className="tb-search"
          type="search"
          aria-label="Rechercher dans les archives"
          placeholder="Rechercher un mot, un chiffre, un thème…"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
        />
        {!sunday && <div className="tb-flags">
          <button type="button" className="tb-chip" onClick={() => set({best:false,once:false,age:'',subtopic:'',period:'',state:'ready',outside:true,category:null,month:null,format:null,theme:null,topic:'',favorite:false,first:false,search:'',archiveView:'',unpublished:false,hideCooldown:false})}>Prêts hors dimanche</button>
          <BankChoice aria-label="Disponibilité" value={filters.state || ''} onChange={e => set({state:e.target.value})}>
            <option value="">Tous les états</option><option value="ready">Prêts</option><option value="rest">En repos</option>
            <option value="selected">Sélectionnés</option><option value="update">À actualiser</option><option value="confirm">À confirmer</option><option value="review">À revoir</option><option value="reuse">Réutilisables après publication</option>
          </BankChoice>
          <BankChoice aria-label="Sujet" value={filters.topic || ''} onChange={e => set({topic:e.target.value})}>
            <option value="">Tous les thèmes</option>{Object.keys(THEMES).map(t => <option key={t} value={t}>{t}</option>)}
          </BankChoice>
          {Object.entries({outside:'Hors dimanche',favorite:'Favoris locaux',first:'Inédits confirmés'}).map(([key,label]) =>
            <label key={key}><input type="checkbox" checked={!!filters[key]} onChange={e => set({[key]:e.target.checked})} /> {label}</label>)}
        </div>}
        {sunday && <ChipRow options={SUNDAY_THEMES} allLabel="Tous les thèmes" value={filters.theme} onChange={v => set({ theme: v })} />}
        {!sunday && <ChipRow options={MONTHS} allLabel="Tous les mois" value={filters.month} onChange={(v) => set({ month: v })} />}
        {!sunday && <ChipRow options={CATEGORIES} allLabel="Toutes catégories" value={filters.category} onChange={(v) => set({ category: v, month: null, format: null, ...(v === 'Question dimanche' ? {view:'bank',origin:'initial',best:false,once:false,age:'',subtopic:'',period:'',outside:false, state:'', topic:'', first:false, favorite:false} : {}) })} gold />}
        {!sunday && <ChipRow options={[...new Set([...FORMATS,...tweets.flatMap(t=>t.recovered?t.formats:[])])]} allLabel="Tous les formats" value={filters.format} onChange={(v) => set({ format: v })} />}
        <div role="group" aria-label="Historique X" className="tb-chiprow">
          {Object.entries({ '': 'Tout l’historique', dated: 'Retrouvées sur X',
            versions: 'Plusieurs versions ou publications', ...(sunday ? {} : { angles: 'Nouvelles versions' })
          }).map(([key, label]) => (
            <button type="button" key={key} className={`tb-chip${filters.archiveView === key ? ' active' : ''}`}
              aria-pressed={filters.archiveView === key} onClick={() => set({ archiveView: key })}>{label}</button>
          ))}
        </div>
        <label className="tb-toggle"><input type="checkbox" checked={filters.unpublished} onChange={e => set({ unpublished: e.target.checked })} /> Sans date de publication</label>
        <label className="tb-toggle">
          <input type="checkbox" checked={filters.hideCooldown} onChange={(e) => set({ hideCooldown: e.target.checked })} />
          Masquer les {sunday ? 'questions' : 'tweets'} encore en repos (moins de {COOLDOWN_DAYS} jours)
        </label>
        <label className="tb-toggle">
          <input type="checkbox" disabled={winners} checked={!winners && filters.sortByAge && !filters.best} onChange={(e) => set({ sortByAge: e.target.checked, best:false })} />
          Trier par ancienneté (sans date connue puis les plus anciens d'abord)
        </label>
      </div>
  )
}

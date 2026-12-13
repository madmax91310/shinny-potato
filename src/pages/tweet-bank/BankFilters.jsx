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

export default function BankFilters({ sunday, filters, set }) {
  return (
      <div className="tb-controls">
        <input
          className="tb-search"
          type="search"
          aria-label="Rechercher dans les archives"
          placeholder="Rechercher un mot, un chiffre, un thème…"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
        />
        {!sunday && <div className="tb-flags">
          <button type="button" className="tb-chip" onClick={() => set({state:'ready',outside:true,category:null,month:null,format:null,theme:null,topic:'',favorite:false,first:false,search:'',archiveView:'',unpublished:false,hideCooldown:false})}>Prêts hors dimanche</button>
          <select aria-label="Disponibilité" value={filters.state || ''} onChange={e => set({state:e.target.value})}>
            <option value="">Tous les états</option><option value="ready">Prêts</option><option value="rest">En repos</option>
            <option value="review">À revoir</option><option value="reuse">Réutilisables après publication</option>
          </select>
          <select aria-label="Sujet" value={filters.topic || ''} onChange={e => set({topic:e.target.value})}>
            <option value="">Tous les thèmes</option>{Object.keys(THEMES).map(t => <option key={t}>{t}</option>)}
          </select>
          {Object.entries({outside:'Hors dimanche',favorite:'Favoris locaux',first:'Inédits confirmés'}).map(([key,label]) =>
            <label key={key}><input type="checkbox" checked={!!filters[key]} onChange={e => set({[key]:e.target.checked})} /> {label}</label>)}
        </div>}
        {sunday && <ChipRow options={SUNDAY_THEMES} allLabel="Tous les thèmes" value={filters.theme} onChange={v => set({ theme: v })} />}
        {!sunday && <ChipRow options={MONTHS} allLabel="Tous les mois" value={filters.month} onChange={(v) => set({ month: v })} />}
        {!sunday && <ChipRow options={CATEGORIES} allLabel="Toutes catégories" value={filters.category} onChange={(v) => set({ category: v, month: null, format: null, ...(v === 'Question dimanche' ? {outside:false, state:'', topic:'', first:false, favorite:false} : {}) })} gold />}
        {!sunday && <ChipRow options={FORMATS} allLabel="Tous les formats" value={filters.format} onChange={(v) => set({ format: v })} />}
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
          <input type="checkbox" checked={filters.sortByAge} onChange={(e) => set({ sortByAge: e.target.checked })} />
          Trier par ancienneté (sans date connue puis les plus anciens d'abord)
        </label>
      </div>
  )
}

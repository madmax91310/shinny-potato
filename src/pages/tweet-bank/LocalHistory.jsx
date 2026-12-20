import BankChoice from './BankChoice.jsx'
import { useState } from 'react'
import { normalizeText } from '../../lib/tweet-discovery.js'
import { applyHistory, previewHistory, score } from './history.js'

const labels = {add:'Ajouts',link:'Rattachements',conflict:'Conflits',skip:'Ignorés'}
function download(items,profile) {
  const url = URL.createObjectURL(new Blob([profile ? profile.exportRaw() : JSON.stringify({schema:'local-x-1',items})], {type:'application/json'}))
  const a = document.createElement('a')
  a.href = url
  a.download = (profile ? 'profil-local-' : 'historique-local-') + Date.now() + '.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url), 30000)
}

export default function LocalHistory({profile,items, replace, archives}) {
  const [preview,setPreview] = useState([])
  const [previous,setPrevious] = useState(null)
  const [selected,select] = useState(new Set())
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [tab,setTab] = useState('add')
  const [limit,more] = useState(20)
  const [query,search] = useState('')
  const [month,period] = useState('')
  const [format,chooseFormat] = useState('')
  const rows = preview.filter(({row,kind})=>(tab==='all'||kind===tab) &&
    row.date.startsWith(month) && (!format || row.format===format) &&
    (!query || normalizeText(row.text+' '+row.topic+' '+row.subtopic).includes(normalizeText(query))))
    .sort((a,b)=>(score(b.row)??-1)-(score(a.row)??-1))
  const enabled = tab==='add' || tab==='link'
  function reset() { setPreview([]); select(new Set()); more(20); search(''); period(''); chooseFormat('') }
  async function inspect(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value=''
    reset()
    setBusy(true)
    try {
      if (file.size > 12000000) throw Error()
      const plan = previewHistory(JSON.parse(await file.text()),items,archives)
      setPreview(plan)
      setTab(plan.some(p=>p.kind==='add') ? 'add' : plan[0]?.kind || 'skip')
      setMessage(plan.length ? 'Aperçu uniquement · cochez les événements à charger.' : 'Lot vide.')
    } catch { setMessage('Lot invalide ou trop volumineux. Aucun changement.') }
    finally { setBusy(false) }
  }
  function apply() {
    download(items,profile)
    setPrevious({items,nextIds:new Set(selected)})
    const next = applyHistory(items,preview,selected)
    replace(next)
    setMessage((next.length-items.length)+' événements chargés. La banque initiale reste intacte.')
    reset()
  }
  return <details className="tb-history">
    <summary>Historique X local · {items.length} événements chargés</summary>
    <p>{profile ? 'Profil local actif. Attendez la confirmation de sauvegarde avant de quitter.' : 'Sans profil, lecture en mémoire dans cet onglet. Pour conserver le lot, créez un profil avant de charger.'} En mode synchronisé, les changements sont transmis chiffrés. « Enregistrer le lot » exporte les événements en clair. Gardez ce fichier privé. Pour restaurer un lot, prévisualisez sa sauvegarde dans une sélection vide et validez les sections voulues. Avant import, une sauvegarde est proposée au téléchargement (dernier profil chiffré enregistré ou lot précédent en clair sans profil).</p>
    <label>Prévisualiser un lot JSON <input type="file" accept=".json" onChange={inspect} disabled={busy}/></label>
    <div className="tb-flags">
      <button type="button" className="tb-chip" onClick={()=>download(items)}>Enregistrer le lot</button>
      {previous && <button className="tb-chip" disabled={busy} onClick={()=>{
        const old=new Set(previous.items.map(r=>r.status))
        const keep=items.filter(r=>old.has(r.status) || !previous.nextIds.has(r.status))
        if (profile?.privateSite && !window.confirm('Retirer les '+(items.length-keep.length)+' événements du dernier chargement sur ce profil et ses appareils ?')) return
        replace(keep,true);setPrevious(null);reset();setMessage('Historique précédent restauré.')
      }}>Annuler le dernier chargement</button>}
      {!!items.length && !profile && <button className="tb-chip" disabled={busy} onClick={()=>{replace([]);setPrevious(null);reset();setMessage('Historique fermé.')}}>Fermer le lot</button>}
    </div>
    <p role="status">{message}</p>
    {!!preview.length && <>
      <p>Classement par J’aime + reposts. Les textes bruts peuvent être tronqués. Une citation ne prouve pas l’attribution du texte.</p>
      <div className="tb-flags">
        <input aria-label="Recherche dans le lot" placeholder="Rechercher dans le lot" value={query} onChange={e=>search(e.target.value)}/>
        <input aria-label="Période du lot" type="month" value={month} onChange={e=>period(e.target.value)}/>
        <BankChoice aria-label="Format du lot" value={format} onChange={e=>chooseFormat(e.target.value)}>
          <option value="">Tous les formats du lot</option>
          {[...new Set(preview.map(p=>p.row.format))].map(f=><option key={f} value={f}>{f}</option>)}
        </BankChoice>
      </div>
      <div className="tb-flags"><button className={'tb-chip'+(tab==='all'?' active':'')} onClick={()=>setTab('all')}>Tout parcourir ({preview.length})</button>{Object.entries(labels).map(([k,label])=><button key={k} className={'tb-chip'+(tab===k?' active':'')} onClick={()=>{setTab(k);more(20)}}>{label} ({preview.filter(p=>p.kind===k).length})</button>)}</div>
      <p>{rows.length} résultats · {selected.size} retenus au total</p>
      {enabled && <label><input type="checkbox" checked={!!rows.length && rows.every(p=>selected.has(p.row.status))} onChange={e=>{
        const next=new Set(selected)
        for(const {row} of rows) e.target.checked ? next.add(row.status) : next.delete(row.status)
        select(next)
      }}/> Tout sélectionner dans cette section</label>}
      <div className="tb-plan">{rows.slice(0,limit).map(({row,kind},i)=><details key={row.status+i}>
        <summary>★ {score(row) ?? '—'} · {row.date.split('-').reverse().join('/')} · {row.text.slice(0,70)}…</summary>
        <p>{rows.length} résultats · {selected.size} retenus au total</p>
      {['add','link'].includes(kind) && <label><input type="checkbox" checked={selected.has(row.status)} onChange={e=>{
          const next=new Set(selected)
          if(e.target.checked) next.add(row.status); else next.delete(row.status)
          select(next)
        }}/> Retenir cet événement</label>}
        <p>{row.winner && "Meilleurs · "}{row.guide && "Guide · "}{labels[kind]} · {row.category} · {row.subtopic} · <a target="_blank" rel="noreferrer" href={'https://x.com/epargnantlibre/status/'+row.status}>X · {row.time} Paris</a></p>
        <p>{row.likes ?? '—'} J’aime · {row.reposts ?? '—'} reposts · {row.replies ?? '—'} réponses · {row.impressions ?? '—'} impressions · relevé {row.measured || 'non daté'}</p>
        <p>{kind==='conflict' ? 'Divergence avec la banque ou le lot. Version locale conservée.' : row.reason}</p>
        <p className="tb-original">{row.text}</p>
      </details>)}
      {rows.length>limit && <button className="tb-chip" onClick={()=>more(limit+20)}>Voir la suite</button>}</div>
      <button className="tb-chip" disabled={!selected.size} onClick={apply}>Sauvegarder et charger ({selected.size})</button>
      <button className="tb-chip" onClick={()=>{reset();setMessage('Aperçu fermé.')}}>Abandonner</button>
    </>}
  </details>
}

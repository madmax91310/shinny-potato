import {useState} from 'react'
import {selection} from './selection.js'
import demo from './preview.json'
import './daily.css'

const key='radar-local-v1'
function restore(){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
const time=value=>!value?'inconnue':value.includes('T')?
  new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(value)):value

export default function Daily(){
  const [scenario,setMode]=useState('complete')
  const [frames,load]=useState([])
  const [index,show]=useState(0)
  const fixture=frames[index]??demo
  const mode=fixture.coverage??scenario
  async function open(file){
    if(!file)return
    try{
      if(file.size>5000000)throw Error()
      const data=JSON.parse(await file.text())
      if(data.schema!=='radar-lab/1'||!Array.isArray(data.frames)||!data.frames.length)throw Error()
      for(const f of data.frames){
        if(!Number.isFinite(Date.parse(f.now))||!['complete','partial','stale'].includes(f.coverage)||!Array.isArray(f.rows))throw Error()
        for(const row of f.rows){
          if(!row||typeof row.change!=='string'||!Number.isFinite(Date.parse(row.detected))||
            ![row.firstPublication,row.firstDetection,row.effective].every(v=>v==null||typeof v==='string'&&Number.isFinite(Date.parse(v)))||
            ![row.actor,row.angle,row.reason,row.audience,row.impact,row.proof,row.uncertainty,row.todayReason,row.costOfWaiting,row.material,row.fact].every(v=>v==null||typeof v==='string')||
            !Array.isArray(row.links??[])||![row.url,...(row.links??[])].every(u=>typeof u==='string'&&new URL(u).protocol==='https:'))throw Error()
        }
      }
      load(data.frames);show(0);expand(false);report('')
    }catch{report('Fichier de simulation invalide.')}
  }
  const [actions,setActions]=useState(restore)
  const [notice,report]=useState('')
  const [expanded,expand]=useState(false)
  const {cards,watch,all}=selection(mode==='empty'?[]:fixture.rows,fixture.now,actions,mode)
  function save(row,value){
    const next={...actions,[row.key]:value}
    try{localStorage.setItem(key,JSON.stringify(next));setActions(next);report(value||'Rétabli')}
    catch{report('Stockage local indisponible. Décision non enregistrée.')}
  }
  async function copy(row){
    try{await navigator.clipboard.writeText(row.angle);report('Angle copié')}
    catch{report('Copie impossible. Sélectionnez le texte de l’angle.')}
  }
  function card(row){
    return <article key={row.key} className={row.level==='Majeure'?'major':row.level==='Idée du jour'?'idea':''}>
      <strong>{row.level==='Majeure'?'Actualité majeure':row.level} · {row.actor}</strong>
      <h2>{row.change}</h2>
      <p>{row.audience} · {row.impact}</p>
      <p><b>Pourquoi aujourd’hui ? </b>{row.costOfWaiting||row.todayReason||row.reason}</p>
      <small>Annonce {time(row.firstPublication)} · Détection {time(row.firstDetection)} · Effet {time(row.effective)}</small>
      <p>{row.conflict||!row.confirmed?row.reason:row.uncertainty||row.proof}</p>
      {row.dates&&<small>{Object.entries(row.dates).map(([label,v])=>label+' · '+String(v??'inconnu')).join(' / ')}</small>}
      {row.angle && <blockquote>{row.angle}</blockquote>}
      <nav aria-label={'Preuves '+row.actor}>{[...new Set([row.url,...(row.links??[])])].filter(url=>/^https:\/\//.test(url)).map((url,i)=>
        <a key={url} href={url} target="_blank" rel="noreferrer">{i?'Confirmation '+i:row.primary?'Source primaire':'Source à confirmer'}</a>)}</nav>
      <div>{row.angle&&<button onClick={()=>copy(row)}>Copier l’angle</button>}
      {['Traité','Conserver','Écarté'].map(v=><button key={v} aria-pressed={row.action===v} onClick={()=>save(row,v)}>{v}</button>)}</div>
      {!!row.history.length&&<details><summary>Versions précédentes</summary>{row.history.map((v,i)=><p key={i}>{time(v.date)} · {v.change} · {v.action}</p>)}</details>}
    </article>
  }
  const hidden=all.filter(r=>!cards.includes(r)&&!watch.includes(r))
  return <section className="daily-preview" lang="fr">
    <strong>RADAR ARRÊTÉ · SIMULATION LOCALE</strong>
    <h1>Le point du jour</h1>
    <p>{time(fixture.now)} · Paris · {frames.length?'Rejeu local · Horaires de passage simulés':'Démonstration fictive · Liens inactifs'}</p>
    <label className="daily-open">Ouvrir un rejeu local<input type="file" accept=".json" onChange={e=>open(e.target.files[0])}/></label>
    {frames.length?<><select aria-label="Passage" value={index} onChange={e=>{show(Number(e.target.value));report('');expand(false)}}>
      {frames.map((f,i)=><option key={i} value={i}>{time(f.now)}</option>)}
    </select><button onClick={()=>{load([]);show(0)}}>Démo</button></>:
    <select aria-label="Scénario" value={mode} onChange={e=>{setMode(e.target.value);expand(false)}}>
      <option value="complete">Journée avec sujets</option><option value="empty">Journée calme</option>
      <option value="partial">Couverture partielle</option><option value="stale">Données anciennes</option>
    </select>}
    <div role="status">{notice}</div>
    {mode==='partial'&&<p className="warning">Couverture partielle · Certaines sources ne sont pas vérifiées.</p>}
    {mode==='stale'&&<p className="warning">Données anciennes · Actualité du jour impossible à confirmer.</p>}
    {!cards.length&&['complete','empty'].includes(mode)&&<p>{hidden.length?'Sélection traitée.':'Aucune nouveauté à proposer aujourd’hui.'}</p>}
    {cards.slice(0,expanded?undefined:5).map(card)}
    {!expanded&&cards.length>5&&<button onClick={()=>expand(true)}>Voir les {cards.length-5} autres sujets dont {cards.slice(5).filter(r=>r.level==='Majeure').length} majeurs</button>}
    {!!watch.length&&<details><summary>Veille silencieuse ({watch.length})</summary>{watch.map(card)}</details>}
    {!!hidden.length&&<details><summary>Décisions locales ({hidden.length})</summary>{hidden.map(r=><p key={r.key}>{r.action} · {r.actor} <button onClick={()=>save(r,null)}>Rétablir</button></p>)}</details>}
  </section>
}

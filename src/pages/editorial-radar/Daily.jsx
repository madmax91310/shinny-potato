import {useState} from 'react'
import {selection} from './selection.js'
import fixture from './preview.json'
import './daily.css'

const key='radar-local-v1'
function restore(){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
const time=value=>!value?'inconnue':value.includes('T')?
  new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(value)):value

export default function Daily(){
  const [mode,setMode]=useState('complete')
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
      <strong>{row.level} · {row.actor}</strong>
      <h2>{row.change}</h2>
      <p>{row.audience} · {row.impact}</p>
      <p><b>Pourquoi aujourd’hui ? </b>{row.costOfWaiting||row.todayReason||row.reason}</p>
      <small>Annonce {time(row.firstPublication)} · Détection {time(row.firstDetection)} · Effet {time(row.effective)}</small>
      <p>{row.uncertainty||row.proof}</p>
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
    <p>{time(fixture.now)} · Paris · Exemples fictifs, liens de démonstration inactifs sur Internet</p>
    <select aria-label="Scénario" value={mode} onChange={e=>{setMode(e.target.value);expand(false)}}>
      <option value="complete">Journée avec sujets</option><option value="empty">Journée calme</option>
      <option value="partial">Couverture partielle</option><option value="stale">Données anciennes</option>
    </select>
    <div role="status">{notice}</div>
    {mode==='partial'&&<p className="warning">Couverture partielle · Communiqués bancaires indisponibles. Sélection incomplète.</p>}
    {mode==='stale'&&<p className="warning">Données anciennes · Actualité du jour impossible à confirmer.</p>}
    {!cards.length&&['complete','empty'].includes(mode)&&<p>{hidden.length?'Sélection traitée.':'Aucune nouveauté à proposer aujourd’hui.'}</p>}
    {cards.slice(0,expanded?undefined:5).map(card)}
    {!expanded&&cards.length>5&&<button onClick={()=>expand(true)}>Voir les {cards.length-5} autres sujets dont {cards.slice(5).filter(r=>r.level==='Majeure').length} majeurs</button>}
    {!!watch.length&&<details><summary>Veille silencieuse ({watch.length})</summary>{watch.map(card)}</details>}
    {!!hidden.length&&<details><summary>Décisions locales ({hidden.length})</summary>{hidden.map(r=><p key={r.key}>{r.action} · {r.actor} <button onClick={()=>save(r,null)}>Rétablir</button></p>)}</details>}
  </section>
}

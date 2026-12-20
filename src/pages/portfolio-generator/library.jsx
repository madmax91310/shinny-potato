import {useState} from 'react'
import {valid} from './useLibrary.js'

export function Library({store,snapshot,open}){
  const [query,search]=useState('')
  const [name,rename]=useState('')
  const {items,write,warning,warn}=store
  async function restore(file){
    if(!file)return
    try{
      if(file.size>10000000)throw Error()
      const entries=JSON.parse(await file.text())
      if(!Array.isArray(entries)||!entries.every(valid))throw Error()
      entries.forEach(entry=>write(entry))
    }catch{warn('Sauvegarde invalide ou supérieure à 10 Mo.')}
  }
  function download(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.values(items))],{type:'application/json'}))
    a.download='portefeuilles.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  return <section className="pg-library">
    {warning && <p role="alert">{warning}</p>}
    <details><summary>Favoris et brouillons locaux ({Object.keys(items).length})</summary>
      <p>Les archives restent sur ce navigateur. La réouverture recalcule les résultats avec les données disponibles. Le statut de publication est purement déclaratif.</p>
      <input placeholder="Nom du favori" aria-label="Nom du favori" maxLength={150} value={name} onChange={e=>rename(e.target.value)}/>
      <button disabled={!snapshot||!name.trim()} onClick={()=>{write({...snapshot,name:name.trim()});rename('')}}>Enregistrer</button>
      <button onClick={download}>Exporter en JSON</button>
      <label>Importer des copies <input type="file" accept=".json" onChange={e=>{restore(e.target.files[0]);e.target.value=''}}/></label>
      <input type="search" aria-label="Rechercher une archive" placeholder="Rechercher" value={query} onChange={e=>search(e.target.value)}/>
      {Object.entries(items).sort((a,b)=>b[1].at-a[1].at).filter(([,i])=>(i.name+' '+i.text).toLowerCase().includes(query.toLowerCase())).map(([key,i])=>
        <details key={key}><summary>{i.name} · {new Date(i.at).toLocaleString('fr-FR')} {i.published && '· Publié le '+i.published}</summary>
          <p>Archive du texte</p><pre>{i.text}</pre>
          <details><summary>Version générée à cette date</summary><pre>{i.generated}</pre></details>
          <button onClick={()=>open(i)}>Rouvrir et actualiser</button>
          <button onClick={()=>write({...i,name:('Copie de '+i.name).slice(0,160)})}>Dupliquer</button>
          <button onClick={()=>{const n=prompt('Nouveau nom',i.name)?.trim();if(n)write({...i,name:n.slice(0,160)},key)}}>Renommer</button>
          <button onClick={()=>write({...i,published:i.published?null:new Date().toLocaleDateString('fr-FR')},key)}>{i.published?'Annuler le statut':'Marquer comme publié'}</button>
          <button onClick={()=>{if(confirm('Supprimer cette archive ?'))write(null,key)}}>Supprimer</button>
        </details>)}
    </details>
  </section>
}

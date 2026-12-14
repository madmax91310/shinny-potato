import {useEffect,useState} from 'react'
import {validAllocation} from './performance.js'

const prefix='el:generator:1:'
const uid=()=>crypto.randomUUID()
const valid=item=>item?.version===1 && typeof item.compare==='boolean' && typeof item.include==='boolean' && typeof item.name==='string' && item.name.length<=160 &&
  typeof item.text==='string' && typeof item.generated==='string' && typeof item.context==='string' &&
  ['auto','manual','preset'].includes(item.mode) && Array.isArray(item.rows) && validAllocation(item.rows) &&
  item.rows.every(r=>typeof r.id==='string' && r.pct>0 && r.pct<=100 && (!r.isin || typeof r.isin==='string')) &&
  new Set(item.rows.map(r=>r.id)).size===item.rows.length && Number.isFinite(item.at) &&
  ['profileId','riskId','familyId','presetId','recipeId','published'].every(k=>item[k]==null||typeof item[k]==='string') &&
  Array.isArray(item.locks) && item.locks.every(id=>typeof id==='string')

function read() {
  const items={}
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
    const item=JSON.parse(localStorage.getItem(key))
    if(!valid(item))throw Error('Archive locale illisible.')
    items[key]=item
  }
  return items
}

export function useLibrary(){
  const [items,set]=useState({})
  const [warning,warn]=useState('')
  useEffect(()=>{
    function refresh(){
      try{set(read())}catch{warn('Lecture locale impossible. Exportez votre travail avant de quitter.')}
    }
    refresh()
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[])
  function write(item,key=prefix+uid(),expected=items[key]){
    try{
      if(localStorage.getItem(key)!==(expected?JSON.stringify(expected):null)){
        const copy=item?write(item):undefined
        warn('Modification dans un autre onglet. La version concurrente a été conservée.')
        return copy
      }
      if(item)localStorage.setItem(key,JSON.stringify(item))
      else localStorage.removeItem(key)
    }catch{warn('Stockage indisponible ou plein. Exportez le JSON avant de quitter cette page.')}
    set(previous=>{
      const next={...previous}
      if(item)next[key]=item
      else delete next[key]
      return next
    })
    return key
  }
  return {items,write,warning,warn}
}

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

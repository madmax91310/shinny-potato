import {useEffect,useState} from 'react'
import {validAllocation} from './performance.js'

const prefix='el:generator:1:'
const uid=()=>crypto.randomUUID()
export const valid=item=>item?.version===1 && typeof item.compare==='boolean' && typeof item.include==='boolean' && typeof item.name==='string' && item.name.length<=160 &&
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

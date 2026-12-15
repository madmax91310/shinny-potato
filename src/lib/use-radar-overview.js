import {EDITORIAL_EVENT} from './radar-workflow-state.js'
import { useSyncExternalStore } from 'react'
import { validateRadarOverview } from './radar-overview.js'
import { READ_EVENT,cacheSignalGroups } from './radar-read-state.js'

export const RADAR_OVERVIEW_URL='https://raw.githubusercontent.com/madmax91310/shinny-potato/radar-data/summary.json'
const listeners=new Set()
const lifetime=36*3600000
let expiry
function watchExpiry() {
  clearTimeout(expiry)
  if (!listeners.size || state.status!=='ready') return
  const remaining=Date.parse(state.data.checkedAt)+lifetime-Date.now()
  if (remaining>=0) expiry=setTimeout(watchExpiry,remaining+1)
  else {
    state={...state,status:'error',reason:'stale',revision:state.revision+1}
    emit()
  }
}
let state={status:'loading',data:null,error:null,revision:0},flight=null
const emit=()=>{for(const listener of listeners)listener()}
const changed=()=>{state={...state,revision:state.revision+1};emit()}
export async function refreshRadarOverview() {
  if(flight)return flight
  flight=(async()=>{
    let reason
    try{
      const response=await fetch(RADAR_OVERVIEW_URL,{cache:'no-cache',signal:AbortSignal.timeout(12000)})
      if(!response.ok)throw Error(`Résumé du Radar indisponible (HTTP ${response.status})`)
      const raw=await response.json()
      // The retired feed still serves the frozen v4 summary.
      if(raw?.paused===true || (raw?.policyVersion===4 && raw?.schemaVersion===1)){
        reason='paused'
        throw Error('Veille en pause')
      }
      const data=validateRadarOverview(raw)
      if(Date.now()-Date.parse(data.checkedAt)>lifetime || Date.parse(data.checkedAt)>Date.now()+60000){
        reason='stale'
        throw Error('Le résumé du Radar est ancien ou sa date est invalide')
      }
      state={status:'ready',data,error:null,revision:state.revision+1}
      cacheSignalGroups(data.groups)
    }catch(error){state={...state,status:'error',reason,error:error.message,revision:state.revision+1}}
    finally{flight=null;watchExpiry();emit()}
  })()
  return flight
}
const focus=()=>{if(document.visibilityState==='visible')refreshRadarOverview()}
function subscribe(listener) {
  listeners.add(listener)
  if(listeners.size===1){
    window.addEventListener(EDITORIAL_EVENT,changed);window.addEventListener(READ_EVENT,changed);window.addEventListener('storage',changed);window.addEventListener('focus',focus)
    document.addEventListener('visibilitychange',focus)
    watchExpiry()
    if(!state.data||state.status==='error')refreshRadarOverview()
  }
  return()=>{
    listeners.delete(listener)
    if(!listeners.size){clearTimeout(expiry);window.removeEventListener(EDITORIAL_EVENT,changed);window.removeEventListener(READ_EVENT,changed);window.removeEventListener('storage',changed);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)}
  }
}
export default function useRadarOverview(){return useSyncExternalStore(subscribe,()=>state,()=>state)}

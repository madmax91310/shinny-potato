import { useEffect, useRef, useState } from 'react'
import { openProfile } from './vault.js'

const site='https://epargnant-libre-mes-tweets.vvairat.chatgpt.site'
const preference='tb-open-synced-v1'
export function openSyncedByDefault(){
  try {
    if(new URLSearchParams(location.search).get('local')==='1')return false
    return navigator.onLine && localStorage.getItem(preference)==='yes'
  }catch{return false}
}
export function BankEntrance({children}){
  const [redirect]=useState(openSyncedByDefault)
  useEffect(()=>{
    if(redirect)window.location.replace(site+'/vault')
    else if(new URLSearchParams(location.search).get('local')==='1'){
      try{localStorage.removeItem(preference)}catch{ /* Local storage may be blocked. */ }
    }
  },[redirect])
  if(!redirect)return children
  return <p>Ouverture de la banque synchronisée… <a href="?local=1">Rester en mode local</a></p>
}
function remember(){
  try{localStorage.setItem(preference,'yes');return true}catch{return false}
}
function Activate({profile,disabled}) {
  const target=useRef(null)
  const [message,setMessage]=useState('')
  useEffect(()=>{
    function handoff(event) {
      if (!profile || !target.current || event.origin!==site || event.source!==target.current || event.data!=='vault-ready') return
      event.source.postMessage({type:'vault-import',backup:profile.exportRaw()},site)
      remember()
      setMessage('Copie chiffrée transmise. Terminez le raccordement dans le nouvel onglet. Cette copie locale reste indépendante.')
      target.current=null
    }
    window.addEventListener('message',handoff)
    return ()=>window.removeEventListener('message',handoff)
  },[profile])
  return <div className="tb-history">
    <strong>Profil privé</strong>
    <p>Les prochaines visites ouvriront directement la banque synchronisée sur ce navigateur. Connectez-vous avec ChatGPT puis déverrouillez votre profil. Le mode local reste disponible.</p>
    <button type="button" className="tb-chip" disabled={disabled} onClick={()=>{
      if (!profile) { remember(); window.location.replace(site+'/vault'); return }
      target.current=window.open(site+'/vault','_blank')
      setMessage(target.current ? 'Gardez cet onglet ouvert pour transférer le profil chiffré. La copie locale reste indépendante.' : 'Autorisez l’ouverture de la fenêtre privée puis réessayez.')
    }}>Activer la synchronisation</button>
    {message && <p role="status">{message}</p>}
  </div>
}

export default function Profile({profile,change,status}) {
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  async function unlock(e) {
    e.preventDefault()
    const form=e.currentTarget
    const {name,secret,file}=Object.fromEntries(new FormData(form))
    setBusy(true)
    try {
      const mode=e.nativeEvent.submitter?.value
      if (mode==='restore' && (!file.size || file.size>12000000)) throw Error('Choisissez une sauvegarde chiffrée valide.')
      const session=await openProfile(name,secret,mode==='new',localStorage,mode==='restore' ? await file.text() : null)
      form.reset()
      change(session)
    } catch (error) {
      setMessage(error.name==='Error' ? error.message : 'Ouverture impossible. Vérifiez la phrase secrète et le stockage du navigateur.')
    } finally {setBusy(false)}
  }
  if (profile) return <div className="tb-flags">
    {!profile.privateSite && <Activate profile={profile} disabled={!['Profil local ouvert','Profil enregistré sur cet appareil'].includes(status)}/>}
    <span role="status">{status}</span>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([profile.exportRaw()],{type:'application/json'}))
      a.download='profil-local-'+Date.now()+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }}>Exporter le dernier profil enregistré (chiffré)</button>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={()=>change(null)}>Verrouiller le profil</button>
  </div>
  return <>
    <Activate/>
    <details className="tb-history">
    <summary>Profil privé local · ouvrir ou créer</summary>
    <p>Pour conserver votre sélection, ouvrez ce profil avant le chargement. Chaque profil chiffre ses fiches, brouillons, dates et favoris sur ce navigateur. La banque sans profil conserve ses réglages d’origine. Aucun lien automatique avec Mes tweets.</p>
    <p>Utilisez une phrase dédiée. Perte de la phrase, effacement des données ou navigation privée peuvent rendre le profil inaccessible. Gardez un export à part et verrouillez avant de partager l’appareil.</p>
    <form className="tb-flags" onSubmit={unlock} autoComplete="off">
      <input name="name" aria-label="Nom du profil" placeholder="Nom du profil" required/>
      <input name="secret" aria-label="Phrase secrète locale" placeholder="Phrase secrète locale" type="password" autoComplete="new-password" minLength={10} required/>
      <button value="open" className="tb-chip" disabled={busy}>Ouvrir le profil</button>
      <button value="new" className="tb-chip" disabled={busy}>Créer le profil</button>
      <details>
        <summary>Restaurer une sauvegarde chiffrée</summary>
        <p>Sur un navigateur sans ce profil, indiquez son nom et sa phrase d’origine. Un profil existant ne sera jamais remplacé.</p>
        <input aria-label="Sauvegarde chiffrée" type="file" name="file" accept=".json"/>
        <button value="restore" className="tb-chip" disabled={busy}>Restaurer le profil</button>
      </details>
    </form>
    {message && <p role="alert">{message}</p>}
  </details></>
}

import { useState } from 'react'
import { openProfile } from './vault.js'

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
  return <details className="tb-history">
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
  </details>
}

import { useEffect, useState } from 'react'
import { openProfile } from './vault.js'

const display=value=>value===undefined?'Suppression':typeof value==='string'?value:JSON.stringify(value,null,2)

function Monitor({profile,status,change}) {
  const [info,set]=useState(profile.info)
  const [error,report]=useState('')
  useEffect(()=>{
    const hide=()=>{profile.close();change(null)}
    window.addEventListener('pagehide',hide)
    const stop=profile.subscribe(set)
    return ()=>{stop();window.removeEventListener('pagehide',hide)}
  },[profile,change])
  const action=fn=>async()=>{
    report('')
    try {await fn()} catch {report('Échec local. Conservez cet onglet ouvert et vérifiez le stockage.')}
  }
  return <section className="tb-sync tb-history" aria-label="Synchronisation privée">
    <strong role="status">{info.status}</strong>
    {info.queued && <span> · Modifications en attente</span>}
    {info.last && <span> · Dernière réussite {new Date(info.last).toLocaleString('fr-FR')}</span>}
    {info.detail && <p>{info.detail}</p>}
    <button className="tb-chip" onClick={profile.retry}>Réessayer</button>
    {!profile.offline && <>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={action(()=>profile.enable(!info.enabled))}>
      {info.enabled?'Désactiver la synchronisation':'Activer la synchronisation'}
    </button>
    <p>{info.enabled?'Changements chiffrés envoyés quand cet écran est ouvert et connecté.':'Copie locale uniquement. Le coffre distant est conservé.'}</p>
    </>}
    {profile.offline && <p>Copie locale uniquement. Verrouillez puis rouvrez avec votre jeton pour synchroniser.</p>}
    {profile.beforeBackup() && <button className="tb-chip" onClick={()=>{
      const link=document.createElement("a")
      link.href=URL.createObjectURL(new Blob([profile.beforeBackup()],{type:"application/json"}))
      link.download="avant-synchronisation.json"
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }}>Exporter la sauvegarde chiffrée avant raccordement</button>}
    {error && <p role="alert">{error}</p>}
    {info.conflicts.map(c=><article key={c.token}>
      <strong>Conflit · {c.path.join(' / ')}</strong>
      <p>Comparez les deux versions avant de reprendre les envois.</p>
      <pre>{display(c.local)}</pre>
      <button className="tb-chip" onClick={action(()=>profile.resolve(c.token,false))}>Garder la version locale</button>
      <pre>{display(c.remote)}</pre>
      <button className="tb-chip" onClick={action(()=>profile.resolve(c.token,true))}>Garder la version reçue</button>
      <button className="tb-chip" onClick={action(()=>profile.resolve(c.token,false,true))}>Conserver les deux et utiliser la version locale</button>
    </article>)}
    {Object.entries(info.copies||{}).map(([id,c])=><details key={id}>
      <summary>Comparaison conservée · {c.path.join(' / ')}</summary>
      <pre>{display(c.local)}</pre><pre>{display(c.remote)}</pre>
    </details>)}
  </section>
}

function Github({profile,change,disabled}) {
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const title=profile?'Activer la synchronisation GitHub':'Ouvrir un profil synchronisé'
  async function submit(event) {
    event.preventDefault()
    const form=event.currentTarget
    const offline=event.nativeEvent.submitter?.value==='offline'
    const {name,secret,token}=Object.fromEntries(new FormData(form))
    form.reset()
    wait(true)
    report('')
    try {
      const {connect}=await import('./sync.js')
      const backup=profile?.exportRaw()
      const session=await connect({name,secret,token:offline?'':token.trim(),backup,offline})
      if (!form.isConnected || backup!==profile?.exportRaw()) {
        session.close()
        throw Error('Profil modifié. Recommencez le rapprochement.')
      }
      change(session)
    } catch (e) {
      report(e.name==='Error' && e.message ? e.message : 'Ouverture impossible. Vérifiez le nom, la phrase, la connexion et le stockage.')
    } finally { wait(false) }
  }
  return <details className="tb-history">
    <summary>{title}</summary>
    <p>{profile?'Confirmez le nom et la phrase du profil ouvert. Une sauvegarde chiffrée sera conservée avant fusion.':'Sur le premier appareil, ouvrez ou créez d’abord un profil local et activez GitHub. Ici, utilisez ensuite le même nom et la même phrase.'}</p>
    <p>Utilisez un <a href="https://github.com/settings/personal-access-tokens/new?name=Banque&amp;target_name=madmax91310&amp;expires_in=30&amp;contents=write" target="_blank" rel="noreferrer">jeton à permissions fines</a> par appareil, limité à epargnant-libre-coffre privé, Contents en lecture et écriture, Metadata en lecture. Vérifiez ces limites sur GitHub. Le jeton reste en mémoire. Ressaisissez-le après verrouillage ou rechargement.</p>
    <p>Git conserve les anciennes versions chiffrées et les dates. Choisissez une phrase longue et unique. Ouvrez uniquement sur un appareil de confiance.</p>
    <form className="tb-flags" autoComplete="off" onSubmit={submit}>
      <input name="name" aria-label="Nom synchronisé" placeholder="Nom du profil" required/>
      <input name="secret" aria-label="Phrase synchronisée" placeholder="Phrase secrète" type="password" autoComplete="new-password" minLength={10} required/>
      <input name="token" aria-label="Jeton GitHub" placeholder="Jeton GitHub" type="password" autoComplete="off" spellCheck={false}/>
      <button className="tb-chip" disabled={busy || disabled}>{busy?'Vérification…':title}</button>
      {!profile && <button className="tb-chip" disabled={busy} value="offline">Ouvrir la copie locale sans connexion</button>}
    </form>
    {error && <p role="alert">{error}</p>}
  </details>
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
  if (profile) return <>
    {profile.synced ? <Monitor profile={profile} change={change} status={status}/> :
      <Github profile={profile} change={change} disabled={!['Profil local ouvert','Profil enregistré sur cet appareil'].includes(status)}/>}
    <div className="tb-flags">
    <span role="status">{status}</span>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([profile.exportRaw()],{type:'application/json'}))
      a.download='profil-local-'+Date.now()+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }}>Exporter le dernier profil enregistré (chiffré)</button>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={()=>{profile.close?.();change(null)}}>Verrouiller le profil</button>
  </div></>
  return <><Github change={change}/><details className="tb-history">
    <summary>Profil privé local · ouvrir ou créer</summary>
    <p>Pour conserver votre sélection, ouvrez ce profil avant le chargement. Chaque profil chiffre ses fiches, brouillons, dates et favoris sur ce navigateur. La banque sans profil conserve ses réglages d’origine. Pour partager ce profil entre appareils, ouvrez-le puis activez la synchronisation GitHub.</p>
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

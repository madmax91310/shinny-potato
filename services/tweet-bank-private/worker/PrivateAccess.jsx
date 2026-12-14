import {useEffect,useState} from 'react'
import {connect,identity} from '../../../src/pages/tweet-bank/sync.js'
const origin='https://madmax91310.github.io'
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
  return <section className="tb-sync" aria-label="Synchronisation privée">
    <strong role="status">{info.enabled && status==='Enregistrement…' && info.status==='À jour' ? 'En attente' : info.status}</strong>
    {info.last && <span> · Dernière réussite {new Date(info.last).toLocaleString('fr-FR')}</span>}
    {info.detail && <p>{info.detail}</p>}
    <button className="tb-chip" onClick={profile.retry}>Réessayer</button>
    <button className="tb-chip" disabled={status==='Enregistrement…'} onClick={action(()=>profile.enable(!info.enabled))}>
      {info.enabled?'Désactiver la synchronisation':'Activer la synchronisation'}
    </button>
    <p>{info.enabled?'Changements chiffrés envoyés quand cet écran est ouvert et connecté.':'Copie locale uniquement. Le coffre distant est conservé.'}</p>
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
    </article>)}
  </section>
}

function Unlock({change}) {
  const [account,set]=useState('')
  const [backup,receive]=useState(null)
  const [busy,wait]=useState(false)
  const [message,report]=useState('')
  useEffect(()=>{
    const accept=e=>{
      if (window.opener && e.source===window.opener && e.origin===origin && e.data?.type==='vault-import' &&
          typeof e.data.backup==='string' && e.data.backup.length<=12000000) {
        receive(e.data.backup)
        window.opener=null
      }
    }
    window.addEventListener('message',accept)
    window.opener?.postMessage('vault-ready',origin)
    identity().then(set,()=>report('Connexion à ChatGPT à renouveler ou réseau indisponible.'))
    return ()=>window.removeEventListener('message',accept)
  },[])
  async function submit(e) {
    e.preventDefault()
    const form=e.currentTarget
    const {name,secret}=Object.fromEntries(new FormData(form))
    const mode=e.nativeEvent.submitter?.value
    wait(true)
    try {
      const session=await connect({name,secret,account,backup:mode==='import'?backup:null,create:mode==='new'})
      form.reset()
      change(session)
    } catch (error) {
      report(error.name==='Error' && !error.status ? error.message :
        'Ouverture impossible. Vérifiez la phrase, la connexion au compte et le stockage disponible.')
    } finally {wait(false)}
  }
  return <section className="tb-scope tb-sync">
    <h1>Profil privé</h1>
    <p>{account?'Compte ChatGPT connecté. Déverrouillez votre profil sur cet appareil.':'Vérification du compte…'}</p>
    <p>Utilisez le même nom et la même phrase sur tous vos appareils. La phrase reste ici. Sans elle, aucune récupération du coffre n’est possible.</p>
    <form onSubmit={submit} autoComplete="off">
      <p><label>Nom du profil <input name="name" required maxLength={150}/></label></p>
      <p><label>Phrase secrète <input name="secret" type="password" autoComplete="new-password" minLength={10} required/></label></p>
      <fieldset disabled={busy || !account}>
        {backup && <p>Copie chiffrée reçue. Le rapprochement conserve les changements indépendants. Les différences incompatibles seront présentées avant envoi.</p>}
        {backup && <button className="tb-chip" value="import">Raccorder ma copie chiffrée</button>}
        <button className="tb-chip" value="open">Déverrouiller le profil</button>
        {!backup && <button className="tb-chip" value="new">Créer un nouveau profil synchronisé</button>}
      </fieldset>
    </form>
    {message && <p role="alert">{message} <a href="/signin-with-chatgpt?returnTo=%2Fvault" target="_top">Se reconnecter</a></p>}
    <details>
      <summary>Raccorder une sauvegarde chiffrée</summary>
      <p>En cas de blocage de la fenêtre, sélectionnez un export chiffré du profil. Aucun remplacement automatique.</p>
      <input type="file" accept=".json" aria-label="Export chiffré" onChange={async event=>{
        const file=event.target.files[0]
        if (!file) return
        if (file.size>12000000) {report('Fichier trop volumineux.');return}
        receive(await file.text())
      }}/>
    </details>
    <a href="https://madmax91310.github.io/shinny-potato/banque-tweets?local=1">Revenir au mode local sur Pages</a>
  </section>
}
export default function PrivateAccess(props) {
  return props.profile?<Monitor {...props}/>:<Unlock {...props}/>
}

// Only mounted on the isolated rehearsal domain. No reporting endpoint.
// Exercise the same account, encryption, bank editor and D1 operations as /vault.
import {useEffect,useRef,useState} from 'react'
import {connect,identity} from '../../../src/pages/tweet-bank/sync.js'
import PrivateAccess from './PrivateAccess.jsx'

function Pair({change}){
  const [busy,wait]=useState(false)
  const [error,warn]=useState(false)
  async function begin(code,phone){
    wait(true)
    try{
      const account=await identity()
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))
      const name='trial-'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
      const profile=await connect({name,secret:code,account,create:phone})
      profile.trial={phone,code:phone?code:null}
      change(profile)
    }catch{warn(true);wait(false)}
  }
  return <section className="tb-scope tb-sync">
    <h1>Test de la banque privée</h1>
    <p>Gardez cet écran visible sur les deux appareils. Le test utilise un profil fictif distinct. Aucun import nécessaire.</p>
    <button className="tb-chip" disabled={busy} onClick={()=>begin(crypto.randomUUID().replaceAll('-','').slice(0,20),true)}>Démarrer sur le téléphone</button>
    <form onSubmit={e=>{
      e.preventDefault()
      const code=e.currentTarget.elements.pair.value.toLowerCase().replace(/\s/g,'')
      if(/^[a-f0-9]{20}$/.test(code))begin(code,false)
      else warn(true)
    }} autoComplete="off">
      <p><label>Sur ordinateur, recopiez le code du téléphone<br/><input name="pair" autoComplete="off" type="password" required/></label></p>
      <button className="tb-chip" disabled={busy}>Rejoindre sur ordinateur</button>
    </form>
    {error&&<p role="alert">Vérifiez le code, la connexion au même compte et le réseau.</p>}
  </section>
}

function Exchange({profile,status,change}){
  const {phone,code}=profile.trial
  const [info,set]=useState(profile.info)
  const [step,advance]=useState(0)
  const [times,record]=useState([])
  const sent=useRef(0),last=useRef(0),received=useRef(0)
  useEffect(()=>profile.subscribe(set),[profile])
  useEffect(()=>{
    // No action on any window other than the synthetic profile opened above.
    if(!profile.trial || info.status!=='À jour'||status==='Enregistrement…')return
    const timer=setInterval(()=>{
      const field=document.querySelector('textarea[aria-label="Texte de la publication"]')
      if(!field||field.readOnly)return
      const match=/^Essai fictif · ([1-8])$/.exec(field.value)
      const n=match?Number(match[1]):0
      if(n>received.current){
        received.current=n
        advance(n)
        if(n===sent.current+1 && last.current && n<=7){
          const elapsed=performance.now()-last.current
          record(previous=>[...previous,Math.round(elapsed)])
        }
      }
      if(n>=8||Boolean(n%2)!==phone||sent.current>=n+1)return
      sent.current=n+1
      last.current=performance.now()
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'Essai fictif · '+(n+1))
      field.dispatchEvent(new Event('input',{bubbles:true}))
    },100)
    return ()=>clearInterval(timer)
  },[profile,info,status,phone])
  return <>
    <section className="tb-sync">
      <h2>{step===8?'Échanges terminés':'Test automatique · '+step+'/8'}</h2>
      {phone&&!step&&info.last&&<p>Code à recopier uniquement sur l’ordinateur<br/><b>{code.match(/.{4}/g).join(' ')}</b></p>}
      <p>{step===8?'Vérifiez que les deux appareils indiquent la fin du test, puis verrouillez les profils.':'Gardez les deux fenêtres visibles. Laissez le test modifier le brouillon fictif.'}</p>
      {times.length>0&&<p>Allers-retours mesurés sur cet appareil en ms · {times.join(' · ')}</p>}
    </section>
    <PrivateAccess profile={profile} change={change} status={status}/>
  </>
}
export default function Trial(props){
  return props.profile?<Exchange {...props}/>:<Pair {...props}/>
}

import {cipherFor} from './vault.js'
import {equal,mergeVault,normalize} from './mergeVault.js'

const empty=()=>({items:[],reserve:[],dates:{},drafts:{}})
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
  b=>b.toString(16).padStart(2,'0')).join('')
async function request(body,signal) {
  const res=await fetch('/api/vault',{cache:'no-store',redirect:'manual',credentials:'same-origin',
    signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
    ...(body && {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})})
  if (res.type==='opaqueredirect') throw Object.assign(Error(),{status:401})
  if (!res.ok) throw Object.assign(Error('Service indisponible'),{status:res.status})
  return res.json()
}
export async function identity() {
  const {account}=await request(null,new AbortController().signal)
  if (!/^[a-f0-9]{64}$/.test(account)) throw Error('Connexion requise.')
  return account
}
export async function connect({name,secret,account,backup,create=false}) {
  if (!navigator.locks) throw Error('Ce navigateur ne permet pas de protéger les écritures simultanées.')
  const codec=await cipherFor(name,secret)
  const profile=await hash(account+codec.id)
  const id='tb-sync-1-'+profile
  const scope=':'+profile
  const incoming=backup ? normalize(await codec.read(JSON.parse(backup))) : null
  function saveBefore(data) {
    const {salt,iv,cipher}=JSON.parse(data)
    localStorage.setItem(id+':before',JSON.stringify({salt,iv,cipher}))
  }
  let unsaved
  let controller=new AbortController()
  let state,raw,localSalt,closed=false,running=false,timer,failures=0,dirty=0
  // One short poll per visible, recently used profile. No polling in the
  // background. A remote change also keeps an otherwise passive screen active.
  let activity=Date.now()
  const touch=()=>{activity=Date.now()}
  const interval=()=>Date.now()-activity<180000 ? 2700 : 30000
  const events=['pointerdown','keydown','scroll']
  const listeners=new Set()
  const send=body=>request({...body,profile,account},controller.signal)
  const notify=(status,detail='')=>{
    session.info={status,detail,last:state.last,enabled:state.enabled,conflicts:state.conflicts}
    for (const fn of listeners) fn(session.info)
  }
  function adopt(next,encoded) {
    const changed=!equal(state?.value,next.value)
    state=next
    raw=encoded
    localSalt=JSON.parse(raw).salt
    if (changed && !dirty && !unsaved) {
      session.value=next.value
      session.onValue?.(next.value)
    }
  }
  async function load() {
    const current=localStorage.getItem(id)
    if (current===raw) return
    if (!current) throw Error('Stockage local indisponible.')
    const data=JSON.parse(current)
    const value=normalize(await codec.read(data))
    const meta=await codec.read(data.meta,scope+':local')
    if (meta.iv!==data.iv) throw Error('File locale incohérente.')
    adopt({...meta,value},current)
  }
  async function persist({value,...meta}) {
    const data=await codec.seal(value,'',localSalt)
    data.meta=await codec.seal({...meta,iv:data.iv},scope+':local',data.salt)
    const encoded=JSON.stringify(data)
    if (closed || localStorage.getItem(id)!==raw) throw Error('Profil changé.')
    localStorage.setItem(id,encoded)
    adopt({...meta,value},encoded)
  }
  const locked=fn=>navigator.locks.request(id,async()=>{
    if (closed) return
    await load()
    if (!closed) return fn()
  })
  function schedule(ms) {
    clearTimeout(timer)
    if (!closed && !unsaved && state.enabled && !state.conflicts.length && !document.hidden && navigator.onLine) timer=setTimeout(run,ms)
  }
  function pending() {
    if (unsaved) notify('Échec','Stockage local indisponible. Gardez cet écran ouvert.')
    else if (state.conflicts.length) notify('Conflit')
    else if (!state.enabled) notify('Synchronisation désactivée')
    else { notify(navigator.onLine?'En attente':'Hors ligne'); schedule(500) }
  }
  function merge(base,local,remote,tombstones) {
    const merged=mergeVault(base,local,remote,tombstones)
    return {...merged,conflicts:merged.conflicts.map(c=>({...c,token:crypto.randomUUID()}))}
  }
  async function unpack(result) {
    const {revision,operation,envelope}=result
    const [salt,iv,cipher]=envelope.split('.')
    const decoded=await codec.read({salt,iv,cipher},scope+':'+revision+':'+operation)
    return {base:normalize(decoded.value),revision,operation,salt,deleted:decoded.tombstones}
  }
  async function run() {
    if (running || closed || unsaved) return
    running=true
    let delay=interval()
    try {
      await locked(()=>{})
      if (closed || !state.enabled || state.conflicts.length || dirty || document.hidden) return
      if (!navigator.onLine) { notify('Hors ligne'); return }
      let before=state
      const result=await send({action:'read',revision:before.revision})
      if (closed || state!==before) return
      if (!Number.isSafeInteger(result.revision) || result.revision<before.revision ||
          (result.revision===before.revision && result.revision && result.operation!==before.operation))
        throw Error('Révision incohérente.')
      if(result.revision!==before.revision){touch();delay=interval()}
      const remote=result.revision===before.revision ? before : await unpack(result)
      // A receipt may have been lost. The operation bound into the ciphertext
      // identifies our own write even if the user has since continued typing.
      const mine=before.pending && before.pending===remote.operation
      const ancestor=mine ? remote.base : before.base
      const deleted=[...new Set([...before.tombstones,...remote.deleted])]
      // A disconnected device may have missed both creation and deletion of a
      // record. Flag newly learned deletions even when it has an older revision.
      const known=new Set(before.deleted)
      const unseen=before.revision ? remote.deleted.filter(key=>!known.has(key)) : deleted
      const merged=merge(ancestor,before.value,remote.base,unseen)
      merged.tombstones=[...new Set([...deleted,...merged.tombstones])]
      if (merged.conflicts.length) {
        await locked(async()=>{
          if (state!==before) return
          await persist({...before,...remote,...merged,pending:null})
          notify('Conflit')
        })
        return
      }
      let ack=remote
      if (!remote.revision || !equal(merged.value,remote.base)) {
        const revision=remote.revision+1,operation=crypto.randomUUID()
        const data=await codec.seal({value:merged.value,tombstones:merged.tombstones},
          scope+':'+revision+':'+operation,remote.salt)
        const envelope=[data.salt,data.iv,data.cipher].join('.')
        if (envelope.length>1500000) throw Object.assign(Error(),{status:413})
        if (state!==before || closed || dirty) return
        let prepared=false
        await locked(async()=>{
          if (state!==before || dirty || unsaved) return
          // Persist the merged proposal and operation before the conditional write.
          await persist({...before,...remote,...merged,pending:operation})
          before=state
          prepared=true
        })
        if (!prepared || closed || !state.enabled) return
        const saved=await send({action:'write',revision:remote.revision,operation,envelope})
        if (saved.revision!==revision || saved.operation!==operation) throw Error('Confirmation invalide.')
        ack={revision,operation,salt:data.salt,base:merged.value,deleted:merged.tombstones}
      }
      await locked(async()=>{
        if (state!==before || dirty) {delay=800;return}
        const last=Date.now()
        if (ack!==before) await persist({...before,...ack,...merged,last,pending:null})
        else state.last=last
        failures=0
        notify('À jour')
      })
    } catch (error) {
      if (closed || !state.enabled) return
      delay=error.status===409 ? 1000 : Math.min(300000,3000*2**Math.min(++failures,7))
      if ([401,403].includes(error.status)) {
        session.onExpired?.()
        session.close()
      } else if (error.status===409) notify('En attente')
      else notify(navigator.onLine?'Échec':'Hors ligne',error.status===413?'Profil trop volumineux.':
        'Envoi en attente. Vérifiez la connexion, la phrase et l’espace disponible.')
    } finally { running=false; schedule(unsaved || session.info.status!=='En attente' ? delay : 900) }
  }
  function active(){
    const idle=Date.now()-activity>=180000
    touch()
    if(idle&&!running&&!failures)schedule(0)
  }
  async function refresh() {
    touch()
    try {
      await locked(()=>pending())
      if (document.visibilityState==='visible') schedule(0)
    } catch { if (!closed) notify('Échec','Stockage local indisponible.') }
  }
  const onStorage=e=>{if (e.key===id) refresh()}
  const session={id,privateSite:true,
    exportRaw() {
      const {salt,iv,cipher}=JSON.parse(raw)
      return JSON.stringify({salt,iv,cipher})
    },
    subscribe(fn) { listeners.add(fn);fn(session.info);return ()=>listeners.delete(fn) },
    retry:async()=>{
      if (!unsaved) return refresh()
      try {
        await session.save(unsaved.next,unsaved.ancestor)
        session.onRecovered?.()
      } catch { pending() }
    },
    beforeBackup() {
      try { return localStorage.getItem(id+':before') } catch { return null }
    },
    async enable(enabled) {
      await locked(async()=>{
        if (!enabled) {controller.abort();controller=new AbortController()}
        await persist({...state,enabled})
        pending()
      })
    },
    async save(next,ancestor) {
      touch()
      dirty++
      try {
        await locked(async()=>{
          const merged=merge(unsaved?.ancestor??ancestor,next,state.value,[])
          await persist({...state,value:merged.value,conflicts:[...state.conflicts,...merged.conflicts]})
          unsaved=null
          dirty--
          if (!dirty && !equal(next,state.value)) session.onValue?.(state.value)
          pending()
        })
      } catch { dirty--; unsaved={next,ancestor:unsaved?.ancestor??ancestor}; pending(); throw Error('Échec du stockage local. Gardez cet écran ouvert et libérez de la place.') }
    },
    async resolve(token,remote) {
      await locked(async()=>{
        const c=state.conflicts.find(item=>item.token===token)
        if (!c) return
        const value=structuredClone(state.value)
        if (remote) {
          const [field,...parts]=c.path
          let node=value
          if (['items','reserve'].includes(field)) {
            const status=parts.shift(),rows=value[field]
            const pos=rows.findIndex(r=>r.status===status)
            if (!parts.length) {
              if (pos>=0) rows.splice(pos,1)
              if (c.remote!==undefined) rows.push(c.remote)
            } else node=rows[pos]
          } else parts.unshift(field)
          while (parts.length>1) node=node[parts.shift()]
          if (parts.length) {
            if (c.remote===undefined) delete node[parts[0]]
            else node[parts[0]]=c.remote
          }
        }
        await persist({...state,value:normalize(value),conflicts:state.conflicts.filter(item=>item.token!==token)})
        pending()
      })
    },
    close() {
      closed=true;controller.abort();clearTimeout(timer);codec.clear();listeners.clear()
      for(const type of events)window.removeEventListener(type,active,true)
      window.removeEventListener('storage',onStorage)
      for (const type of ['online','offline','focus','pageshow']) window.removeEventListener(type,refresh)
      document.removeEventListener('visibilitychange',refresh)
    },
    start() {
      for(const type of events)window.addEventListener(type,active,{capture:true,passive:true})
      window.addEventListener('storage',onStorage)
      for (const type of ['online','offline','focus','pageshow']) window.addEventListener(type,refresh)
      document.addEventListener('visibilitychange',refresh)
      schedule(0)
    }
  }
  await navigator.locks.request(id,async()=>{
    if (localStorage.getItem(id)!==null) {
      await load()
      if (create) throw Error('Profil déjà présent. Ouvrez-le pour reprendre vos modifications.')
      if (incoming) {
        if (state.conflicts.length) throw Error('Résolvez les conflits dans votre profil avant le raccordement.')
        saveBefore(raw)
        const merged=merge(empty(),incoming,state.value,state.tombstones)
        await persist({...state,...merged,enabled:true})
      }
    } else {
      raw=null
      const result=await send({action:'read',revision:0})
      const remote=result.revision ? await unpack(result) : null
      if (!remote && !backup && !create) throw Error('Aucun profil distant de ce nom. Créez-le explicitement.')
      if (remote && create) throw Error('Profil distant détecté. Ouvrez-le au lieu de créer un profil.')
      const value=incoming || remote?.base || empty()
      if (backup) saveBefore(backup)
      await persist({value,enabled:true,revision:0,base:empty(),tombstones:[],deleted:[],conflicts:[],
        ...(backup ? {} : remote)})
    }
  })
  pending()
  return session
}

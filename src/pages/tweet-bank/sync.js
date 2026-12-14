import {cipherFor} from './vault.js'
import {equal,mergeVault,normalize} from './mergeVault.js'

import {githubVault,digest,explanation} from './githubVault.js'

const empty=()=>({items:[],reserve:[],dates:{},drafts:{}})

export async function connect({name,secret,token,backup,offline=false}) {
  if (!navigator.locks) throw Error('Ce navigateur ne permet pas de protéger les écritures simultanées.')
  const codec=await cipherFor(name,secret)
  const profile=await digest('github:'+codec.id)
  const id='tb-sync-1-'+profile
  const scope=':'+profile
  const github=githubVault(token,profile)
  token=''
  const incoming=backup ? normalize(await codec.read(JSON.parse(backup))) : null
  function saveBefore(data) {
    const {salt,iv,cipher}=JSON.parse(data)
    localStorage.setItem(id+':before',JSON.stringify({salt,iv,cipher}))
  }
  let unsaved
  let controller=new AbortController()
  let state,raw,localSalt,closed=false,running=false,timer,failures=0,dirty=0
  const listeners=new Set()
  let nextWrite=0,reconnect=false,active=Date.now()
  const send=async body=>{
    const result=await (body.action==='read' ? github.read(controller.signal) : github.write(body,controller.signal))
    if (state && state.account!==result.account) throw Object.assign(Error(),{status:412})
    return result
  }
  const notify=(status,detail='')=>{
    const queued=Boolean(unsaved || dirty || state.pending || state.conflicts.length ||
      !state.revision || !equal(state.value,state.base))
    session.info={status,detail,queued,copies:state.value.conflictCopies,
      last:state.last,enabled:state.enabled,conflicts:state.conflicts}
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
  function schedule(ms,poll=false) {
    clearTimeout(timer)
    if (document.hidden || !navigator.onLine) return
    if (!reconnect && !closed && !unsaved && !offline && state.enabled && !state.conflicts.length) timer=setTimeout(()=>run(poll),Math.max(ms,github.resume()-Date.now()))
  }
  function pending() {
    if (unsaved) notify('Échec','Stockage local indisponible. Gardez cet écran ouvert.')
    else if (state.conflicts.length) notify('Conflit')
    else if (offline || !state.enabled) notify('Synchronisation désactivée')
    else if (reconnect) notify('Reconnexion nécessaire',explanation({status:401}))
    else if (github.resume()>Date.now()) {
      notify('Échec','Reprise GitHub à '+new Date(github.resume()).toLocaleTimeString('fr-FR'))
      schedule(0)
    }
    else { notify(navigator.onLine?'En attente':'Hors ligne'); schedule(800) }
  }
  function merge(base,local,remote,tombstones) {
    const merged=mergeVault(base,local,remote,tombstones)
    return {...merged,conflicts:merged.conflicts.map(c=>({...c,token:crypto.randomUUID()}))}
  }
  async function unpack(result) {
    const {revision,operation,envelope,sha,account}=result
    const [salt,iv,cipher]=envelope.split('.')
    const decoded=await codec.read({salt,iv,cipher},scope+':'+account+':'+revision+':'+operation)
    if (!Array.isArray(decoded.tombstones) || !decoded.tombstones.every(k=>typeof k==='string')) throw Error()
    return {base:normalize(decoded.value),sha,account,revision,operation,salt,deleted:decoded.tombstones}
  }
  async function run(poll) {
    if (running || closed || unsaved) return
    running=true
    try { await navigator.locks.request(id+':network',()=>exchange(poll)) }
    finally { running=false }
  }
  async function exchange(poll) {
    let delay=Date.now()-active<180000 ? 4000 : 20000
    try {
      await locked(()=>{})
      if (closed || !state.enabled || state.conflicts.length || dirty || document.hidden) return
      if (!navigator.onLine) { notify('Hors ligne'); return }
      let before=state
      if (poll && !session.info.queued && session.info.status==='À jour' &&
          await github.unchanged(before.sha,controller.signal)) {
        if (!closed && state===before && !dirty) {
          state.last=Date.now()
          notify('À jour')
        }
        return
      }
      notify('Synchronisation en cours')
      const result=await send({action:'read',revision:before.revision})
      if (closed || state!==before) return
      if (!Number.isSafeInteger(result.revision) || result.revision<before.revision ||
          (result.revision===before.revision && result.revision && (result.operation!==before.operation || result.sha!==before.sha)))
        throw Error('Révision incohérente.')
      const remote=result.revision===before.revision ? before : await unpack(result)
      // A receipt may have been lost. The operation bound into the ciphertext
      // identifies our own write even if the user has since continued typing.
      const mine=before.pending && before.pending===remote.operation
      const ancestor=mine ? remote.base : before.base
      const deleted=[...new Set([...before.tombstones,...remote.deleted])]
      const merged=merge(ancestor,before.value,remote.base,before.revision ? [] : deleted)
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
        if (Date.now()<nextWrite) {delay=nextWrite-Date.now();notify('En attente');return}
        const revision=remote.revision+1,operation=crypto.randomUUID()
        const data=await codec.seal({value:merged.value,tombstones:merged.tombstones},
          scope+':'+before.account+':'+revision+':'+operation,remote.salt)
        const envelope=[data.salt,data.iv,data.cipher].join('.')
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
        nextWrite=Date.now()+17000
        const saved=await send({action:'write',sha:remote.sha,revision:remote.revision,operation,envelope})
        if (saved.revision!==revision || saved.operation!==operation) throw Error('Confirmation invalide.')
        ack={sha:saved.sha,revision,operation,salt:data.salt,base:merged.value,deleted:merged.tombstones}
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
      if (error.status===401) {reconnect=true;github.clear();notify('Reconnexion nécessaire',explanation(error));return}
      if (error.status===409) notify('En attente')
      else notify(navigator.onLine?'Échec':'Hors ligne',explanation(error))
    } finally { schedule(session.info?.status==='En attente' ? Math.max(2000,nextWrite-Date.now()) : delay,session.info?.status==='À jour') }
  }
  function activity() {
    const idle=Date.now()-active>=180000
    active=Date.now()
    if (idle && session.info?.status==='À jour') schedule(0)
  }
  async function refresh() {
    active=Date.now()
    try {
      await locked(()=>pending())
      if (document.visibilityState==='visible') schedule(0)
    } catch { if (!closed) notify('Échec','Stockage local indisponible.') }
  }
  const onStorage=e=>{if (e.key===id) refresh()}
  const session={id,synced:true,offline,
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
    async resolve(token,remote,keepBoth=false) {
      await locked(async()=>{
        const c=state.conflicts.find(item=>item.token===token)
        if (!c) return
        if (dirty || unsaved) throw Error()
        const value=structuredClone(state.value)
        if (keepBoth) value.conflictCopies={...value.conflictCopies,[crypto.randomUUID()]:{path:c.path,local:c.local,remote:c.remote}}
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
      closed=true;github.clear();controller.abort();clearTimeout(timer);codec.clear();listeners.clear()
      for (const type of ['pointerdown','keydown','scroll']) window.removeEventListener(type,activity)
      window.removeEventListener('storage',onStorage)
      for (const type of ['online','offline','focus','pageshow']) window.removeEventListener(type,refresh)
      document.removeEventListener('visibilitychange',refresh)
    },
    detach() {
      session.attached=false
      queueMicrotask(()=>{if (!session.attached) session.close()})
    },
    start() {
      session.attached=true
      for (const type of ['pointerdown','keydown','scroll']) window.addEventListener(type,activity)
      window.addEventListener('storage',onStorage)
      for (const type of ['online','offline','focus','pageshow']) window.addEventListener(type,refresh)
      document.addEventListener('visibilitychange',refresh)
      schedule(0)
    }
  }
  try {
    await navigator.locks.request(id,async()=>{
      raw=null
      if (localStorage.getItem(id)!==null) await load()
      if (offline) {
        if (!state) throw Error('Aucune copie synchronisée sur cet appareil.')
        if (state.enabled) await persist({...state,enabled:false})
        return
      }
      const result=await send({action:'read'})
      const remote=result.revision ? await unpack(result) : null
      if (state && (result.revision<state.revision || (state.revision===result.revision && state.sha!==result.sha)))
        throw Error('Révision incohérente. La copie locale est conservée.')
      if (!remote && !incoming && !state) throw Error('Profil absent. Activez la synchronisation depuis votre profil local.')
      if (incoming) {
        if (state?.conflicts.length) throw Error('Résolvez les conflits dans la copie synchronisée avant le rapprochement.')
        if (remote || state) {
          const counts=v=>v.items.length+' fiches, '+Object.keys(v.drafts).length+' brouillons, '+v.reserve.length+' en réserve'
          if (!window.confirm(['Fusionner sans remplacer le profil ?', 'Local · '+counts(incoming),
            remote && 'GitHub · '+counts(remote.base), state && 'Copie sur cet appareil · '+counts(state.value)]
            .filter(Boolean).join('\n'))) throw Error('Rapprochement annulé.')
        }
        saveBefore(backup)
      }
      if (!state) {
        const merged=incoming && remote ? merge(empty(),incoming,remote.base,remote.deleted) : null
        await persist({value:incoming || remote.base,enabled:true,account:result.account,revision:0,base:empty(),
          tombstones:remote?.deleted||[],deleted:[],conflicts:[],...remote,...merged})
      } else if (incoming || !state.enabled) {
        const merged=incoming ? merge(empty(),incoming,state.value,state.tombstones) : null
        await persist({...state,...merged,enabled:true})
      }
    })
    pending()
    return session
  } catch (error) {
    session.close()
    if (error.status) throw Error(explanation(error))
    throw error
  }
}

const owner='madmax91310', repository=owner+'/epargnant-libre-coffre'
const api='https://api.github.com/repos/'+repository
const pin='tb-github-repository-1'
const limit=950000
const failure=(status=400)=>Object.assign(Error('Accès au coffre impossible.'),{status})
const verify=test=>{if (!test) throw failure(412)}
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
export const digest=async (text,algorithm='SHA-256')=>hex(await crypto.subtle.digest(algorithm,new TextEncoder().encode(text)))
export function explanation({status}) {
  return ({
    401:'Jeton expiré ou révoqué. Verrouillez puis rouvrez avec un nouveau jeton à permissions fines.',
    403:'Accès refusé. Vérifiez les permissions du jeton.',
    404:'Coffre inaccessible. Vérifiez le dépôt, son initialisation et votre accès.',
    412:'Identité, confidentialité, droits ou contenu du dépôt non vérifiables. Synchronisation bloquée.',
    413:'Profil trop volumineux. Exportez une sauvegarde et réduisez son contenu.',
    429:'Limite GitHub atteinte. Attendez la fin du délai avant de réessayer.'
  })[status] || 'Lecture ou écriture impossible. Vérifiez la connexion, la phrase et l’intégrité du profil.'
}
export function githubVault(token,profile) {
  verify(/^[a-f0-9]{64}$/.test(profile))
  const file=profile+'.json', path='/contents/'+file
  let account,lastCheck=0
  const pauseKey='tb-github-resume'
  const resume=()=>Number(localStorage.getItem(pauseKey))||0
  async function request(endpoint,signal,body) {
    verify(window.isSecureContext && window.top===window && !navigator.serviceWorker?.controller)
    if (!/^github_pat_[A-Za-z0-9_]{40,255}$/.test(token)) throw failure(401)
    if (Date.now()<resume()) throw failure(429)
    const response=await fetch(endpoint,{
      cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
      signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
      headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,
        ...(body && {'Content-Type':'application/json'})},
      ...(body && {method:'PUT',body:JSON.stringify(body)})
    })
    const {status,headers}=response
    const reset=headers.get('x-ratelimit-remaining')==='0' ? Number(headers.get('x-ratelimit-reset'))*1000 : 0
    const retry=Number(headers.get('retry-after'))*1000
    if (reset || retry || status===429 || status===403) {
      localStorage.setItem(pauseKey,String(Math.max(resume(),reset||0,Date.now()+(retry||60000))+1000))
      if (!response.ok && (reset || retry || status===429)) throw failure(429)
    }
    if (!response.ok) throw failure(status)
    return response.json()
  }
  async function check(signal) {
    if (!account) {
      const user=await request('https://api.github.com/user',signal)
      verify(user.login===owner && user.id===54199744)
    }
    const repo=await request(api,signal)
    verify(repo.owner?.id===54199744 && repo.owner.login===owner && repo.full_name===repository &&
      Number.isSafeInteger(repo.id) && repo.id>0 && repo.private===true && repo.visibility==='private' &&
      repo.fork===false && repo.archived===false && repo.disabled===false && repo.has_pages===false &&
      repo.permissions?.pull===true && repo.permissions.push===true && ['main','master'].includes(repo.default_branch))
    const identity=repo.id+'@'+repo.default_branch
    verify(!account || account===identity)
    verify(!localStorage.getItem(pin) || localStorage.getItem(pin)===identity)
    const entry=await listing(repo.default_branch,signal)
    verify(!localStorage.getItem(pin) || localStorage.getItem(pin)===identity)
    if (!account) {
      localStorage.setItem(pin,identity)
      account=identity
    }
    lastCheck=Date.now()
    return {entry,branch:repo.default_branch}
  }
  async function listing(branch,signal) {
    const entries=await request(api+'/contents?ref='+branch,signal)
    verify(Array.isArray(entries) && entries.length<1000 && entries.some(e=>e.name==='README.md') &&
      entries.every(e=>e.type==='file' && (e.name==='README.md' || /^[a-f0-9]{64}\.json$/.test(e.name))))
    const entry=entries.find(e=>e.name===file)
    if (entry) verify(/^[a-f0-9]{40}$/.test(entry.sha))
    return entry
  }
  // An unchanged directory SHA is only a hint for an idle poll. A change,
  // explicit retry or write always goes through the full identity checks.
  async function unchanged(sha,signal) {
    if (!sha || !account || Date.now()-lastCheck>=60000 || localStorage.getItem(pin)!==account) return false
    const entry=await listing(account.split('@')[1],signal)
    return entry?.sha===sha
  }
  async function read(signal) {
    const {entry,branch}=await check(signal)
    if (!entry) return {revision:0,account}
    if (entry.size>limit) throw failure(413)
    const blob=await request(api+path+'?ref='+branch,signal)
    if (blob.sha!==entry.sha) throw failure(409)
    verify(blob.type==='file' && blob.path===file && blob.encoding==='base64' && blob.size<=limit)
    const bytes=atob(blob.content)
    verify(bytes.length===blob.size && await digest('blob '+bytes.length+'\0'+bytes,'SHA-1')===blob.sha)
    const data=JSON.parse(bytes)
    verify(data.version===1 && Number.isSafeInteger(data.revision) && data.revision>0 &&
      /^[a-f0-9-]{36}$/.test(data.operation) && typeof data.envelope==='string' && data.envelope.split('.').length===3)
    return {account,sha:blob.sha,revision:data.revision,operation:data.operation,envelope:data.envelope}
  }
  async function write({revision,operation,envelope,sha},signal) {
    verify(Number.isSafeInteger(revision+1) && revision>=0 && /^[a-f0-9-]{36}$/.test(operation) &&
      /^[A-Za-z0-9+/]{22}==\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+=*$/.test(envelope))
    const bytes=JSON.stringify({version:1,revision:revision+1,operation,envelope})
    if (bytes.length>limit) throw failure(413)
    const {entry,branch}=await check(signal)
    if (entry?.sha!==sha || Boolean(revision)!==Boolean(sha)) throw failure(409)
    let saved
    try {
      saved=await request(api+path,signal,{message:'Update snapshot',content:btoa(bytes),branch,...(sha && {sha})})
    } catch (error) {
      // A simultaneous create can return 422 instead of 409.
      if (error.status===422 && !sha && (await check(signal)).entry) throw failure(409)
      throw error
    }
    const after=await read(signal)
    if (!after.sha || after.sha!==saved.content?.sha || after.envelope!==envelope) throw failure(409)
    return after
  }
  return {read,write,unchanged,resume,clear(){token=''}}
}

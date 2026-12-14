// CLI manuel. Aucun import de transport de livraison, aucun planificateur.
import {readFileSync,writeFileSync,lstatSync,realpathSync,existsSync,mkdirSync,rmdirSync,renameSync,unlinkSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import scope from './scope72.json' with {type:'json'}
import {permit} from './bulletins.mjs'
import {sha,iso} from './indexes72.mjs'
import {init,passage,guard,frame,report} from './pilot72.mjs'

const fingerprint=sha(['scope72.json','bulletins.mjs','pilot72.mjs','indexes72.mjs','run72.mjs','discovery.mjs','simulation.mjs','documents.mjs',
  '../radar-lot2/qualifier.mjs','../../src/pages/editorial-radar/selection.js'].map(x=>readFileSync(new URL(x,import.meta.url),'utf8')).join('\0'))
const repo=realpathSync(fileURLToPath(new URL('../..',import.meta.url)))
const [command,dir,approval]=process.argv.slice(2)
const live=['start','resume','tick'].includes(command)
function authorizedPlan(roster){
  for(const key of ['cop','amf'])permit(scope,roster,key,scope.sources?.[key]?.[2])
}
if(command==='check'||live)authorizedPlan(scope.live)
const info={fingerprint,live:scope.live,excludedCritical:scope.critical.filter(k=>!scope.live.includes(k)),budget:scope.budget}
if(command==='check'){
  console.log(JSON.stringify(info))
  process.exit(0)
}
if(!['start','resume','tick','stop','status','summary','mobile'].includes(command)||!dir||
   live&&(process.env.CI||process.env.GITHUB_ACTIONS||approval!=='APPROUVE-'+fingerprint))
  throw Error('Commande, environnement ou autorisation refusés')
process.umask(0o077)
const path=k=>join(dir,k)
function privateDir(){
  const st=lstatSync(dir)
  if(dir!==join(homedir(),'.epargnant-72-v1')||resolve(dir)!==dir||realpathSync(dir)!==dir||dir===repo||dir.startsWith(repo+'/')||
    !st.isDirectory()||st.uid!==process.getuid()||(st.mode&511)!==448)throw Error('Isolation perdue')
  let size=0
  for(const name of readdirSync(dir)){
    const f=lstatSync(path(name))
    if(f.isSymbolicLink()||f.nlink!==1&&name!=='lock'||f.uid!==process.getuid()||(f.mode&63)||
      !/^(?:lock|STOP|state|ledger|mobile.json|tmp)$/.test(name))throw Error('Stockage non privé')
    size+=f.size
  }
  return size
}
function write(name,obj){
  const body=JSON.stringify(obj)
  if(privateDir()+Buffer.byteLength(body)>scope.budget.privateBytes)throw Error('Budget disque')
  writeFileSync(path('tmp'),body,{mode:0o600,flush:true,flag:'wx'})
  renameSync(path('tmp'),path(name))
}
const read=k=>JSON.parse(readFileSync(path(k)))
privateDir()
if(command==='stop'){
  writeFileSync(path('STOP'),'stop',{mode:0o600})
  process.exit(0)
}
mkdirSync(path('lock'),{mode:0o700})
try{
  if(command==='start'){
    if(readdirSync(dir).length!==1)throw Error('Dossier déjà utilisé')
    const s=init(Date.now())
    write('ledger',s.ledger)
    write('state',{fingerprint,...s})
  }
  const s=read('state')
  if(s.fingerprint!==fingerprint)throw Error('Configuration différente')
  s.ledger=read('ledger')
  if(live){
    authorizedPlan(s.roster)
    if(s.period!==21600000||!Number.isSafeInteger(s.start)||s.end!==s.start+72*3600000||
       !Number.isSafeInteger(s.ledger.used)||s.ledger.used<0||s.ledger.used>=scope.budget.requests||
       s.q.pending.length)throw Error('Plan ou budget invalide')
  }
  const now=Date.now()
  const stopped=()=>existsSync(path('STOP'))
  const status=()=>({start:iso(s.start),end:iso(s.end),stopped:stopped(),expired:Date.now()>=s.end,
    used:s.ledger.used,completed:s.passes.length,reserved:s.ledger.slots.length,remaining:s.q.pending.length})
  if(command==='summary')console.log(JSON.stringify({...status(),windows:report(s,now)},null,2))
  else if(command==='mobile')write('mobile.json',{schema:'radar-lab/1',frames:[frame(s,now)]})
  else if(live){
    if(command==='resume'){
      if(now>=s.end||now<s.ledger.last||!stopped())throw Error('Reprise refusée')
      unlinkSync(path('STOP'))
    }
    const controller=new AbortController(),signal=controller.signal
    function check(){
      if(stopped()||signal.aborted||privateDir()>scope.budget.privateBytes)throw Error('Arrêt')
    }
    const timer=setInterval(()=>{
      try{guard(s,io)}catch{controller.abort()}
    },100)
    const authorize=(k,url)=>permit(scope,s.roster,k,url)
    const io={check,authorize,clock:Date.now,save:data=>write('ledger',data),wait:ms=>delay(ms,null,{signal}),
      async read(source,url,headers){
        authorize(source,url)
        const remaining=s.end-guard(s,io)
        const abort=AbortSignal.any([signal,AbortSignal.timeout(Math.min(remaining,12000))])
        const r=await fetch(url,{headers,signal:abort,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
        const chunks=[]
        let size=0
        if(r.body)for await(const chunk of r.body){
          guard(s,io)
          if((size+=chunk.length)>scope.budget.responseBytes)throw Error('Volume')
          chunks.push(chunk)
        }
        const get=k=>r.headers.get(k)
        return {status:r.status,body:Buffer.concat(chunks).toString(),etag:get('etag'),modified:get('last-modified'),
          after:get('retry-after'),age:get('age')}
      }}
    try{
      await passage(s,io)
      guard(s,io)
      write('state',s)
      write('mobile.json',{schema:'radar-lab/1',frames:[frame(s,Date.now())]})
    }finally{clearInterval(timer)}
  }
  if(command!=='summary')console.log(status())
}finally{rmdirSync(path('lock'))}

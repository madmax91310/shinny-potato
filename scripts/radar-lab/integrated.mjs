import {mkdirSync,readFileSync,writeFileSync,renameSync,rmdirSync,existsSync} from 'node:fs'
import {join,resolve,relative} from 'node:path'
import {fakeTransport} from '../lib/radar-access.mjs'
import {start,processPass,report} from './pipeline.mjs'
import {createHash} from 'node:crypto'
import {coverage} from './coverage.mjs'
import {cases,tick} from './scenario.mjs'

const deny=fakeTransport()
globalThis.fetch=globalThis.Notification=deny.send
const [dir,mode='replay',snapshot]=process.argv.slice(2)
if(!dir||!relative(process.cwd(),resolve(dir)).startsWith('../')||!['replay','stop','resume','accelerate','snapshot'].includes(mode)||Boolean(snapshot)!==(mode==='snapshot'))
  throw Error('Usage : integrated.mjs dossier-privé-hors-dépôt replay|stop|resume|accelerate|snapshot fichier')
const raw=snapshot?readFileSync(snapshot):null
const input=raw?JSON.parse(raw):null
if(raw&&(input?.schema!=='offline/1'||!Array.isArray(input.plan)||!input.plan.length||
  !Array.isArray(input.passes)||input.passes.some(p=>p.command!=='simulation')))
  throw Error('Seul un instantané hors ligne avec plan est admis')
const fingerprint=raw?createHash('sha256').update(raw).digest('hex'):null
const root=join(dir,raw?'instantane':mode==='replay'?'reconstruction':'synthetique')
mkdirSync(root,{recursive:true,mode:0o700})
const lock=join(root,'writing'),file=join(root,'checkpoint.json')
function save(path,data){
  writeFileSync(path+'.new',JSON.stringify(data,null,2),{mode:0o600})
  renameSync(path+'.new',path)
}
mkdirSync(lock)
try{
  const replay=mode==='replay'
  if(mode==='resume'&&!existsSync(file))throw Error('Sauvegarde manquante')
  let run=existsSync(file)?JSON.parse(readFileSync(file)):start(raw?input.plan[0].now:replay?cases[0].now:tick(0).now)
  if(raw){
    if(existsSync(file)&&run.fingerprint!==fingerprint)throw Error('Instantané modifié, nouvelle expérience requise')
    run.fingerprint=fingerprint
    coverage(input.plan,run)
  }
  if(mode==='stop'){
    run=processPass(run,{command:'stop'})
    save(file,run)
  }else if(!run.state.stopped||mode==='resume'||!existsSync(file)){
    const entries=raw?input.passes:replay?cases:Array.from({length:43},(_,i)=>tick(i))
    for(const input of entries.slice(run.mobile.length)){
      run=processPass(run,input)
      save(file,run)
    }
  }
  const model=report(run)
  if(raw||!replay){
    const plan=input?.plan??Array.from({length:42},(_,i)=>{
      const {now}=tick(i)
      return {now,until:new Date(Date.parse(now)+1800000).toISOString(),source:'status'}
    })
    model.planned=coverage(plan,run)
  }
  save(join(root,'mobile.json'),model)
  console.log({mode,frames:run.mobile.length,ended:!!run.state.ended,stopped:run.state.stopped,attempts:deny.attempts.length})
}finally{rmdirSync(lock)}

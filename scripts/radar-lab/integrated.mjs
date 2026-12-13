import {mkdirSync,readFileSync,writeFileSync,renameSync,rmdirSync,existsSync} from 'node:fs'
import {join,resolve,relative} from 'node:path'
import {fakeTransport} from '../lib/radar-access.mjs'
import {start,processPass,report} from './pipeline.mjs'
import {cases,tick} from './scenario.mjs'

const deny=fakeTransport()
globalThis.fetch=globalThis.Notification=deny.send
const [dir,mode='replay']=process.argv.slice(2)
if(!dir||!relative(process.cwd(),resolve(dir)).startsWith('../')||!['replay','stop','resume','accelerate'].includes(mode))
  throw Error('Usage : integrated.mjs dossier-privé-hors-dépôt replay|stop|resume|accelerate')
const root=join(dir,mode==='replay'?'reconstruction':'synthetique')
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
  let run=existsSync(file)?JSON.parse(readFileSync(file)):start(replay?cases[0].now:tick(0).now)
  if(mode==='stop'){
    run=processPass(run,{command:'stop'})
    save(file,run)
  }else if(!run.state.stopped||mode==='resume'||!existsSync(file)){
    const entries=replay?cases:Array.from({length:43},(_,i)=>tick(i))
    for(const input of entries.slice(run.mobile.length)){
      run=processPass(run,input)
      save(file,run)
    }
  }
  save(join(root,'mobile.json'),report(run))
  console.log({mode,frames:run.mobile.length,ended:!!run.state.ended,stopped:run.state.stopped,attempts:deny.attempts.length})
}finally{rmdirSync(lock)}

import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {experiment,step,weekly} from './simulation.mjs'

// Une entrée locale par passage. Aucun service ni identifiant. État privé dédié.
const [directory,input]=process.argv.slice(2)
if(!directory||!input||process.env.GITHUB_ACTIONS)throw Error('Usage local : local.mjs dossier-expérience fichier.json')
const event=JSON.parse(readFileSync(input,'utf8'))
if(!['synthetic','historical','future'].includes(event.kind))throw Error('Origine requise')
const root=join(directory,'radar-experiment-'+event.kind)
mkdirSync(root,{recursive:true,mode:0o700})
const file=join(root,'checkpoint.json'),lock=join(root,'writing')
mkdirSync(lock)
try{
  const prev=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):experiment(event.now)
  const next=step(prev,event)
  writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600})
  renameSync(file+'.tmp',file)
  console.log(JSON.stringify({stopped:next.stopped,weeks:weekly(next,event.references,event.reviews)},null,2))
} finally {rmdirSync(lock)}

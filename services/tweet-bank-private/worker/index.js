import { vaultApi } from './vault.js'
import { vaultPage } from './shell.js'
import CATALOG from './catalog.js'
import PAGE from './page.js'
import * as Discovery from './discovery.js'
const CATEGORIES = ['Storytelling','Bilan patrimoine','Guide ETF','Pédagogie','Engagement & débat','Actu & humour','Simulation & chiffres','Fiches pratiques','Histoires de marché','hey grok']
const FORMATS = ['Preuve vendredi soir','Bilan de la semaine','Explication pédagogique']
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const validDate = x => x === '' || (typeof x==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x)
// Bound bytes while reading: Content-Length may be absent or untrusted.
async function readJsonBody(request, limit) {
 const fail=(status,message)=>Object.assign(new Error(message),{status})
 if(Number(request.headers.get('Content-Length'))>limit) {
  void request.body?.cancel().catch(()=>{})
  return {error:json({error:'Requête trop volumineuse.'},413)}
 }
 const reader=request.body?.getReader()
 if(!reader)return {error:json({error:'Contenu invalide.'},400)}
 let timer, size=0, text=''
 const decoder=new TextDecoder('utf-8',{fatal:true})
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail(408,'Lecture interrompue. Réessaie la sauvegarde.')),10000)})
 try {
  while(true) {
   const {done,value}=await Promise.race([reader.read(),deadline])
   if(done)break
   size+=value.byteLength
   if(size>limit)throw fail(413,'Requête trop volumineuse.')
   text+=decoder.decode(value,{stream:true})
  }
  text+=decoder.decode()
  return {value:JSON.parse(text)}
 }catch(error){
  // A stalled or hostile source must not delay the error response during cleanup.
  void reader.cancel().catch(()=>{})
  return {error:json({error:error.status?error.message:'Contenu invalide.'},error.status||400)}
 }finally{clearTimeout(timer);reader.releaseLock()}
}
export async function api(request, env, user) {
 if(!user) return json({error:'Connexion requise.'},401)
 if(!env.DB) return json({error:'La sauvegarde est momentanément indisponible.'},503)
 const url = new URL(request.url)
 if(request.method==='GET') {
  const rows=await env.DB.prepare('SELECT * FROM tweets WHERE owner = ? ORDER BY updated_at DESC, id').bind(user).all()
  return json({tweets:rows.results.map(r=>({...r,formats:JSON.parse(r.formats)}))})
 }
 if(!['PUT','DELETE'].includes(request.method))return json({error:'Méthode refusée.'},405)
 if(request.headers.get('Origin')!==url.origin || !request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Requête refusée.'},403)
 const parsed=await readJsonBody(request,100000);if(parsed.error)return parsed.error
 const b=parsed.value
 if(!b || typeof b!=='object' || !/^[a-f0-9-]{36}$/.test(b.id??'') || !Number.isSafeInteger(b.version) || b.version<0)return json({error:'Identifiant ou version invalide.'},400)
 if(request.method==='DELETE') {
  const row=await env.DB.prepare('DELETE FROM tweets WHERE owner = ? AND id = ? AND version = ? RETURNING id').bind(user,b.id,b.version).first()
  return row?json({deleted:true}):json({error:'Ce tweet a changé sur un autre appareil. Recharge la liste avant de supprimer.'},409)
 }
 if(typeof b.text!=='string'||!b.text.trim()||b.text.length>32000||!CATEGORIES.includes(b.category)||!Array.isArray(b.formats)||b.formats.some(f=>!FORMATS.includes(f))||!validDate(b.last_published??''))return json({error:'Vérifie le texte, la catégorie, le format et la date.'},400)
 const now=new Date().toISOString()
 const row=await env.DB.prepare(`INSERT INTO tweets (owner,id,text,category,formats,last_published,created_at,updated_at,version)
 SELECT ?,?,?,?,?,?,?,?,1 WHERE ? = 0
 ON CONFLICT(owner,id) DO NOTHING RETURNING *`).bind(user,b.id,b.text,b.category,JSON.stringify([...new Set(b.formats)]),b.last_published??'',now,now,b.version).first()
 let saved=row
 if(!saved && b.version>0) saved=await env.DB.prepare('UPDATE tweets SET text=?,category=?,formats=?,last_published=?,updated_at=?,version=version+1 WHERE owner=? AND id=? AND version=? RETURNING *').bind(b.text,b.category,JSON.stringify([...new Set(b.formats)]),b.last_published??'',now,user,b.id,b.version).first()
 return saved?json({tweet:{...saved,formats:JSON.parse(saved.formats)}}):json({error:'Ce tweet a changé sur un autre appareil. Ton texte reste dans le formulaire : copie-le avant de recharger la liste.'},409)
}
const archiveIds = new Set(CATALOG.tweets.map(t=>t.id))
// A manual, owner-bound backup. D1 batch executes all statements in one
// transaction; a conflicting upsert violates NOT NULL and rolls back the batch.
const BACKUP_LIMIT = 1024 * 1024
const uuid = id => typeof id==='string' && /^[a-f0-9-]{36}$/.test(id)
const timestamp = x => typeof x==='string' && Number.isFinite(Date.parse(x)) && new Date(x).toISOString()===x
const exactKeys = (row,keys) => row && typeof row==='object' && !Array.isArray(row) && Object.keys(row).every(k=>keys.includes(k))
export async function backupApi(request,env,user) {
 if(!user)return json({error:'Connexion requise.'},401)
 if(!env.DB)return json({error:'Sauvegarde indisponible.'},503)
 if(request.method==='GET') {
  const [own,prefs]=await env.DB.batch([
   env.DB.prepare('SELECT * FROM tweets WHERE owner=? ORDER BY id').bind(user),
   env.DB.prepare('SELECT * FROM tweet_preferences WHERE owner=? ORDER BY tweet_id').bind(user),
  ])
  const backup={version:3,owner:user,exportedAt:new Date().toISOString(),tweets:own.results.map(r=>({...r,formats:JSON.parse(r.formats)})),preferences:prefs.results}
  if(new TextEncoder().encode(JSON.stringify(backup)).byteLength>BACKUP_LIMIT)return json({error:'La sauvegarde dépasse la limite de 1 Mio. Conserve ton export complet ; aucune donnée modifiée.'},413)
  return json(backup)
 }
 if(request.method!=='POST')return json({error:'Méthode refusée.'},405)
 if(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Requête refusée.'},403)
 const parsed=await readJsonBody(request,BACKUP_LIMIT);if(parsed.error)return parsed.error
 const b=parsed.value
 if(!exactKeys(b,['version','owner','exportedAt','tweets','preferences'])||![2,3].includes(b.version)||!timestamp(b.exportedAt)||!Array.isArray(b.tweets)||!Array.isArray(b.preferences)||b.tweets.length+b.preferences.length>10000)return json({error:'Sauvegarde invalide ou version non prise en charge. Aucune donnée modifiée.'},400)
 if((b.version===3&&b.owner!==user)||(b.owner!==undefined&&b.owner!==user)||[...b.tweets,...b.preferences].some(r=>r?.owner!==user))return json({error:'Cette sauvegarde appartient à un autre compte ou mélange des propriétaires. Aucune donnée modifiée.'},403)
 const tweetsValid=b.tweets.every(r=>exactKeys(r,['owner','id','text','category','formats','last_published','created_at','updated_at','version'])&&uuid(r.id)&&typeof r.text==='string'&&r.text.trim()&&r.text.length<=32000&&CATEGORIES.includes(r.category)&&Array.isArray(r.formats)&&r.formats.every(f=>FORMATS.includes(f))&&new Set(r.formats).size===r.formats.length&&validDate(r.last_published)&&timestamp(r.created_at)&&timestamp(r.updated_at)&&Number.isSafeInteger(r.version)&&r.version>0)
 const prefsValid=b.preferences.every(r=>exactKeys(r,['owner','tweet_id','favorite','last_published','version','updated_at'])&&typeof r.tweet_id==='string'&&(uuid(r.tweet_id)||(r.tweet_id.startsWith('archive:')&&r.tweet_id.length<=256))&&[0,1].includes(r.favorite)&&validDate(r.last_published)&&timestamp(r.updated_at)&&Number.isSafeInteger(r.version)&&r.version>0)
 if(!tweetsValid||!prefsValid||new Set(b.tweets.map(r=>r.id)).size!==b.tweets.length||new Set(b.preferences.map(r=>r.tweet_id)).size!==b.preferences.length)return json({error:'Sauvegarde incohérente. Aucune donnée modifiée.'},400)
 const field = key => `json_extract(item.value,'$.${key}')`
 const tweetFields=['text','category','formats','last_published','created_at','updated_at','version']
 const prefFields=['favorite','last_published','version','updated_at']
 try {
  await env.DB.batch([
   env.DB.prepare(`INSERT INTO tweets(owner,id,${tweetFields.join(',')}) SELECT ?,${['id',...tweetFields].map(field).join(',')} FROM json_each(?) AS item WHERE true
    ON CONFLICT(owner,id) DO UPDATE SET id=CASE WHEN ${tweetFields.map(k=>`tweets.${k}=excluded.${k}`).join(' AND ')} THEN excluded.id ELSE NULL END`).bind(user,JSON.stringify(b.tweets)),
   // Preferences of deleted personal versions remain useful history, just like
   // archive IDs absent from today's catalogue. Preserve them without a lookup.
   env.DB.prepare(`INSERT INTO tweet_preferences(owner,tweet_id,${prefFields.join(',')}) SELECT ?,${['tweet_id',...prefFields].map(field).join(',')} FROM json_each(?) AS item WHERE true
    ON CONFLICT(owner,tweet_id) DO UPDATE SET tweet_id=CASE WHEN ${prefFields.map(k=>`tweet_preferences.${k}=excluded.${k}`).join(' AND ')} THEN excluded.tweet_id ELSE NULL END`).bind(user,JSON.stringify(b.preferences)),
  ])
 }catch(error){
  if(/NOT NULL constraint failed/.test([error.message,error.cause?.message].join(' ')))return json({error:'Restauration refusée : un élément a changé. Aucune donnée modifiée. Conserve les deux sauvegardes pour les comparer.'},409)
  throw error
 }
 return json({restored:true})
}
const discoveryCode = 'export const THEMES = {'+Object.entries(Discovery.THEMES).map(([k,v])=>JSON.stringify(k)+':'+v.toString()).join(',')+'};\n'+Object.entries(Discovery).filter(([,v])=>typeof v==='function').map(([k,v])=>'export '+v.toString()).join('\n')
export async function preferencesApi(request,env,user) {
 if(!user)return json({error:'Connexion requise.'},401)
 if(!env.DB)return json({error:'Sauvegarde indisponible.'},503)
 if(request.method==='GET') {
  const rows=await env.DB.prepare('SELECT * FROM tweet_preferences WHERE owner = ?').bind(user).all()
  return json({preferences:rows.results})
 }
 if(request.method!=='PUT')return json({error:'Méthode refusée.'},405)
 if(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Requête refusée.'},403)
 const parsed=await readJsonBody(request,4000);if(parsed.error)return parsed.error
 const b=parsed.value
 if(typeof b?.id==='string'&&b.id.startsWith('archive:')&&!archiveIds.has(b.id))await catalogResponse(env)
 if(!b||typeof b.id!=='string'||!(archiveIds.has(b.id)||/^[a-f0-9-]{36}$/.test(b.id))||typeof b.favorite!=='boolean'||!validDate(b.last_published)||!Number.isSafeInteger(b.version)||b.version<0)return json({error:'Préférences invalides.'},400)
 if(!archiveIds.has(b.id)&&!await env.DB.prepare('SELECT id FROM tweets WHERE owner=? AND id=?').bind(user,b.id).first())return json({error:'Tweet introuvable.'},404)
 const now=new Date().toISOString()
 let row=await env.DB.prepare('INSERT INTO tweet_preferences(owner,tweet_id,favorite,last_published,version,updated_at) SELECT ?,?,?,?,?,? WHERE ?=0 ON CONFLICT(owner,tweet_id) DO NOTHING RETURNING *').bind(user,b.id,b.favorite?1:0,b.last_published,1,now,b.version).first()
 if(!row&&b.version>0)row=await env.DB.prepare('UPDATE tweet_preferences SET favorite=?,last_published=?,version=version+1,updated_at=? WHERE owner=? AND tweet_id=? AND version=? RETURNING *').bind(b.favorite?1:0,b.last_published,now,user,b.id,b.version).first()
 return row?json({preference:row}):json({error:'Ces préférences ont changé sur un autre appareil. Actualise avant de réessayer.'},409)
}
async function catalogResponse(env) {
 try{
  const response=await (env.CATALOG_FETCH||fetch)('https://madmax91310.github.io/shinny-potato/data/tweet-bank-catalog.json',{signal:AbortSignal.timeout(7000)})
  if(!response.ok)throw Error('catalog')
  const data=await response.json()
  if(data.version!==1||!Array.isArray(data.tweets)||!data.tweets.length||new Set(data.tweets.map(t=>t.id)).size!==data.tweets.length||data.tweets.some(t=>!String(t.id).startsWith('archive:')||typeof t.text!=='string'||!t.review))throw Error('catalog')
  // Keep the snapshot's known IDs admissible and admit newly published archive IDs.
  data.tweets.forEach(t=>archiveIds.add(t.id))
  return json({...data,catalogSource:'published'})
 }catch{return json({...CATALOG,catalogSource:'snapshot'})}
}

export default {async fetch(request,env){
 const user=request.headers.get('oai-authenticated-user-id')
 const path=new URL(request.url).pathname
 try{
  if(path==='/api/vault')return await vaultApi(request,env,user,json,readJsonBody)
  if(['/vault','/vault.js','/vault.css'].includes(path))return vaultPage(path,user)
  if(path==='/api/tweets')return await api(request,env,user)
  if(path==='/api/preferences')return await preferencesApi(request,env,user)
  if(path==='/api/backup')return await backupApi(request,env,user)
  if(path==='/api/catalog'){if(!user)return json({error:'Connexion requise.'},401);return await catalogResponse(env)}
  if(path==='/discovery.js'){if(!user)return json({error:'Connexion requise.'},401);return new Response(discoveryCode,{headers:{'Content-Type':'text/javascript','Cache-Control':'no-store'}})}
  if(path!=='/')return new Response('Introuvable',{status:404})
  if(!user)return new Response('Connexion requise. <a href="/signin-with-chatgpt?returnTo=%2F" target="_top">Se connecter avec ChatGPT</a>',{status:401,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
  const nonce=crypto.randomUUID().replaceAll('-','')
  return new Response(PAGE.replaceAll('__NONCE__',nonce).replace('__CATEGORIES__',JSON.stringify(CATEGORIES)).replace('__FORMATS__',JSON.stringify(FORMATS)),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':`default-src 'self'; img-src 'self' https://madmax91310.github.io; script-src 'self' 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`}})
 }catch{return json({error:'Le service est momentanément indisponible. Ton texte reste dans le formulaire.'},503)}
}}

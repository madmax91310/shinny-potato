import {createHash} from 'node:crypto'
import scope from './scope72.json' with {type:'json'}
import {incidents,newsroom,boursoDay} from './discovery.mjs'
import {extract} from './documents.mjs'

export const sha=s=>createHash('sha256').update(s).digest('hex')
export const iso=n=>new Date(n).toISOString()
const clean=s=>s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const paths={
  direct:/^\/actualites\//, dila:/^\/particuliers\/actualites\/A\d+$/,
  bourso:/^\/fr\/espace-presse\/communiques-de-presse\/[^/]+\/?$/,
  revolut:/^\/fr-FR\/news\/[\w-]+\/$/,ecb:/^\/press\/.+\.en\.html$/
}
export function link(source,path){
  const base=new URL(scope.sources[source][2])
  const u=new URL(path,base)
  if(u.origin!==base.origin||u.username||u.password||!paths[source]?.test(u.pathname)||/%|;/.test(u.pathname))
    throw Error('Chemin non admis')
  return u.origin+u.pathname
}
function date(value,dayOnly=false){
  if(!value)return null
  if(/^\d{4}-\d\d-\d\d/.test(value)){
    const d=value.slice(0,10)
    if(!Number.isFinite(Date.parse(d))||!iso(d).startsWith(d))throw Error('Date impossible')
    if(dayOnly||value===d)return d
  }
  return /(?:Z|GMT|[+-]\d\d:?\d\d)$/.test(value)&&Number.isFinite(Date.parse(value))?iso(value):null
}
export function index(source,body){
  let rows
  if(source==='status')return incidents(body).map(event=>({event,url:event.url,id:event.fact,revision:sha(JSON.stringify(event))}))
  if(source==='revolut')rows=newsroom(body)
  else if(source==='bourso'&&body.includes('</urlset>'))
    rows=Array.from(body.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]).filter(x=>x.includes('/fr/espace-presse/communiques-de-presse/')).map(url=>({url}))
  else {
    const items=[...body.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)]
    if(!body.includes('</rss>')||items.length!==body.match(/<item\b/g)?.length)throw Error('RSS incomplet')
    rows=items.map(([,item])=>{
      const url=item.match(/<link>([^<]+)<\/link>/)?.[1]
      if(!url)throw Error('Lien absent')
      const id=item.match(/<guid[^>]*>([^<]+)</)?.[1]?.replace(/_\d{4}-\d\d-\d\d$/,'')
      const stamp=date(item.match(/<(?:pubDate|dc:date)\b[^>]*>([^<]+)/)?.[1],source==='dila')
      return {id,url,stamp,revision:sha(item)}
    })
  }
  // Le RSS particuliers contient aussi des liens Entreprendre hors périmètre.
  if(source==='dila')rows=rows.filter(r=>new URL(r.url,scope.sources.dila[2]).hostname!=='entreprendre.service-public.gouv.fr')
  if(!rows.length)throw Error('Index vide ou inconnu')
  return rows.map(r=>{
    const url=link(source,r.url)
    return {...r,url,id:r.id||url,revision:r.revision??sha(url)}
  })
}

export function documentClaim(row,body,now){
  const {source,event,url,stamp,discovered,started,queued}=row
  if(event)return extract(row,null,now)
  const html=body.match(/<(article|main)\b[^>]*>([\s\S]+?)<\/\1>/i)?.[2]
  const title=clean(html?.match(/<h1\b[^>]*>([\s\S]+?)<\/h1>/i)?.[1]??
    body.match(/property="og:title" content="([^"]+)"/)?.[1]??'')
  if(!html||!title||clean(html).length<=title.length)throw Error('Article incomplet')
  const text=clean(html).slice(0,3000)
  const detail=text.slice(text.indexOf(title)+title.length).match(/[^.!?]{0,80}(?:frais|taux|tarif|PEA|éligibilit)[^!?]{0,90}/i)?.[0]?.trim()
  const proof=detail?title+' — '+detail:title
  const dates=key=>[...new Set(Array.from(body.matchAll(new RegExp('"'+key+'"\\s*:\\s*"([^"]+)"','g')),m=>date(m[1],source==='dila')))]
  const published=dates('datePublished'), modified=dates('dateModified')
  const original=source==='bourso'?boursoDay(body).published:published[0]
  const listed=source==='dila'?modified[0]??original:original
  const conflict=published.length>1||modified.length>1||!!(stamp&&listed&&stamp!==listed)||
    !!(modified[0]&&original&&modified[0]<original)
  const when=source==='dila'?original:original??stamp
  const fr=/\b(?:PEA|LDDS|LEP|France|français|livret A)\b/i.test(text)||source==='dila'
  const product=title.match(/\b(?:livret A|LDDS|LEP|PEA|ETF|compte courant|crédit immobilier|pensions? de retraite|carte bancaire|taux directeurs?)\b/i)?.[0]
  const terms=title.match(/\b(?:taux|frais|tarifs?|lance|ouvre|ouverture|accessible|étend|réduit|baisse|hausse|paiements?|éligible|supprime)\b/i)?.[0]
  const price=title.match(/\d+(?:[.,]\d+)?\s*[%€]/)?.[0]
  const relevant=!!(product&&terms&&!/promotion|offert|concours|récompens|pourrait|projet|\?/i.test(title))
  const major=relevant&&!!(price||/PEA/i.test(product)&&/lance|ouvre|étend|accessible/i.test(terms))
  const family=/ETF|PEA|frais|taux|livret|LDDS|LEP/i.test(title)?'investment':/retraite/i.test(title)?'education':'bank'
  const precise=when?.includes('T')
  const actor=scope.sources[source][0]
  const angle=price?'Comparer avec le tarif ou taux précédent et vérifier la date d’effet.':
    'Qui est concerné et quelles conditions faut-il vérifier avant de décider ?'
  return {source,actor,url,discovered,queued,started,finished:now,detected:now,
    fact:JSON.stringify([source,row.id]),material:sha(proof.toLowerCase().replace(/\s/g,'')),
    stage:'announcement',change:proof.slice(0,220),family,published:when??null,modified:modified[0]??null,
    conflict,extract:proof,hash:sha(proof),primary:true,france:fr||null,etf:/ETF/i.test(title),
    audience:product?'Public concerné par '+product:'Périmètre à vérifier',
    impact:price?'Valeur annoncée dans le titre · '+price:'Vérifier la portée de l’annonce dans le document.',
    block:!relevant?'pending':null,newFact:true,substantial:major,
    costOfWaiting:major?'Expliquer les nouvelles conditions dès leur annonce.':null,
    todayReason:'Préciser le changement annoncé aujourd’hui.',angle,
    deadline:precise?iso(Date.parse(when)+scope.minutes[family]*60000):null}
}

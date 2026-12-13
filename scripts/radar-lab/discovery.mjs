// Adaptateurs hors ligne. Les métadonnées d'une liste ne prouvent pas le fond.
export const sources = {
  direct:'https://groupe.boursedirect.fr/feed',
  second:'https://groupe.boursedirect.fr/feed?paged=2',
  status:'https://www.revolut.com/fr-FR/system-status/',
  ecb:'https://www.ecb.europa.eu/rss/press.html'
}
function canonical(link) {
  const url = new URL(link)
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Lien non autorisé')
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key)
  url.searchParams.sort()
  return url.href
}
export function listing(source,xml) {
  if (!['direct','second','ecb'].includes(source) || !/<\/rss>/.test(xml)) throw Error('Flux incomplet')
  const rows = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([,item])=>{
    const url = canonical(item.match(/<link>([^<]+)<\/link>/)?.[1]?.replaceAll('&amp;','&'))
    if (new URL(url).origin !== new URL(sources[source]).origin) throw Error('Origine inattendue')
    const stamp = item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]
    return {source:source==='second'?'direct':source,url,
      published: / (GMT|[+-]\d{4})$/.test(stamp) && Number.isFinite(Date.parse(stamp)) ? new Date(stamp).toISOString():null}
  })
  if (!rows.length || rows.length!==xml.match(/<item>/g)?.length) throw Error('Liste incomplète')
  return rows
}
export function discover(pages,known=[]) {
  const seen = new Set(known.map(canonical))
  const fresh = []
  for (const row of pages.flat()) if (!seen.has(row.url)) {
    seen.add(row.url)
    fresh.push(row)
  }
  return fresh
}
export function incidents(html) {
  const data = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1])
  const services = data.props.pageProps.widgetData['system-status-widget']
  if (!services?.some(s=>s.key==='CARD_PAYMENTS')) throw Error('Couverture inconnue')
  return services.flatMap(({key,events})=>events.filter(e=>e.type==='Incident').flatMap(e=>{
    if (!key||!Array.isArray(e.affectedCountries)||!Number.isSafeInteger(e.identifiedAt)) throw Error('Incident incomplet')
    if (!e.affectedCountries.includes('FR')) return []
    const stamp=value=>Number.isSafeInteger(value)&&value>=0?new Date(value).toISOString():null
    // Seul RESOLVED a été observé. ACTIVE et les horodatages optionnels
    // relèvent du contrat synthétique, jamais d'une inférence à partir du texte.
    const active=e.status==='ACTIVE' && e.synthetic===true && stamp(e.publishedAt)
    return [{service:key,updated:stamp(e.updatedAt),fact:'Revolut/'+key+'/'+e.identifiedAt,identified:new Date(e.identifiedAt).toISOString(),
      start:stamp(e.startedAt),published:stamp(e.publishedAt),resolvedAt:stamp(e.resolvedAt),url:sources.status,
      stage:e.status==='RESOLVED'||stamp(e.resolvedAt)?'resolved':active?'active':'unknown'}] // Un statut inconnu ne confirme jamais une panne.
  }))
}

// Ordre FIFO dans chaque classe, un créneau sur trois réservé. Checkpoint JSON.
export function queue() {
  return {pending:[],seen:[],turn:0,backoff:{},overflow:0}
}
export function enqueue(q,rows,now) {
  const seen=new Set(q.seen)
  const rejected=[]
  for (const row of rows) {
    const url=canonical(row.url), key=JSON.stringify([url,row.revision??null])
    if (seen.has(key)) continue
    if (q.pending.length>=500) { q.overflow++; rejected.push(row); continue }
    seen.add(key)
    q.pending.push({...row,key,url,queued:now})
  }
  q.seen=[...seen]
  return rejected // ne pas avancer le curseur pour ces documents
}
export function batch(q,now,{capacity=12,recovering=false}={}) {
  const taken=[],hosts=new Set()
  const cap=Math.min(24,recovering?3:12,capacity)
  while (taken.length<cap) {
    const eligible=row=>{
      const host=new URL(row.url).host
      return !hosts.has(host) && !(Date.parse(q.backoff[host])>Date.parse(now)) &&
        Date.parse(row.queued)<=Date.parse(now)
    }
    const fast=q.turn%3!==2 && !(taken.length===0 && (q.passes??0)%3===2 && q.pending.some(r=>!r.sensitive && eligible(r) && Date.parse(now)-Date.parse(r.queued)>=3*3600000))
    let i=q.pending.findIndex(r=>eligible(r)&&Boolean(r.sensitive)===fast)
    if(i<0) i=q.pending.findIndex(eligible)
    if(i<0) break
    const [row]=q.pending.splice(i,1)
    hosts.add(new URL(row.url).host)
    taken.push({...row,started:now})
    q.turn++
  }
  q.passes=(q.passes??0)+1
  return taken
}

export const chronology=['published','discovered','queued','started','finished','qualified','available','effective']
export function trace(row) {
  const dates=Object.fromEntries(chronology.map(k=>[k,row[k]??null]))
  const delays={}
  for(let i=1;i<chronology.length-1;i++){
    const a=dates[chronology[i-1]],b=dates[chronology[i]]
    const ms=Date.parse(b)-Date.parse(a)
    delays[chronology[i]]=a?.includes('T')&&b?.includes('T')&&ms>=0?ms:null
  }
  return {source:row.source??null,...dates,delays}
}
export function stats(values) {
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b)
  const at=p=>a[Math.ceil(a.length*p)-1]??null
  return {n:a.length,median:at(.5),p95:at(.95),max:at(1)}
}

// Une indication de période dans les résultats financiers n'est pas une date.
export function boursoDay(html,previous=null) {
  const block=html.match(/<h1\b[^>]*>[\s\S]*?class="news-detail__metas"[^>]*>[\s\S]*?class="item__date"[^>]*>([\s\S]*?)<\/div>/)?.[1]
  const parts=block?.replace(/<[^>]*>/g,'').trim().match(/^(\d{1,2})\s+([a-zéû]+)\.?\s+(20\d\d)$/i)
  const months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']
  const name=parts?.[2].toLowerCase()
  const month=name?.length>=3?months.filter(m=>m.startsWith(name)):[]
  if(month.length!==1) return {published:null}
  const day=[parts[3],String(months.indexOf(month[0])+1).padStart(2,'0'),parts[1].padStart(2,'0')].join('-')
  if(!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return {published:null}
  return previous && previous!==day?{published:null,conflict:[previous,day]}:{published:day}
}

export function evidenceIdentity(url,scope,consequence) {
  const u=new URL(canonical(url))
  const id=u.hostname==='www.moneyvox.fr' && u.pathname.match(/\/actualites\/(\d+)\//)?.[1]
  const document=id?'moneyvox/'+id:u.href
  return {document,version:JSON.stringify([document,scope,consequence])}
}

export function newsroom(html) {
  const links=[...html.matchAll(/href="(\/fr-FR\/news\/[a-z0-9_-]+\/)"/gi)]
  if(!links.length)throw Error('Liste Revolut non reconnue')
  return discover([links.map(([,path])=>({source:'revolut-fr',url:'https://www.revolut.com'+path,published:null}))])
}
export function articleTime(html) {
  const dates=[...html.matchAll(/"datePublished"\s*:\s*"([^"]+)"/g)].map(m=>m[1])
  if(new Set(dates).size!==1 || !/T.*(Z|[+-]\d\d:\d\d)$/.test(dates[0]) || !Number.isFinite(Date.parse(dates[0])))return null
  return new Date(dates[0]).toISOString()
}

// File expérimentale uniquement. On ne valide la dépile qu'avec le résultat
// de l'extraction. Ne jamais enregistrer un état partiellement traité.
export function cycle(previous,inputs,now,extract,options) {
  const next=structuredClone(previous)
  const rejected=enqueue(next,inputs,options?.queued??now)
  const results=[]
  for(const row of batch(next,now,options)) {
    const outcome=extract(row)
    if(!outcome || typeof outcome.ok!=='boolean')throw Error('Extraction incomplète')
    const host=new URL(row.url).host
    const attempt=(row.attempt??0)+1
    if(!outcome.ok){
      const seconds=Math.max(Number(outcome.retryAfter)||0,Math.min(86400,900*2**Math.min(7,attempt-1)))
      next.backoff[host]=new Date(Date.parse(now)+seconds*1000).toISOString()
      next.pending.push({...row,attempt,sensitive:false})
    }
    results.push({...row,...outcome,attempt})
  }
  return {next,rejected,results}
}

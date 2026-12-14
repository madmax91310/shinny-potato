import {createHash} from 'node:crypto'
import {articleTime,boursoDay,incidents,listing,evidenceIdentity,sources} from './discovery.mjs'

const origins={
  direct:'https://groupe.boursedirect.fr', bourso:'https://www.boursobank-group.com',
  arkea:'https://www.cm-arkea.com', press:'https://www.moneyvox.fr', status:'https://www.revolut.com'
}
export function identify(source,url){
  const u=new URL(url)
  if(!Object.hasOwn(origins,source)||u.origin!==origins[source]||u.username||u.password||u.pathname==='/')
    throw Error('Origine non qualifiée')
  return u.href
}
export function scan({source,body,status=200,checked,revision},now){
  if(status!==200)throw Error('HTTP '+status)
  if(!body?.trim()||!(Date.parse(checked)<=Date.parse(now))||Date.parse(now)-Date.parse(checked)>1800000)
    throw Error('Réponse vide ou périmée')
  let rows
  if(['direct','second'].includes(source))rows=listing(source,body)
  else if(source==='status'){
    const list=incidents(body)
    rows=list.map(event=>({source,url:sources.status,event,revision:event.fact+'/'+event.stage+'/'+(event.updated??'')}))
  }else{
    if(!body.includes('</main>'))throw Error('Liste incomplète')
    rows=[...body.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([,href])=>({
      source,url:identify(source,new URL(href,origins[source]).href),revision
    }))
    if(!rows.length)throw Error('Liste non reconnue')
  }
  return rows.map(r=>({...r,discovered:now,sensitive:r.source!=='press'}))
}
export function extract(row,body,finished){
  const {source,event}=row
  const url=identify(source,row.url)
  const text=body?.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
  if(!event&&!text)throw Error('Document incomplet')
  let c
  if(source==='direct'){
    const published=articleTime(body)
    if(!published || !/étend|extension/i.test(text) || !/prêt de titres/i.test(text) || !/PEA, PEA-PME et PEA Jeunes/.test(text))
      throw Error('Date ou périmètre PEA manquant')
    c={actor:'Bourse Direct',fact:'Bourse Direct / prêt PEA / '+published.slice(0,10),material:'PEA, PEA-PME et PEA Jeunes',stage:'available',
      change:'Le prêt de titres s’étend aux PEA, PEA-PME et PEA Jeunes.',audience:'Clients Bourse Direct',
      impact:'Les titulaires de ces plans peuvent prêter des titres sous conditions.',
      angle:'Prêter ses titres dans un PEA devient possible chez Bourse Direct. Que vérifier avant de donner son accord ?',
      costOfWaiting:'Expliquer les risques avant les premières activations.',substantial:true,published,
      conflict:!!row.published&&published!==row.published,dates:{rss:row.published,article:published}}
  }else if(source==='bourso'){
    if(!/BoursoBank/i.test(text)||!/troisième trimestre 2026/i.test(text))throw Error('Document BoursoBank non pris en charge')
    const day=boursoDay(body,row.previous)
    c={actor:'BoursoBank',fact:'BoursoBank / résultats / T3 2026',material:text,stage:'study',
      change:'Résultats trimestriels de BoursoBank',audience:'Clients français',impact:'Aucun changement contractuel démontré.',
      published:day.published,conflict:!!day.conflict,dates:{signal:row.previous,entête:boursoDay(body).published}}
  }else if(source==='press'||source==='arkea'){
    const press=source==='press'
    const correction=!press&&/aucune ["«]?entrée["»]? (?:ne s.est faite )?par Fortuneo/i.test(text)
    const published=articleTime(body)
    if(!published)throw Error('Date du communiqué manquante')
    if(!press && !(correction? /compte propre|compte de clients/i.test(text):/maîtrisé|maîtrisée/i.test(text)))throw Error('Conséquence non établie')
    if(!/Arkéa/i.test(text)||!/(attaque|incident)/i.test(text))throw Error('Fait manquant')
    const scope=correction?'Fortuneo démenti':/Fortuneo/.test(text)?'Fortuneo cité':'groupe'
    const identity=evidenceIdentity(url,scope,correction?'démenti':'incident')
    c={actor:'Crédit Mutuel Arkéa',fact:'Arkéa / incident / '+published.slice(0,10),material:identity.version,
      stage:press?'rumor':correction?'correction':'announcement',press,published,
      change:correction?'Arkéa dément une entrée par Fortuneo.':'Arkéa signale une attaque maîtrisée.',
      audience:'Clients du groupe',impact:correction?'Le groupe indique que les comptes clients n’ont pas été utilisés.':'Le groupe indique que les avoirs des clients ne sont pas touchés.',
      angle:correction?'Fortuneo était-elle le point d’entrée ? Arkéa le dément et distingue son propre compte des comptes clients.':null,
      todayReason:correction?'Le groupe rectifie les premières informations de presse.':null}
    if(press)Object.assign(c,{change:'Incident évoqué par la presse · '+scope,impact:'Portée à confirmer.'})
  }else if(event){
    const active=event.stage==='active'
    c={...event,actor:'Revolut',material:event.updated??event.stage,stage:event.stage==='unknown'?'rumor':event.stage,
      change:event.stage==='resolved'?'Incident résolu':active?'Perturbation confirmée':'État à vérifier',
      audience:'Utilisateurs en France · '+event.service,impact:active?'Service perturbé.':'Aucune panne en cours établie.',
      costOfWaiting:active?'Prévoir une alternative pendant la panne.':null,substantial:active,
      angle:active?'Un paiement à prévoir ? Vérifiez le statut du service et préparez une alternative.':null,
      checkedUntil:new Date(Date.parse(row.discovered)+1800000).toISOString()}
  }else throw Error('Adaptateur inconnu')
  if(c.published && Date.parse(c.published)>Date.parse(finished))throw Error('Document futur')
  const extract=event?JSON.stringify(event):text
  return {...c,source,url,extract,hash:createHash('sha256').update(extract).digest('hex'),
    discovered:row.discovered,queued:row.queued,started:row.started,finished,detected:finished,
    france:true,newFact:true,primary:!c.press,
    deadline:c.published?.includes('T')?new Date(Date.parse(c.published)+(event?30:120)*60000).toISOString():null}
}

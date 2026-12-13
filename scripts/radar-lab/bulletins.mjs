// Deux index institutionnels. Les liens extraits sont uniquement destinés au lecteur.
// Aucune requête de détail. Toutes les autres sources restent hors ligne.
import {sha,iso} from './indexes72.mjs'
import {paris} from '../../src/pages/editorial-radar/selection.js'
import scope from './scope72.json' with {type:'json'}

const endpoints={
  cop:['https://lecomarquage.service-public.gouv.fr/actu/3.5/part/xml/actualites/index.xml',1440],
  amf:['https://www.amf-france.org/fr/flux-rss/display/22',360]
}
export function permit(config,roster,key,url){
  const valid=Array.isArray(roster)&&JSON.stringify(roster)===JSON.stringify(Object.keys(endpoints))&&
    JSON.stringify(config?.live)===JSON.stringify(roster)&&config?.durationHours===72&&
    config.budget?.requests===15&&config.budget.spacingSeconds===10&&config.budget.timeoutSeconds===12&&
    config.budget.responseBytes===1000000&&config.budget.privateBytes===8000000&&
    roster.every(k=>{
      const r=config.sources?.[k]
      return r?.length===3&&typeof r[0]==='string'&&r[1]===endpoints[k][1]&&r[2]===endpoints[k][0]
    })
  if(!valid||!Object.hasOwn(endpoints,key)||url!==endpoints[key][0])throw Error('Canal non qualifié')
}
export const isBulletin=k=>['cop','amf','med'].includes(k)
const day=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(s).startsWith(s)
const clean=s=>s.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
  .replace(/&#0*39;|&apos;/g,"'").replace(/\s+/g,' ').trim()
const get=(s,k)=>s.match(new RegExp('<'+k+'>([\\s\\S]*?)</'+k+'>'))?.[1]??''
const attr=(s,k)=>s.match(new RegExp('\\s'+k+'="([^"]*)"'))?.[1]
export function bulletin(k,body){
  const cop=k==='cop'
  if(!isBulletin(k)||/<!DOCTYPE|<!ENTITY/i.test(body))throw Error('Flux inattendu')
  const rows=[]
  if(cop){
    const generated=get(body,'dc:date').slice(0,10)
    if(!day(generated)||!/<IndexActualite\b/.test(body)||!body.trim().endsWith('</IndexActualite>'))throw Error('Index DILA incomplet')
    for(const [,attributes,text] of body.matchAll(/<RefActualite\b([^>]*)>([\s\S]*?)<\/RefActualite>/g)){
      const id=attr(attributes,'LienPublication'),title=clean(get(text,'Titre'))
      const published=attr(attributes,'datePremiereMiseEnLigne'),modified=attr(attributes,'dateMaj')??null
      if(!/^A\d+$/.test(id)||attr(attributes,'audience')!=='Particuliers'||!title||!day(published)||modified!==null&&!day(modified))
        throw Error('Notice DILA invalide')
      rows.push({id,title,published,modified,generated,url:'https://www.service-public.gouv.fr/particuliers/actualites/'+id,
        revision:sha(clean(text)),conflict:!!modified&&modified<published})
    }
  }else{
    if(!body.trim().endsWith('</rss>')||get(body,'link')!==scope.sources[k][2])throw Error('Canal RSS inattendu')
    for(const [,text] of body.matchAll(/<item>([\s\S]*?)<\/item>/g)){
      const title=clean(get(text,'title')),stamp=get(text,'pubDate')
      const url=get(text,'link').split('?')[0]
      if(!/^https:\/\/www\.amf-france\.org\/fr\/[\w/-]+$/.test(url)||!title||
        !/ [+-]\d{4}$/.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('Notice AMF invalide')
      rows.push({id:url,url,title,published:iso(stamp),revision:sha(title+'|'+clean(get(text,'description')))})
    }
  }
  if(!rows.length||rows.length>1000||new Set(rows.map(r=>r.id)).size!==rows.length||
    rows.length!==body.match(cop?/<RefActualite\b/g:/<item\b/g)?.length)throw Error('Liste incomplète ou ambiguë')
  return rows
}

// Signal documentaire seulement. Jamais de preuve de liquidation ou d’accès au PEA sur un titre.
export function theme(title){
  if(/\bETF\b|trackers?\b/i.test(title))return 'ETF'
  if(/\bPEA\b|compte.titres|ordre.s? de bourse|courtage/i.test(title))return 'courtage'
  if(/livret (?:A\b|d.épargne)|\b(?:LEP|LDDS|PER|PEE)\b|épargne (?:salariale|retraite)|assurance.vie/i.test(title))return 'épargne'
  if(/(?:fraude|arnaque|paiement|incident).*(?:carte|banque)|carte bancaire.*(?:fraude|paiement)|crédit immobilier/i.test(title))return 'banque'
  return null
}

export function observe(s,k,rows,now,modified){
  const cop=k==='cop',previous=s.known[k],at=Date.parse(now)
  const updated=Date.parse(modified)
  if(!Number.isFinite(updated)||updated>at||cop&&(at-updated>36*3600000||
    rows[0].generated!==paris(updated)))throw Error('Date de fichier absente ou périmée')
  if(previous&&!rows.some(r=>Object.hasOwn(previous,r.id)))throw Error('Rupture de couverture')
  const existing=s.bulletins??={}
  const next={},claims=[]
  let duplicates=0,ambiguous=0,stock=0,changed=0
  for(const r of rows){
    const key=(cop?'DILA/':'AMF/')+r.id
    const old=existing[key]
    next[r.id]=true
    if(r.conflict||r.published> (cop?paris(at):now)||r.modified>paris(at)){
      ambiguous++
      continue
    }
    // Le même lien AMF peut porter deux descriptions propres aux rubriques.
    // Ne jamais remplacer la preuve du flux principal par la rubrique secondaire.
    if(old&&old.source!==k){
      if(old.titleHash===sha(r.title)&&old.published===r.published)duplicates++
      else ambiguous++
      continue
    }
    if(old?.revision===r.revision){
      delete old.unconfirmed
      continue
    }
    const candidate={source:k,titleHash:sha(r.title),revision:r.revision,published:r.published,modified:r.modified??null}
    if(!previous||!old&&(cop?r.published<=paris(s.start):Date.parse(r.published)<s.start)){
      if(!old)existing[key]=candidate
      stock++
      continue
    }
    const correction=!!old
    const proven=!old||cop&&r.published===old.published&&r.modified>(old.modified??old.published)&&r.modified>=paris(s.start)
    if(proven)existing[key]=candidate
    else {
      ambiguous++
      if(old.unconfirmed===r.revision)continue
      old.unconfirmed=r.revision
    }
    const family=theme(r.title)
    changed++
    if(!family)continue
    const stamp=correction&&proven?r.modified:r.published
    const credit=cop?'Service-Public.gouv.fr / DILA · index.xml · '+r.generated+' · '+scope.sources.cop[2]:
      'www.amf-france.org · ©Autorité des marchés financiers – droits réservés · flux du '+iso(updated)
    claims.push({source:k,actor:scope.sources[k][0],fact:key,material:r.revision,url:r.url,
      stage:correction?'correction':'study',change:r.title,extract:r.title,hash:sha(r.title),
      published:stamp,dates:{publication:old?.published??r.published,révision:r.modified??'inconnue',source:credit},
      family,france:true,primary:true,substantial:false,newFact:proven,conflict:!proven,
      block:proven?null:'pending',audience:'Épargnants en France',impact:'Sujet pédagogique à documenter · '+family,
      angle:'Quelles conséquences pratiques pour les particuliers concernés ?',
      uncertainty:'Notice officielle. Lire le texte intégral avant publication.',
      todayReason:'Publication à examiner, portée à confirmer.',
      discovered:now,queued:now,started:now,finished:now,detected:now})
  }
  s.known[k]=next
  return {claims,counts:{total:rows.length,stock,changed,duplicates,ambiguous}}
}

import { commodityAllocationLines } from '../../data/commodity-allocation.js'
import angles from './angles.json' with {type:'json'}
import { ETF_PUBLICATION_DATA } from './records.js'
import { getAnnualPerformance, performanceEntries } from './annualPerformance.js'
import { holdingName } from './presentationDetails.js'
import { holdingConcentration } from '../../data/exposure-observations.js'
import { frenchCharacteristic } from '../../data/french-characteristics.js'

export const number = n => n.toLocaleString('fr-FR',{maximumFractionDigits:2})
export const pct = n => number(n)+' %'
const date = d => d.split('-').reverse().join('/')
const iso = s => s?.replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3').replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,'$3-$2-$1')
const signed = n => (n>0?'+':'')+pct(n)

export function recent(day, now, limit) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))) return false
  const age = Date.parse(now.toISOString().slice(0,10))-Date.parse(day)
  return new Date(day).toISOString().startsWith(day) && age>=0 && age<=limit*86400000
}

export function ranking(h, structure, now, sourced) {
  if (!sourced || !structure || !recent(h?.asOf,now,62) || !Array.isArray(h.rows)) return
  if (h.basis==='fund' && /swap|synth|indirect|hybrid/i.test(structure)) return
  if (h.complete===false && !h.topCompaniesCertified || h.partial || h.ranked===false) return
  if (h.rows.length<8 && !h.complete && !h.ranked) return
  const ids = h.rows.map(r => r.isin || r.name?.trim().toUpperCase())
  if (new Set(ids).size!==ids.length || h.rows.some(r=>!r.name || r.weightPct<0)) return
  if (h.rows.some((r,i)=>i && r.weightPct>h.rows[i-1].weightPct) && !h.complete) return
  const valid = holdingConcentration({holdings:h})
  if (!valid || valid.top.some(r=>/futur(e|s)|contract|swap|option|liquidit|^other|forward|collateral/i.test(r.name))) return
  if (!h.complete && valid.top.some((r,i)=>r!==h.rows[i])) return
  const rows = [...h.rows].sort((a,b)=>b.weightPct-a.weightPct).slice(0,5).map(r=>({...r,label:holdingName(r.name.replace(/^TAIWAN SEMICONDUCTOR MANUFAC$/i,'TAIWAN SEMICONDUCTOR MANUFACTURING'))}))
  return {...valid,rows,companies:h.topCompaniesCertified===true}
}

function story(item,rank,d,now) {
  if (item.lens==='stress' && rank?.basis==='index') {
    const first=rank.rows[0]
    return `Que changerait une baisse de 10 % de ${first.label} ? Avec ${pct(first.weightPct)} de l’indice au ${date(rank.asOf)}, cette ligne lui ferait perdre environ ${number(first.weightPct/10)} point, toutes choses égales par ailleurs.`
  }
  if (item.lens==='overlap' && rank?.basis==='index' && d.peer?.asOf===rank.asOf && d.peer.basis==='index') {
    const matches=rank.rows.slice(0,3).filter(r=>r.isin && d.peer.rows.some(x=>x.isin===r.isin))
    if (matches.length===3) return `Vous avez déjà un MSCI World ? Ajouter le Nasdaq-100 renforce ${matches[0].label}, ${matches[1].label} et ${matches[2].label}. Au ${date(rank.asOf)}, ces trois titres pèsent ${pct(rank.weight)} du World. Les émergents en restent absents.`
  }
  if (item.lens==='sectors' && d.sectors?.basis==='fund' && recent(d.sectors.asOf,now,62)) {
    const [a,b]=d.sectors.rows
    if (a && b) return `Que recouvre l’autonomie européenne ? Au ${date(d.sectors.asOf)}, le fonds consacre ${pct(a.weightPct)} au secteur « ${frenchCharacteristic(a.name)} » et ${pct(b.weightPct)} au secteur « ${frenchCharacteristic(b.name)} ». Une commande publique ne garantit pas une marge.`
  }
  return item.angle
}

export function publication(e,listing=e.listing,now=new Date(),d=ETF_PUBLICATION_DATA[e.isin]) {
  const item=angles[e.isin]
  const place=d?.listings?.find(x=>x.mic===listing?.mic && x.ticker===listing?.ticker && x.currency===listing?.currency)
  const blocked = !item || !e.name || !d?.sourced || !d.structure || !e.ter || !e.isin || !e.replicationMethod || !e.distribution || !Number.isFinite(d.fee)
    ? 'Identité, frais ou structure à confirmer auprès de l’émetteur.'
    : !recent(d.checkedAt,now,93) ? 'Actualisez les caractéristiques auprès de l’émetteur.'
    : !place?.sourced || !recent(place.checkedAt,now,93) ? 'Choisissez une cotation vérifiée depuis moins de 94 jours.' : ''
  if (blocked) return {blocked}
  const rank=ranking(d.holdings,d.structure,now,d.sourced)
  const scope=rank?.basis==='index'?'de l’indice':'du fonds'
  const type=rank?.companies?'entreprises':e.category==='Multi-actifs'?'fonds sous-jacents':e.category==='Obligataires'?'lignes obligataires':'lignes'
  const benchmark=(d.benchmark || '').replace('LMBA Gold Price','LBMA Gold Price').replace(/<[^>]*>/g,'').trim()
  const launch=iso(d.inception || item.launch)
  const series=getAnnualPerformance(e)
  const entries=series ? performanceEntries(series,now).filter(r=>r.asOf ? recent(r.asOf,now,62) : !launch || launch<=r.label+'-01-01') : []
  const firstYear=launch && Number(launch.slice(0,4))+(launch.endsWith('01-01')?0:1)
  const noHistory=firstYear && firstYear>=now.getUTCFullYear()?'Aucune année civile complète':'Historique annuel indisponible'
  const income=/\b(ETP|ETC)\b/.test(e.name) || e.category.includes('premières') && !e.name.includes('ETF') ? 'Produit · variation nette de frais' : series?.sourceKind==='adjusted-market-price'?'Cours ajusté · revenus réinvestis':/income|reinvest|total return/i.test(series?.method)?'Part · revenus réinvestis':'Performance de la part'
  const heading=entries.length ? [income,series.currency,series.currencyMethod==='ecb'?'conversion BCE':'',entries[0].asOf && 'au '+date(entries[0].asOf)].filter(Boolean).join(' · ') : noHistory
  const a=d.aum
  const assets=recent(a?.asOf,now,62) && Number.isFinite(a.amount) && a.amount>0 && ['share-class','fund'].includes(a.scope) && a.currency
    ? {value:(a.amount<1e6?number(a.amount)+' ':number(a.amount/1e6)+' M ')+a.currency,label:(a.scope==='fund'?'Fonds':'Part')+' au '+date(a.asOf)} : null
  const pea=d.pea?.issuer && !d.pea.conflict && recent(d.pea.checkedAt,now,93) && typeof d.pea.eligible==='boolean' ? (d.pea.eligible?'PEA éligible':'Hors PEA') : 'PEA à vérifier'
  const method=/gestion active/i.test(d.structure)?'Gestion active':/hybrid/i.test(d.structure)?'Hybride':/swap|synth|indirect/i.test(d.structure)?'Synthétique':/metal/i.test(d.structure)?'Métal physique':/phys/i.test(d.structure)?'Physique':frenchCharacteristic(d.structure)
  const fee=e.ter.replace(/\s*%$/,' %')
  const payment=item.dividend
  const paidYear=payment?.date.slice(0,4)
  const paidReturn=payment && entries.find(x=>x.label===paidYear)
  const intro=payment && paidReturn && series.currency===payment.currency && /income reinvested/.test(series.method)
    ? `Le ${date(payment.date)}, cet ETF consacré à l’eau a versé ${number(payment.perShare)} € par part. Les ${signed(paidReturn.value)} de ${paidYear} incluent déjà le réinvestissement de ce dividende. L’ajouter une seconde fois gonflerait la performance.`
    : story(item,rank,d,now)
  const positions=rank?.rows.map(r=>r.label+' '+pct(r.weightPct)).join(' · ')
  const composition=rank && `Les trois premières ${type==='fonds sous-jacents'?'positions':type} ${scope} pèsent ${pct(rank.weight)} au ${date(rank.asOf)}. Poids avant arrondi, sans renormalisation.\n${positions}`
  const domicile=frenchCharacteristic(e.domicile || '')
  const distribution=d.incomePolicy==='No Income' || e.category.includes('premières') && !e.name.includes('ETF') ?'Aucun revenu distribué':e.distribution
  const structure=[method,distribution,e.currencyHedge].filter(Boolean).join(' · ')
  function modelDateNote() {
    if (item.lens==='sectors' && launch) return 'Part créée le '+date(launch)+'.'
    if (item.lens==='stress' && rank) return 'Un seul titre pèse '+pct(rank.rows[0].weightPct)+' de l’indice.'
    if (item.lens==='income') return 'Les revenus réinvestis comptent déjà dans le total.'
    if (rank && rank.weight>50) return 'Trois lignes représentent plus de la moitié du total.'
    return ''
  }
  const insight=item.lens==='overlap'?'Les pays émergents restent hors du MSCI World.':modelDateNote() || (method==='Synthétique'?'Le panier détenu peut différer de l’indice.':e.currencyHedge==='Couverture de change'?'La couverture laisse le risque de marché.':e.category==='Multi-actifs'?'Les lignes sont des fonds, pas leurs actions.':e.category==='Obligataires'?'Les cours varient avec les taux et le risque de crédit.':e.distribution==='Distribuant'?'Le montant distribué peut varier.':item.lens==='income'?'Le dividende fait partie du rendement total.':rank?'Ces poids évoluent avec les cours.':'Le prix de la part peut baisser.')
  const history=entries.length ? heading+'\n'+entries.map(r=>r.label+' '+signed(r.value)).join(' · ') : [heading,launch && 'Lancement de la part le '+date(launch)].filter(Boolean).join(' · ')
  const currency=series?.currency || e.shareCurrency
  const period=d.periods?.[currency]
  if (!period?.values.some(Number.isFinite) || !recent(period.asOf,now,62) || !recent(period.checkedAt,now,62))
    return {blocked:'Rendements de la part indisponibles ou périmés en '+currency+'. Vérifiez la source avant publication.'}
  const missing=['1 mois','3 mois','1 an'].flatMap((label,i)=>{
    if (Number.isFinite(period.values[i])) return []
    const end=new Date(period.asOf)
    const start=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1-[1,3,12][i],0))
    return [label+(launch && Date.parse(launch)>start.getTime()?' (part trop récente)':' (historique non fourni par la source)')]
  })
  const note='Arrêté au '+date(period.asOf)+' · '+currency+' · '+period.method+(missing.length?' · Durées absentes : '+missing.join(', '):'')
  const years=entries.filter(x=>/^\d{4}$/.test(x.label))
  const annual=years.length && ['📈 Performances annuelles en '+currency,
    ...years.map(x=>x.label+' : '+signed(x.value)),
    series.sourceKind==='adjusted-market-price' && 'Calcul annuel sur les cours de marché ajustés des distributions et divisions.',
    series.currencyMethod==='ecb' && 'Conversion aux taux de fin d’année de la BCE.'].filter(Boolean).join('\n')
  const issuer=d.issuer || e.name.split(' ')[0]
  const examples=rank?.rows.slice(0,3).map(r=>r.label.replace(/\b(Ucits|Eur|Usd|Sk|Ftse)\b/g,x=>x.toUpperCase())+' ('+pct(r.weightPct)+')')
  const example=rank && 'Au '+date(rank.asOf)+', '+(rank.basis==='index'?'l’indice comprend':'le fonds détient')+
    ' notamment '+examples.slice(0,-1).join(', ')+' et '+examples.at(-1)+'.'
  const reference='📊 Performances du visuel en '+currency+' au '+date(period.asOf)+'.'+
    (/cours ajustés/.test(period.method)?' Calcul sur les cours de marché ajustés des distributions et divisions ('+
      period.method.split(' · ')[1].replace('cours ajustés ','')+', Yahoo Finance). Ces cours peuvent différer de la valeur liquidative.':'')+
    (period.method.includes('conversion BCE')?' Conversion aux taux de fin de mois de la BCE.':'')
  const basket=recent(d.commodityAllocation?.asOf,now,62) && commodityAllocationLines(e.isin).join('\n')
  const adapt=value=>value.replaceAll('{ticker}',place.ticker)
  const long=[adapt(intro),'🔵 '+e.name+' ('+place.ticker+')',
    ['🆔 ISIN : '+e.isin,'📍 '+place.exchange+' · '+place.currency,'💸 Frais annuels : '+fee,
      e.swapFee && 'Frais de swap distincts : '+e.swapFee,'🔄 '+distribution,'🏦 '+pea+' · Disponibilité en CTO à confirmer auprès de votre courtier.'].filter(Boolean).join('\n'),
    '🔍 Ce que vous achetez',adapt(item.what),
    method==='Synthétique' && 'Un contrat d’échange, ou swap, transmet le rendement de l’indice. Les titres détenus par le fonds peuvent donc différer de ceux de l’indice.',
    e.currencyHedge==='Couverture de change' && 'La couverture cherche à limiter les effets du change. Elle ne les élimine pas entièrement.',
    example,basket,reference,annual,'✅ Pourquoi s’y intéresser ?',adapt(item.why),
    distribution==='Capitalisation et/ou distribution' && 'Le gérant peut conserver ou verser les revenus. Aucun versement futur n’est acquis.',
    distribution==='Capitalisant' && !e.category.includes('premières') && !/réinvest|capitalis/i.test(item.why+item.what) &&
      (e.category==='Obligataires'?'Les intérêts perçus sont réinvestis dans le fonds.':'Cette part réinvestit les revenus au lieu de vous les verser.'),
    '⚠️ Le point de vigilance',adapt(item.risk),'💬 '+adapt(item.question),'Pas un conseil financier.'].filter(Boolean).join('\n\n')
  return {period,note,peaEvidence:pea!=='PEA à vérifier' && issuer+' · contrôle du '+date(d.pea.checkedAt),issuer,title:item.title,family:item.family,distribution,angle:item.angle,domicile,e,place,rank,scope,type,benchmark,pea,fee,method,structure,entries,heading,history,assets,long,insight,composition,launch,blocked}
}

import { currentEvidence } from '../../data/evidence-freshness.js'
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
  if (!sourced || !['index','fund'].includes(h?.basis) || !structure || !recent(h?.asOf,now,62) || !Array.isArray(h.rows)) return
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

function story(item,rank,d,now,years,currency) {
  if (item.lens==='allocation' && currency==='EUR') {
    const loss=years.reduce((worst,x)=>!worst || x.value<worst.value ? x : worst,null)
    if (loss?.value<0) return `📉 Avec 10 000 € investis début ${loss.label}, vous auriez terminé l’année avec environ ${number(Math.round(10000*(1+loss.value/100)))} €, sans autre versement ni retrait.\n\nComment cette part a-t-elle pu perdre ${pct(-loss.value)} alors que Vanguard vise environ 80 % d’obligations ?`
  }
  if (item.lens==='income' && rank?.basis==='fund') {
    const xylem=rank.rows.find(x=>/^XYLEM (INC|CORP)/i.test(x.name))
    const veolia=rank.rows.find(x=>/^VEOLIA\b/i.test(x.name))
    if (xylem && veolia) return `💧 Un ETF sur l’eau, ça vous fait penser à Veolia ?\n\nQuand votre commune rénove son réseau, elle a aussi besoin de pompes et de compteurs. Xylem en fabrique. Au ${date(rank.asOf)}, Xylem pesait ${pct(xylem.weightPct)} dans le fonds et Veolia ${pct(veolia.weightPct)}.`
  }
  if (item.lens==='stress' && rank?.basis==='index') {
    const first=rank.rows[0]
    return `Sur 1 000 € investis dans cet ETF Asie émergente, environ ${number(Math.round(first.weightPct*10))} € d’exposition à ${first.label}.\n\nVoici les trois premières lignes de l’indice au ${date(rank.asOf)}.\n\n${rank.rows.slice(0,3).map(r=>r.label.replace(/^Sk Hynix Inc$/,'SK Hynix')+' → '+pct(r.weightPct)).join('\n')}\n\nSi ${first.label} perdait 10 %, cela représenterait environ ${number(first.weightPct)} € de baisse sur ces 1 000 €, hors frais, si les autres titres et les taux de change restaient stables.`
  }
  if (item.lens==='overlap' && rank?.basis==='index' && d.peer?.asOf===rank.asOf && d.peer.basis==='index') {
    const matches=rank.rows.slice(0,3).filter(r=>r.isin && Array.isArray(d.peer.rows) && d.peer.rows.some(x=>x.isin===r.isin))
    if (matches.length===3 && d.peer.rows.every(x=>Number.isFinite(x.weightPct) && x.weightPct>0)) return [
      '🌍 Un MSCI World et un Nasdaq-100 dans votre PEA, ça fait deux lignes. En ouvrant les deux listes, vous allez croiser des visages familiers. 😅',
      `Au ${date(rank.asOf)}, sur 100 € d’exposition au MSCI World, environ ${number(matches.reduce((sum,r)=>sum+r.weightPct,0))} € correspondaient à ces trois entreprises.`,
      matches.map(r=>(r.isin.startsWith('US')?'🇺🇸 ':'')+r.label+' → '+pct(r.weightPct)).join('\n'),
      'Vous retrouvez les trois dans le Nasdaq-100. Chaque nouvel achat sur cette ligne renforce donc aussi ces positions.',
    ].join('\n\n')
  }
  if (item.lens==='sectors' && d.sectors?.basis==='fund' && recent(d.sectors.asOf,now,62)) {
    const [a,b]=d.sectors.rows || []
    if ([a,b].every(x=>x?.name && Number.isFinite(x.weightPct) && x.weightPct>=0 && x.weightPct<=100)) return `Que recouvre l’autonomie européenne ? Au ${date(d.sectors.asOf)}, le fonds consacre ${pct(a.weightPct)} au secteur « ${frenchCharacteristic(a.name)} » et ${pct(b.weightPct)} au secteur « ${frenchCharacteristic(b.name)} ». Une commande publique ne garantit pas une marge.`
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
  if (Number(e.ter.replace(/[%\s]/g,'').replace(',','.'))!==d.fee || d.fee<0)
    return {blocked:'Les frais ne concordent pas avec la preuve de la part.'}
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
  const assets=currentEvidence(a?.checkedAt,a?.asOf,'etf.default',now) && recent(a?.asOf,now,62) && Number.isFinite(a.amount) && a.amount>0 && ['share-class','fund'].includes(a.scope) && a.currency
    ? {value:(a.amount<1e6?number(a.amount)+' ':number(a.amount/1e6)+' M ')+a.currency,label:(a.scope==='fund'?'Fonds':'Part')+' au '+date(a.asOf)} : null
  const pea=d.pea?.issuer && !d.pea.conflict && recent(d.pea.checkedAt,now,93) && typeof d.pea.eligible==='boolean' ? (d.pea.eligible?'PEA éligible':'Hors PEA') : 'PEA à vérifier'
  const method=/gestion active/i.test(d.structure)?'Gestion active':/hybrid/i.test(d.structure)?'Hybride':/swap|synth|indirect/i.test(d.structure)?'Synthétique':/metal/i.test(d.structure)?'Métal physique':/phys/i.test(d.structure)?'Physique':frenchCharacteristic(d.structure)
  const fee=e.ter.replace(/\s*%$/,' %')
  const payment=item.dividend
  const paidYear=payment?.date.slice(0,4)
  const paidReturn=payment && entries.find(x=>x.label===paidYear)
  const dividend=payment && paidReturn && series.currency===payment.currency && /income reinvested/.test(series.method)
    ? `Le ${date(payment.date)}, la part a versé ${number(payment.perShare)} €. Le rendement de ${paidYear} (${signed(paidReturn.value)}) inclut déjà ce dividende réinvesti.` : ''
  const positions=rank?.rows.map(r=>r.label+' '+pct(r.weightPct)).join(' · ')
  const composition=rank && `Les trois premières ${type==='fonds sous-jacents'?'positions':type} ${scope} pèsent ${pct(rank.weight)} au ${date(rank.asOf)}. Poids avant arrondi, sans renormalisation.\n${positions}`
  const domicile=frenchCharacteristic(e.domicile || '')
  const distribution=d.incomePolicy==='No Income' || e.category.includes('premières') && !e.name.includes('ETF') ?'Aucun revenu distribué':
    e.distribution==='Capitalisation et/ou distribution'?'Distribution possible, sans garantie':e.distribution
  const hedge=e.currencyHedge ?? (d.currencyHedge===true ? 'Couverture de change' : null)
  const structure=[method,distribution,hedge].filter(Boolean).join(' · ')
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
  let period=d.periods?.[currency]
  if (!period?.method || !Array.isArray(period.values) || period.values.length!==3 || !period.values.some(Number.isFinite) || period.values.some(v=>v!=null && (!Number.isFinite(v) || v < -100)) || period.currency!==currency || period.checkedAt<period.asOf || !recent(period.asOf,now,62) || !recent(period.checkedAt,now,62))
    return {blocked:'Rendements de la part indisponibles ou périmés en '+currency+'. Vérifiez la source avant publication.'}
  const unavailable=period.values.map((value,i)=>{
    const end=new Date(period.asOf)
    const start=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1-[1,3,12][i],0))
    return !Number.isFinite(value) || Boolean(launch && Date.parse(launch)>start.getTime())
  })
  if(unavailable.every(Boolean)) return {blocked:'Aucune durée vérifiable depuis la création de cette part.'}
  period={...period,values:period.values.map((value,i)=>unavailable[i]?null:value)}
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
  const examples=rank?.rows.slice(0,3).map(r=>r.label.replace(/^Lair Liquide Societe Anonyme Pour$/i,'Air Liquide')
    .replace(/^Cie Financiere Richemo-A Reg$/i,'Richemont').replace(/ Usd *[0-9.]+$/i,'').replace(/\b(Ucits|Eur|Usd|Sk|Ftse)\b/g,x=>x.toUpperCase())+' ('+pct(r.weightPct)+')')
  const intro=story(item,rank,d,now,years,currency)
  const example=rank && e.category!=='Obligataires' && !intro.includes('→') && !intro.includes('Xylem') && e.isin!=='IE00B3XXRP09' && item.lens!=='allocation' && 'Au '+date(rank.asOf)+', '+(rank.basis==='index'?'l’indice comprend':'le fonds détient')+
    ' notamment '+examples.slice(0,-1).join(', ')+' et '+examples.at(-1)+'.'
  const adjusted=period.method.includes('cours ajustés')
  const listingSource=adjusted && period.method.split(' · ')[1].replace('cours ajustés ','')
  const sourceCurrency=period.method.split('conversion BCE depuis ')[1] || currency
  const reference='📊 Performances cumulées en '+currency+' au '+date(period.asOf)+' sur le visuel.'+
    (adjusted?' Cours ajustés des distributions et divisions ('+listingSource+', '+sourceCurrency+', Yahoo Finance). Ils peuvent différer de la valeur liquidative.':'')+
    (adjusted && e.isin==='IE00B3XXRP09' && listingSource.endsWith(' XLON') && place.mic!=='XLON'
      ? ' Ces cours sont ceux de la même part à Londres en '+sourceCurrency+', même si vous la négociez ici en '+place.currency+'.':'')+
    (place.currency!==currency?' Votre résultat en '+place.currency+' peut être différent.':'')+
    (period.method.includes('conversion BCE')?' Conversion aux taux de fin de mois de la BCE.':'')+
    (['NL0011683594','NL0009690239'].includes(e.isin) && !adjusted?' Distributions brutes avant retenue néerlandaise.':'')
  const basket=recent(d.commodityAllocation?.asOf,now,62) && commodityAllocationLines(e.isin).join('\n')
  const adapt=value=>{
    const text=value.replaceAll('{ticker}',place.ticker)
    return pea==='PEA éligible' ? text : text
      .replaceAll('dans votre PEA','dans votre portefeuille').replaceAll('Dans votre PEA','Dans votre portefeuille')
      .replaceAll('dans le PEA','en Bourse').replaceAll('en PEA','en portefeuille')
      .replaceAll('dans un PEA','dans un portefeuille').replaceAll('Dans un PEA','Dans un portefeuille')
      .replaceAll('de votre PEA','de votre portefeuille').replaceAll('émergent PEA','émergent').replaceAll('votre PEA','votre portefeuille').replaceAll('ce PEA','ce portefeuille')
  }
  const review=!e.swapFee && item.swapReview
  const swapDetail=review && review.source.startsWith('https://') && review.sha256 &&
    recent(review.checkedAt,now,93) && recent(review.asOf,now,93) && Number.isFinite(review.annualPct)
      ? 'Le fonds paie aussi '+pct(review.annualPct)+' par an pour le swap (fiche du '+date(review.asOf)+').' : ''
  const reservations=[
    review && (swapDetail || (recent(review.checkedAt,now,93) && review.warning) || 'Frais de swap distincts à revérifier auprès de l’émetteur.'),
    pea==='PEA à vérifier' && (d.pea?.conflict?'PEA à vérifier, preuves contradictoires.':
      d.pea?'PEA à vérifier, preuve expirée ou à revoir.':'PEA à vérifier, aucune déclaration explicite de l’émetteur pour cette part.'),
    adjusted && 'Cours de marché ajustés, distincts de la valeur liquidative. Série '+listingSource+' en '+sourceCurrency+'.',
    series?.sourceKind==='adjusted-market-price' && 'Historique annuel calculé sur cours ajustés.',
    missing.length && 'Historique incomplet.',
    distribution.startsWith('Distribution possible') && 'L’émetteur prévoit le réinvestissement ou le versement des revenus.',
    ['IE00BDVPNG13','IE00BKLF1R75'].includes(e.isin) && a?.scope==='fund' && 'Encours du fonds entier, sans confirmation indépendante à date et périmètre identiques.',
    !assets && 'Encours non vérifiable.',
    series?.checkedAt && series.calendarYears && !currentEvidence(series.checkedAt,series.asOf,'etf.performance',now) && 'Performances historiques uniquement. Vérification du calendrier en attente.',
  ].filter(Boolean)
  let question=item.question
  if (intro.includes('→') && item.lens==='overlap')
    question='Ceux qui ont les deux, vous cherchiez à renforcer ces entreprises ou à diversifier votre portefeuille ?'
  if (intro.includes('→') && item.lens==='stress')
    question='Vous imaginiez que '+rank.rows[0].label+' pouvait peser autant dans un indice régional ?'
  if (intro.startsWith('📉') && item.lens==='allocation')
    question='Vous vous attendiez à une telle baisse avec seulement 20 % d’actions en cible ?'
  const long=[adapt(intro),'🔵 '+e.name+' ('+place.ticker+')',
    ['🆔 ISIN : '+e.isin,'📍 '+place.exchange+' · '+place.currency,'💸 '+fee+(review?' de frais courants annuels':' de frais annuels'),
      swapDetail,
      e.swapFee && 'Frais de swap distincts : '+e.swapFee,
      '🔄 '+distribution+(method==='Synthétique'?' · Réplication synthétique':''),
      pea!=='PEA à vérifier' && (pea==='PEA éligible'?'🏦 Éligible au PEA ✅':'🏦 Hors PEA')].filter(Boolean).join('\n'),
    adapt(item.what),example,basket,dividend,
    hedge==='Couverture de change' && !/couvert/i.test(intro+' '+item.what) && 'Cette part couvre une partie du risque de change. Les variations des titres restent à votre charge.',
    reference,annual,
    '⚠️ '+adapt(item.risk),'💬 '+adapt(question),'Pas un conseil financier.'].filter(Boolean).join('\n\n')
  return {period,note,reservations,swapSource:review?.source,dividend,basket,factsDate:date(d.checkedAt),
    peaUrl:pea!=='PEA à vérifier' && d.pea.source,peaEvidence:pea!=='PEA à vérifier' && issuer+' · '+d.pea.reason+' · contrôle du '+date(d.pea.checkedAt),issuer,title:item.title,family:item.family,distribution,angle:item.angle,domicile,e,place,rank,scope,type,benchmark,pea,fee,method,structure,entries,heading,history,assets,long,insight,composition,launch,blocked}
}

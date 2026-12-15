import { affirmInstrumentPea } from '../../data/instruments.js'
import { PRACTICAL_EXAMPLES } from './editorial.js'
import { TOPICS, FUND_GROUPS, DEFAULT_SCENARIO } from './data.js'
import { PRACTICAL_ETF as AUTOMATED_ETF, PRACTICAL_INDEX_FACTS } from '../../data/practical-source-data.js'
import { getInstrumentFacts } from '../../data/instrument-facts.js'
import { INSTRUMENT_REFERENCE_EVIDENCE } from '../../data/instrument-reference-evidence.js'
import { getInstrumentName, getInstrumentPeaStatus } from '../../data/instruments.js'
import { formatEtfTer } from '../../data/etf-ter.js';
import { ETF_TER_EVIDENCE } from '../../data/etf-ter-evidence.js';
import { getPreferredInstrumentListing } from '../../data/instrument-listings.js'
import { REGULATORY as R, REGULATORY_OBSERVATIONS } from '../../data/regulatory-data.js'
import { INSURANCE } from '../../data/insurance.js'
import { currentSavingsObservation } from '../../data/economic-data.js'
import references from '../../data/automated-practical-sheets.json' with {type:'json'}
import { PRACTICAL_EDITORIAL, practicalTweetBlocks } from './editorial.js'
import { buildFundTweet } from './fundTweet.js'

export const number = (n, digits=2) => Number.isFinite(n) ? n.toLocaleString('fr-FR',{maximumFractionDigits:digits}).replace(/\u202f/g,' ') : 'Non publié'
export const money = n => `${number(n,0)} €`
export const pct = n => `${number(n)} %`
export const date = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') ? s.split('-').reverse().join('/') : 'date non publiée'
const plain = s => String(s).replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'').trim()
export function topicById(id) { return TOPICS.find(t=>t.id===id) ?? TOPICS[0] }
export function fundOptions(topic) { return (FUND_GROUPS[topic.fundGroup] ?? []).filter(isin=>getInstrumentPeaStatus(isin)===true).map(isin=>({isin,name:getInstrumentName(isin),ticker:getPreferredInstrumentListing(isin)?.ticker ?? ''})) }
function source(label,url,checkedAt,asOf=null) { return {label,url,checkedAt,asOf} }
export function getSources(topic) {
 return topic.sources.map(key=> {
  const r=REGULATORY_OBSERVATIONS[key] ?? references.sources[key]
  return {...source(r?.title ?? r?.label ?? key,r?.sourceUrl,r?.checkedAt,r?.publishedAt),key,status:r?.status ?? (r ? 'ok':'error'),reviewRequired:r?.reviewRequired ?? false,error:r?.error}
 })
}
function characteristics(isin) {
 const record=AUTOMATED_ETF[isin] ?? {}, facts=getInstrumentFacts(isin)
 // Exact-share observations include the routing catalogue. The Amundi DICs
 // for FR0013412020 (13/07/2026) and FR0013412012 (05/06/2026) explicitly
 // permit capitalisation and/or distribution; an "Acc" name proves neither
 // an exclusive policy nor the absence of historical cash distributions.
 const policy=record.characteristics?.distribution
 return {index:record.characteristics?.index ?? facts.benchmark ?? (record.sectors?.basis==='index' ? record.sectors.index : null) ?? 'Indice exact non documenté',
  distribution:policy && !/and\/or|et\/ou/i.test(policy) ? policy : facts.distribution ?? 'À vérifier sur le DIC',
  record,facts}
}
const SHORT_NAMES = {'FR001400U5Q4':'Amundi PEA Monde','IE0002XZSHO1':'iShares World PEA','LU1681043599':'Amundi World CW8','FR0013412038':'Amundi MSCI Europe','FR0011550193':'BNP STOXX Europe 600','LU1681047236':'Amundi Euro STOXX 50','IE000DQLYVB9':'iShares S&P 500 PEA','FR0011871128':'Amundi PEA S&P 500','FR0011550185':'BNP S&P 500','FR0013412020':'Amundi PEA Émergents','FR001400ZGO4':'Amundi PEA Émergents S','FR0013412012':'Amundi PEA Asie Émergente'}
function fundTable(topic, selected) {
 const options=fundOptions(topic), allowed=new Set(options.map(o=>o.isin))
 const maxFunds=topic.id==='same-world'?2:3
 const isins=selected ?? options.slice(0,maxFunds).map(o=>o.isin)
 if(isins.length<2 || isins.length>maxFunds || new Set(isins).size!==isins.length || isins.some(isin=>!allowed.has(isin))) throw new Error(maxFunds===2?'Choisis deux parts World éligibles au PEA.':'Choisis deux ou trois parts PEA de cette famille.')
 const funds=isins.map(isin=>({isin,...characteristics(isin)}))
 const evidence=funds.flatMap(({isin,record,facts})=>{
  const ter=ETF_TER_EVIDENCE[isin]
  const identity=INSTRUMENT_REFERENCE_EVIDENCE[isin]
  return [source(`${isin} · part`,identity?.sourceUrls?.[0],identity?.checkedAt),...(record.characteristics?.detailsSource?[source(`${isin} · indice et revenus`,record.characteristics.detailsSource.url,record.characteristics.detailsSource.checkedAt)]:[]),source(`${isin} · frais`,ter.sourceUrls?.[0],ter.checkedAt),
   source(`${isin} · caractéristiques`,record.characteristics?.sourceUrl ?? facts.characteristicsSource?.url ?? record.sourceUrl,record.characteristics?.checkedAt ?? facts.characteristicsSource?.checkedAt),
   ...(record.aum ? [source(`${isin} · encours`,record.aum.sourceUrl ?? record.sourceUrl,record.aum.checkedAt,record.aum.asOf)] : [])]
 }).filter(e=>e.url)
 const rows=[['Indice',...funds.map(f=>f.index)],['Frais annuels',...funds.map(f=>`${formatEtfTer(f.isin)} %`)],['Revenus',...funds.map(f=>f.distribution)],['Encours',...funds.map(({record})=> record.aum ? `${number(record.aum.amount/1e6,0)} M ${record.aum.currency}\n${record.aum.scope==='fund'?'Fonds':'Part'} · ${date(record.aum.asOf)}` : 'Non publié')]]
 const perfs=funds.map(f=>f.record.performance)
 let performanceNote=''
 if(perfs.every(p=>p?.basis==='fund' && p.currency==='EUR' && /reinvest|total return/i.test(p.method ?? ''))) {
  const completed=Number(new Date().getUTCFullYear())-1
  const common=Object.keys(perfs[0].years).map(Number).filter(y=>y<=completed && perfs.every(p=>Number.isFinite(p.years[y]))).sort((a,b)=>b-a).slice(0,2).reverse()
  for(const year of common) rows.push([`${year} · EUR`,...perfs.map(p=>`${p.years[year]>=0?'+':''}${pct(p.years[year])}`)])
  if(common.length) {
   performanceNote='Rendements des parts en EUR, revenus réinvestis, frais des fonds inclus.'
   evidence.push(...funds.map(f=>source(`${f.isin} · performance`,f.record.performance.sourceUrl ?? f.record.sourceUrl,f.record.performance.checkedAt,f.record.performance.asOf)))
  }
 }
 const columns=funds.map(f=>`${SHORT_NAMES[f.isin] ?? getInstrumentName(f.isin)}\n${getPreferredInstrumentListing(f.isin)?.ticker ?? ''} · ${f.isin}`)
 const productFunds=funds.map(f=>({isin:f.isin,name:getInstrumentName(f.isin),shortName:SHORT_NAMES[f.isin] ?? getInstrumentName(f.isin),ticker:getPreferredInstrumentListing(f.isin)?.ticker ?? '',index:f.index,distribution:f.distribution,terLabel:formatEtfTer(f.isin),terPct:Number(formatEtfTer(f.isin).replace(',','.')),aum:f.record.aum}))
 return {columns,rows,funds:productFunds,sources:evidence,notes:[performanceNote,...(['europe','em'].includes(topic.fundGroup)?['Les indices diffèrent : comparer les expositions avant de comparer les rendements.']:[]),...(!performanceNote?['Pas d’année complète commune suffisamment documentée : aucune performance extrapolée.']:[])].filter(Boolean)}
}
function indexTable(topic) {
 const facts=topic.indices.map(id=>PRACTICAL_INDEX_FACTS[id])
 if(facts.some(f=>!f)) throw new Error('Composition d’indice indisponible.')
 const rows=[['Périmètre',...facts.map(f=>plain(f.markets ?? f.index))],['Titres',...facts.map(f=>number(f.constituents,0))],['Première ligne',...facts.map(f=>f.holdings?.length?`${plain(f.holdings[0][0])}\n${pct(f.holdings[0][1])}`:'Non publiée')],['Photographie',...facts.map(f=>date(f.asOf))]]
 return {columns:facts.map(f=>f.index),rows,sources:facts.map(f=>source(f.source?.label ?? f.index,f.source?.url,f.source?.checkedAt,f.asOf)).filter(s=>s.url),notes:['Compositions d’indices ; les photographies peuvent avoir des dates différentes.']}
}
export function validateScenario(input,mode='fees') {
 const s={...DEFAULT_SCENARIO,...input}
 const keys=mode==='switch'?['capital','feeA','feeB','tradeCost']:mode==='delay'?['capital','years','returnRate','feeA','delay']:['capital','years','returnRate','feeA','feeB']
 for(const key of keys) if(!Number.isFinite(s[key])) throw new Error('Tous les paramètres doivent être des nombres.')
 if(s.capital<=0 || s.capital>1e9 || keys.some(key=>key.startsWith('fee')&&(s[key]<0||s[key]>10)) || (mode==='switch'&&(s.tradeCost<0||s.tradeCost>s.capital)) || (mode!=='switch'&&(s.years<1||s.years>60||s.returnRate<=-100||s.returnRate>30)) || (mode==='delay'&&(s.delay<0||s.delay>s.years))) throw new Error('Vérifie le capital, la durée et les taux du scénario.')
 return s
}
export function calculateScenario(mode,input) {
 const s=validateScenario(input,mode)
 if(mode==='switch') {
  const saving=s.capital*(s.feeB-s.feeA)/100
  return {...s,saving,payback:saving>0?s.tradeCost/saving:null}
 }
 const grow=(years,fee)=>s.capital*((1+s.returnRate/100)*(1-fee/100))**years
 if(mode==='delay') return {...s,a:grow(s.years,s.feeA),b:grow(s.years-s.delay,s.feeA)}
 return {...s,a:grow(s.years,s.feeA),b:grow(s.years,s.feeB)}
}
function resourceTable(topic) {
 for(const isin of topic.peaRequired??[]) affirmInstrumentPea(isin,true,'Éligibilité PEA requise pour cette fiche')
 const funds=topic.products.map((isin,i)=>({isin,name:getInstrumentName(isin),record:AUTOMATED_ETF[isin],description:topic.descriptions[i]}))
 if(funds.some(f=>!f.record?.characteristics || !Number.isFinite(f.record.characteristics.terPct))) throw new Error('Caractéristiques du produit absentes.')
 return {columns:funds.map(f=>f.name),rows:[['ISIN',...funds.map(f=>f.isin)],['Exposition',...funds.map(f=>f.description)],['Frais annuels',...funds.map(f=>formatEtfTer(f.isin)+' %')]],
 sources:funds.map(f=>source(f.name,f.record.sourceUrl,f.record.characteristics.checkedAt)),
 notes:funds.filter(f=>Number.isFinite(f.record.characteristics.annualSwapRatePct)).map(f=>f.name+' : taux de swap annuel '+pct(f.record.characteristics.annualSwapRatePct)+' en supplément des frais de gestion.')}
}
export function buildSheet(id,settings={}) {
 const topic=topicById(id)
 let table={columns:topic.columns ?? [],rows:(topic.rows ?? []).map(row=>[...row]),sources:[],notes:[]}
 if(topic.mode==='resources') table=resourceTable(topic)
 if(topic.mode==='funds') table=fundTable(topic,settings.isins)
 if(topic.mode==='indices') table=indexTable(topic)
 if(topic.id==='pea-cto') {
  table.rows[1][1]=money(R.peaCeiling)
  table.rows[2][1]=`Après 5 ans : exonération d’IR sur les gains ; prélèvements sociaux ${pct(R.peaSocial)}`
  table.rows[2][2]=`PFU par défaut : ${pct(R.ctoTotal)} sur les gains réalisés ; option globale au barème`
  table.notes.push('Résident fiscal français ; régime général. Avant 5 ans : règles et exceptions spécifiques.')
 }
 if(topic.id==='av-cto') table.notes.push(`Après 8 ans, abattement annuel d’IR sur les gains retirés : ${money(R.avSingleAllowance)} (seul) ou ${money(R.avCoupleAllowance)} (couple imposé ensemble), tous contrats confondus ; prélèvements sociaux dus.`)
 if(topic.mode==='savings') {
  const savings=currentSavingsObservation()
  table.rows[1][1]=`Taux : ${pct(savings.rate)} · effet ${date(savings.effectiveAt ?? savings.asOf)}`
 }
 if(topic.mode==='gold') {
  const contract=INSURANCE.find(c=>c.id===(settings.contractId ?? 'linxea-spirit-2'))
  if(contract) {
   table.columns[0]=contract.name
   table.rows[2][1]=`UC : ${pct(contract.fees.units)}/an + support ; opérations selon barème`
   table.sources.push(source(`${contract.name} · frais`,contract.fees.sourceUrl ?? contract.sourceUrl,contract.checkedAt))
  }
  const supports=references.sources['gold-contract']
  if(supports?.listedIsins?.includes('FR0013416716') && supports?.contractIds?.includes(contract?.id)) {
   table.rows[0][1]=`Amundi Physical Gold\nFR0013416716 · contrat confirmé`
   table.rows[1][1]='Or physique ; exposition non couverte contre le change'
   const gold=AUTOMATED_ETF.FR0013416716
   if(Number.isFinite(gold?.characteristics?.terPct)) {
    table.rows[2][1]=`Contrat : ${pct(contract.fees.units)}/an ; ETC : ${pct(gold.characteristics.terPct)}/an`
    table.sources.push(source('FR0013416716 · frais',gold.characteristics.sourceUrl ?? gold.sourceUrl,gold.characteristics.checkedAt))
   }
  }
  if(supports?.contractIds?.includes(contract?.id)) table.rows[2][1]+=` ; transaction ETC ${pct(supports.transactionPct)} à l’achat et à la vente`
  if(!supports?.contractIds?.includes(contract?.id)) table.rows[0][1]='Support or à vérifier dans la liste du contrat ; accès non confirmé ici'
  table.notes.push('Disponibilité de l’ETC non déduite de la présence d’ETF ; un contrat peut proposer un autre support or.')
 }
 if(['fees','switch','delay'].includes(topic.mode)) {
  const c=calculateScenario(topic.mode,settings.scenario)
  if(topic.mode==='switch') table={...table,columns:['Ancien ETF','Nouvel ETF'],rows:[['Capital',money(c.capital),money(c.capital)],['Frais annuels',pct(c.feeB),pct(c.feeA)],['Économie annuelle','Sur capital constant',c.saving>0?money(c.saving):'Pas d’économie'],['Coût total du changement','Vente, achat et spread',money(c.tradeCost)],['Amortissement','Hors fiscalité',c.payback===null?'Non amorti':c.tradeCost===0?'Immédiat':`${number(c.payback,1)} ans`]]}
  else table={...table,columns:topic.mode==='fees'?['Scénario A','Scénario B']:['Investir maintenant','Investir plus tard'],rows:[['Capital initial',money(c.capital),money(c.capital)],['Durée investie',`${c.years} ans`,`${topic.mode==='delay'?c.years-c.delay:c.years} ans`],['Frais annuels',pct(c.feeA),pct(topic.mode==='delay'?c.feeA:c.feeB)],['Capital final',money(c.a),money(c.b)],['Écart',money(c.a-c.b),'Entre les deux scénarios']]}
  if(topic.mode==='switch') table.notes.push('Capital constant, écart de frais constant ; courtage et spread saisis, hors fiscalité et suivi de l’indice.')
  else table.notes.push(`Simulation : rendement brut constant ${pct(c.returnRate)}, frais annuels appliqués au capital, hors courtage et fiscalité${topic.mode==='delay'?'; somme en attente supposée non rémunérée':''}.`)
 }
 const sources=[...getSources(topic),...table.sources]
 const unique=sources.filter((s,i)=>sources.findIndex(t=>t.url===s.url && t.label===s.label)===i)
 const warnings=unique.filter(s=>s.status==='error'||s.reviewRequired).map(s=>`${s.label} : ${s.reviewRequired?'source modifiée, explication à vérifier':'dernier contrôle en échec, dernière observation conservée'}`)
 if(table.rows.every(row=>row.length===2)) table={...table,columns:[table.columns[1]],rowLabel:table.columns[0]}
 // Missing evidence (no URL or no control date) blocks publication; a changed source only warns, the text stays publishable with its notice.
 return {...topic,...table,sources:unique,warnings,blocked:unique.some(s=>!s.url || !s.checkedAt),notes:[...table.notes],takeaway:topic.takeaway}
}
// Les titres des sélections restent inchangés sur les visuels.
const resourceOpenings = {
  'nasdaq-equal-selection': 'Que devient ton Nasdaq-100 si chaque entreprise pèse autant que les autres ?',
  'small-value-global-selection': 'Tu as déjà un ETF World. Quelles petites entreprises peux-tu y ajouter ?',
  'ibonds-2028-2029-selection': 'Un ETF obligataire arrive à échéance en 2028, l’autre en 2029. Qu’est-ce qui change ?',
  'cloud-robotics-batteries-selection': 'Cloud, robotique, batteries… quelles entreprises se cachent derrière ces ETF ?',
  'property-world-europe-selection': 'Immobilier coté en Europe ou dans le monde, où se trouvent les sociétés que tu achètes ?',
  'cash-pea-cto': 'PEA ou CTO, comment placer tes liquidités au taux du marché monétaire ?',
  'small-europe-world': 'Pour les petites entreprises, tu restes en Europe ou tu élargis aux autres pays développés ?',
  'uranium-nuclear-chain': 'Uranium et nucléaire, dans quelles activités ces deux ETF investissent-ils ?',
  'commodity-contracts-equities': 'Avec un ETF matières premières, achètes-tu des contrats ou des actions de groupes miniers ?',
  'autonomy-broad-europe': 'Qu’achètes-tu de différent avec un ETF sur l’autonomie stratégique de l’Europe ?',
  'platinum-palladium': 'Platine ou palladium, qu’est-ce que tu détiens quand tu achètes un ETC ?',
  'copper-platinum-palladium': 'Cuivre, platine, palladium… dans quels cas ton placement repose-t-il sur du métal physique ?'
}

export function buildTweet(sheet) {
 if(sheet.mode==='resources') return [(resourceOpenings[sheet.id] ?? sheet.hook)+' 👇','🔖 Sauvegarde ce tweet',...sheet.columns.map((name,i)=>[name,...sheet.rows.map(row=>row[0]+' : '+row[i+1])].join('\n')),sheet.takeaway,...sheet.notes,'💬 '+sheet.question].join('\n\n')
 if(sheet.mode==='funds') return buildFundTweet(sheet)
 const editorial=PRACTICAL_EDITORIAL[sheet.id]
 if(!editorial) throw new Error(`Texte de fiche manquant : ${sheet.id}`)
 const blocks=practicalTweetBlocks(sheet,editorial)
 return [editorial.hook+' 👇','🔖 Sauvegarde ce tweet',...blocks,PRACTICAL_EXAMPLES[sheet.id],editorial.closing,...sheet.notes].filter(Boolean).join('\n\n')
}


// Only consider the sources retained by the selected sheet.
export function publicationIssues(sources) {
 return sources.flatMap(source=>{
  const blocked=!source.url || !source.checkedAt
  const reason=blocked ? [!source.url && 'source manquante', !source.checkedAt && 'date inconnue'].filter(Boolean).join(', ')
   : source.status==='error' ? 'dernier contrôle en échec, observation conservée'
   : source.reviewRequired ? 'source modifiée, explication à vérifier' : ''
  return reason ? [{source,blocked,reason}] : []
 })
}

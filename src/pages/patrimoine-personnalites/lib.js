import {profile} from './profiles.js'
import { position } from './position.js'
import { types, qualities } from './data.js'

export const euro = n => Number.isFinite(n) ? n.toLocaleString('fr-FR',{maximumFractionDigits:2})+' €' : 'Inconnu'
export const day = date => date.split('-').reverse().join('/')
const positive = n => Number.isFinite(n) && n > 0
const money = n => Number.isFinite(n) && n >= 0
const share = n => positive(n) && n <= 1

// Seuls les droits économiques proportionnels permettent cette approximation.
export function sci({assets,debt,rights,proportional}) {
  if (!proportional || !money(assets) || !money(debt) || debt>assets ||
      !rights?.length || !rights.every(share)) return null
  return rights.reduce((net,right)=>net*right,assets-debt)
}

export function holding(r,date) {
  if (!Number.isSafeInteger(r.quantity) || !positive(r.quantity) ||
      !Number.isSafeInteger(r.totalShares) || !share(r.fraction) ||
      r.quantity/r.totalShares !== r.fraction || !positive(r.price) || r.priceDate !== date ||
      !r.quoteCurrency || !positive(r.fx) ||
      (r.quoteCurrency==='EUR' ? r.fx!==1 : r.fxDate!==date)) return null
  return r.quantity*r.price*r.fx
}

export function balance(period) {
  const keys = new Set()
  let assets=0, debts=0
  for (const row of period.rows) {
    const key=row.exposure || row.key
    if (!key || keys.has(key) || !types.includes(row.type) || !share(row.fraction) ||
      (row.date && row.date!==period.date) || (row.scope && row.scope!==period.scope) ||
      (row.settled && (row.type!=='Dettes'||row.amount!==0)) || row.underlying || row.nominal!=null) return null
    keys.add(key)
    // Montants déjà attribués, jamais une seconde multiplication.
    if (row.sci && (row.type!=='Parts de sociétés' || row.sci.basis!=='parts déclarées' ||
        row.sci.valueOfRights!==row.amount || row.sci.provenFraction!==row.fraction)) return null
    const value = row.type==='Titres' ? holding(row,period.date) : row.amount
    if (!money(value)) return null
    if (row.type==='Dettes') debts+=value
    else assets+=value
  }
  if (!period.assetsComplete || !period.debtsComplete || !period.rows.length ||
      (!period.rows.some(r=>r.type==='Dettes') && !period.noDebtConfirmed)) return null
  return {assets,debts,net:assets-debts}
}

function declaration(d) {
  const {name,date,values,lineCount,url}=d
  if (!name || !d.ballot || !/^BR[0-9]{12}$/.test(d.id) || d.currency!=='BRL' ||
      !['2014-10-05','2018-10-07','2022-10-02'].includes(date) ||
      !d.generated || !d.collected || !d.updated || d.generated>d.collected ||
      url!=='https://dadosabertos.tse.jus.br/dataset/candidatos-'+date.slice(0,4) ||
      !Array.isArray(values) || !lineCount || lineCount!==values.length ||
      !values.every(n=>Number.isSafeInteger(n)&&n>=0)) return null
  const cents=values.reduce((sum,n)=>sum+n,0)
  if (!Number.isSafeInteger(cents) || cents<=0) return null
  const value=(cents/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' R$'
  const scope='Brésil'
  const title='Biens bruts déclarés'
  const limit='Les dettes ne sont pas déduites.'
  const credit='TSE · CC BY'
  const cards=[['Présidentielle du '+day(date),value,lineCount+' lignes déclarées','Montants en réaux brésiliens']]
  const tweet=`Pour la présidentielle brésilienne de ${date.slice(0,4)}, ${name} a déclaré des biens pour ${value}.

Biens bruts déclarés · ${lineCount} lignes en réaux brésiliens. ${limit}

Source · ${credit} ${url}`
  const alt=[name,title,scope,...cards.flat(),limit,credit].join(' · ')
  return {name,title,scope,limit,cards,credit,alt,tweet,cents,value,banner:'DÉCLARATION · BRL',
    key:[d.id,d.version,'Biens déclarés',date,scope].join('|')}
}

function ownership(d) {
  const {name,company,holder,quantity,totalShares,date,bps,url}=d
  if(!name || !company || !holder || !Number.isSafeInteger(quantity) || !positive(quantity) ||
    !Number.isSafeInteger(totalShares) || totalShares<quantity || !positive(bps) ||
    Math.round(10000*quantity/totalShares)!==bps || date!==d.periods[0].date ||
    date>d.published || d.published>d.collected || !url?.startsWith('https://www.sec.gov/Archives/edgar/')) return null
  const value=(bps/100).toLocaleString('fr-FR',{minimumFractionDigits:2})+' %'
  const count=quantity.toLocaleString('fr-FR')
  const total=totalShares.toLocaleString('fr-FR')
  const title='Actions ordinaires de '+company
  const stamp=(d.id==='FR-BETTENCOURT'?'Selon l’offre du ':'Au ')+day(date)
  const limit='Ce chiffre ne mesure pas une fortune personnelle.'
  const scope='France'
  const credit='SEC · EDGAR'
  const cards=[[stamp,value,holder,count+' actions sur '+total]]
  const subject={
    'FR-NIEL':'Atlas Investissement, contrôlé par la famille Niel, détenait',
    'FR-DASSAULT':'Le GIMD, détenu par la famille Dassault, possédait',
    'FR-PEUGEOT':'Établissements Peugeot Frères détenait via Peugeot 1810',
    'FR-BETTENCOURT':'la famille Bettencourt, Téthys comprise, détenait',
    'FR-ARNAULT':'le groupe Arnault détenait directement et indirectement'
  }[d.id]
  if(!subject) return null
  const tweet=`${company} · ${name}

${stamp}, ${subject} ${value} des actions ordinaires (${count} sur ${total}).
${limit}

Source · ${credit} ${url}`
  const alt=[name,title,...cards.flat(),limit,credit].join(' · ')
  return {name,title,scope,credit,cards,limit,value,count,total,tweet,alt,banner:'ACTIONNARIAT',
    key:[d.id,d.version,'Actionnariat',date,company].join('|')}
}

export function angles(d) {
  if(d.reports||d.security)return [d.reports?'Déclaration historique':'Titres détenus']
  if (!d.demo && d.id.startsWith('FR-')) return ['Actionnariat']
  if (!d.demo && d.quality===qualities[0]) return ['Biens déclarés']
  if (d.quality!==qualities[0]) return [d.quality===qualities[1]?'Participation':'Estimation']
  return [...(d.periods.length===2?['Évolution']:[]),'Portrait','Ventilation']
}

export function prepare(d,angle,index=0) {
  if (!d || d.suspension || d.restricted || d.withdrawn || !angles(d).includes(angle)) return null
  if (d.conflicts?.length) return {warning:'Pièces à examiner — '+d.conflicts.join(' / ')}
  if(d.reports||d.security)return index===0?profile(d):null
  if (!d.demo && angle==='Actionnariat') return index===0 ? ownership(d) : null
  if (!d.demo && angle==='Biens déclarés') return index===0 ? declaration(d) : null
  if (!d.demo) return angle==='Participation' && index===0 ? position(d) : null
  const p=d.periods[index]
  if (!p || d.currency!=='EUR' || !d.method || !d.limit || !d.organization) return null
  const name=d.name, date=day(p.date), scope=p.scope
  const r=p.rows[0]
  let title,body,cards
  if(angle==='Évolution'){
    const [a,b]=d.periods
    const basis=x=>JSON.stringify([x.scope,x.method||d.method,x.rows.map(y=>[y.key,y.type,y.fraction]).sort()])
    if(a.date>=b.date || basis(a)!==basis(b)) return {warning:'Dates, méthode ou périmètre différents. Comparaison suspendue.'}
    const totals=d.periods.map(balance)
    if(totals.includes(null)) return null
    title='Patrimoine déclaré'
    cards=totals.map((v,i)=>[day(d.periods[i].date),euro(v.net),'Actifs · '+euro(v.assets),'Dettes · '+euro(v.debts)])
    body=`🇫🇷 Quel patrimoine net ${name} a-t-elle déclaré en début et en fin de mandat ?\n\n${cards.map(c=>c[0]+' → '+c[1]).join('\n')}`
  } else if(angle==='Participation'){
    const value=holding(r,p.date)
    if(value===null || r.type!=='Titres' || p.rows.length!==1) return null
    const part=r.fraction.toLocaleString('fr-FR',{style:'percent',maximumFractionDigits:6})
    title='Valeur de sa participation'
    cards=[['Cours du '+date,euro(value),part+' · '+r.key,r.quantity.toLocaleString('fr-FR')+' titres à '+euro(r.price*r.fx)]]
    body=`${name} détient ${part} du capital de la société ${r.key}.\n\nAu cours du ${date}, cette participation valait ${euro(value)}.`
  } else if(angle==='Estimation'){
    if(!money(r.low)||!money(r.high)||r.low>r.high||p.rows.length!==1) return null
    title='Estimation de '+d.organization
    cards=[[date,euro(r.low)+' à '+euro(r.high),r.key,d.method]]
    body=`Que vaut la collection de la famille de ${name} ?\n\nEn ${p.date.slice(0,4)}, ${d.organization} l’a estimée entre ${euro(r.low)} et ${euro(r.high)}. Méthode retenue · ${d.method}.`
  } else {
    const v=balance(p)
    if(!v) return null
    title=angle==='Portrait'?'Patrimoine net déclaré':'Ventilation du patrimoine'
    const lines=p.rows.map(x=>x.type+' · '+euro(x.amount))
    cards=[[date,euro(v.net),...angle==='Portrait'?['Actifs · '+euro(v.assets),'Dettes · '+euro(v.debts)]:lines]]
    body=`${name} a déclaré un patrimoine net de ${euro(v.net)} au ${date}.\n\n${cards[0].slice(2).join('\n')}`
  }
  const credit='cas fictif '+d.id
  const tweet=(d.demo?'Démonstration · ':'')+body+'\n\n'+d.limit+'\n\nSource — '+credit
  return {title,name,scope,cards,tweet,credit,demo:d.demo,limit:d.limit,
    alt:[d.demo?'Démonstration':'',title,name,scope,...cards.flat(),d.limit].filter(Boolean).join('. '),
    key:[d.id,d.version,angle,angle==='Évolution'?d.periods.map(x=>x.date).join('/'):p.date,scope].join('|')}
}

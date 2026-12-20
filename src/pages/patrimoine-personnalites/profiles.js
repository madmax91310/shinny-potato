const dateLabel=s=>s.split('-').reverse().join('/')
const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
const money=n=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' €'
const digest=s=>/^[a-f0-9]{64}$/.test(s)
const sum=values=>values.reduce((a,b)=>a+b,0)

function statement(d){
  const {name,reports,title,unit,hook}=d
  const jo=d.id.startsWith('JO-')
  const pair=d.id==='JO-MACRON'
  if(d.currency!=='EUR'||!unit||!title||reports.length!==(pair?2:1)||reports.at(-1).date!==d.date||
    !reports.every(r=>valid(r.date)&&r.date<=d.collected&&r.values?.length&&
      r.values.every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isSafeInteger(sum(r.values))&&
      (jo?valid(r.published)&&r.published>=r.date&&r.published<=d.collected&&
        r.url?.startsWith('https://politique.pappers.fr/document/')&&r.url.endsWith('JORFTEXT'+r.ref):
        valid(r.filed)&&valid(r.captured)&&r.date<=r.filed&&r.filed<=r.captured&&r.captured<=d.collected&&
        digest(r.sha256)&&r.url?.startsWith('https://raw.githubusercontent.com/louispaulet/hatvp-archive-wayback-machine/')&&
        r.lines?.length===r.values.length&&new Set(r.lines).size===r.lines.length&&
        r.lines.every(n=>Number.isInteger(n)&&n>0))))return null
  if(pair&&(reports[0].ref!=='000034674118'||reports[1].ref!=='000045682754'||reports[0].date>=d.date))return null
  const cards=reports.map(r=>[
    (jo?'Décl. du ':r.date===r.filed?'Dépôt du ':'Valeur au ')+dateLabel(r.date),
    money(sum(r.values)),unit,...(pair?[]:[r.values.length===1?'Une ligne déclarée':r.values.length+' lignes additionnées'])
  ])
  const credit=jo?'Journal officiel':'HATVP · ADEL'
  const limit=pair?'Comparaison limitée à ce prêt.':'Ce poste ne donne pas le patrimoine net.'
  const body=cards.map(([stamp,value])=>stamp.replace('Décl. du','Déclaration du')+' · '+value).join('\n')
  const tweet=hook+'\n\n'+name+' · '+title+'\n'+unit+'\n'+body+'\n'+limit+'\n\n'+credit+'\n'+reports.map(r=>r.url).join('\n')
  return {cards,title,credit,limit,tweet,banner:'DÉCLARATION · EUR',scope:'France',value:cards.at(-1)[1]}
}

function shares(d){
  const {quantity,name,company,asset,date,published,url,hook}=d
  if(!company||!asset||!d.owner||!Number.isFinite(quantity)||quantity<=0||
    !Number.isSafeInteger(Math.round(quantity*1000))||Math.round(quantity*1000)/1000!==quantity||
    !Number.isInteger(d.row)||d.row<1||!digest(d.sha256)||!valid(published)||date>published||published>d.collected||
    !/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+\.xml$/.test(url))return null
  const value=quantity.toLocaleString('fr-FR',{maximumFractionDigits:3})
  const title='Participation dans '+company
  const stamp=dateLabel(date)
  const cards=[['Au '+stamp,value,'Actions '+asset,'Détention directe']]
  const credit='SEC · Form '+d.document
  const limit='Ce bloc ne mesure pas la fortune totale.'
  const tweet='📊 '+name+' · Participation directe dans '+company+'\n\n'+hook+'\nLe '+stamp+', le solde déclaré était de '+value+' actions '+asset+'.\n\n'+credit+' '+url
  return {cards,title,credit,limit,tweet,value,banner:'ACTIONS EN DIRECT',scope:'Titres'}
}

export function profile(d){
  if(!d.name||!d.hook||!valid(d.collected)||!valid(d.date)||!d.detail)return null
  const m=d.reports?statement(d):shares(d)
  if(!m)return null
  const alt=[d.name,m.title,...m.cards.flat(),m.limit,m.credit].join(' · ')
  return {...m,name:d.name,alt,key:[d.id,d.version,m.title,d.date].join('|')}
}

import {storyFor,ecb} from './stories.js'
const dateLabel=s=>s.split('-').reverse().join('/')
const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
const money=n=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' €'
const digest=s=>/^[a-f0-9]{64}$/.test(s)
const sum=values=>values.reduce((a,b)=>a+b,0)

function statement(d){
  const {reports,title,unit}=d
  const jo=d.id.startsWith('JO-')
  const macron=d.id==='JO-MACRON'
  if(d.currency!=='EUR'||!unit||!title||reports.length!==(macron?3:1)||reports.at(-1).date!==d.date||
    !reports.every(r=>valid(r.date)&&r.date<=d.collected&&r.values?.length&&
      (!r.borrowed||(r.borrowed.length===r.values.length&&r.borrowed.every(n=>Number.isSafeInteger(n)&&n>0)))&&
      r.values.every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isSafeInteger(sum(r.values))&&
      (jo?valid(r.published)&&r.published>=r.date&&r.published<=d.collected&&
        (r.archive?macron&&r.archive==='https://echanges.dila.gouv.fr/OPENDATA/JORF/JORF_20261219-212351.tar.gz'&&r.ref==='000055295764'&&digest(r.sha256)&&valid(r.signed)&&r.date<=r.signed&&r.signed<=r.published&&
          r.url==='https://www.legifrance.gouv.fr/jorf/id/JORFTEXT'+r.ref&&
          [r.purchaseCents,r.liabilitiesCents,r.percent].every(n=>Number.isSafeInteger(n)&&n>0):
          r.url?.startsWith('https://politique.pappers.fr/document/')&&r.url.endsWith('JORFTEXT'+r.ref)):
        valid(r.filed)&&valid(r.captured)&&r.date<=r.filed&&r.filed<=r.captured&&r.captured<=d.collected&&
        digest(r.sha256)&&r.url?.startsWith('https://raw.githubusercontent.com/louispaulet/hatvp-archive-wayback-machine/')&&
        r.lines?.length===r.values.length&&new Set(r.lines).size===r.lines.length&&
        r.lines.every(n=>Number.isInteger(n)&&n>0))))return null
  if(macron&&(!reports.every(r=>Number.isSafeInteger(r.surrenderCents))||reports[0].ref!=='000034674118'||reports[1].ref!=='000045682754'||!reports[2].archive||reports[0].date>=reports[1].date||reports[1].date>=d.date))return null
  return true
}

function shares(d){
  const {quantity,company,asset,date,published,url}=d
  if(!company||!asset||!d.owner||!Number.isFinite(quantity)||quantity<=0||
    !Number.isSafeInteger(Math.round(quantity*1000))||Math.round(quantity*1000)/1000!==quantity||
    !Number.isInteger(d.row)||d.row<1||!digest(d.sha256)||!valid(published)||date>published||published>d.collected||
    !/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+\.xml$/.test(url))return null
  if(d.id==='SEC1494730'&&(d.schedule!=='https://www.sec.gov/Archives/edgar/data/1318605/000110465926075203/primary_doc.xml'||d.award+d.moves?.[0]?.count-d.moves?.[1]?.count!==quantity))return null
  if(d.id==='SEC1033331'&&d.moves?.[0]?.count!==d.moves?.[1]?.count+d.moves?.[2]?.count)return null
  return d.moves?.length&&d.moves.every(x=>Number.isSafeInteger(x.count)&&x.count>0&&
    (x.usd==null?x.usdPerEuro==null:Number.isFinite(x.usd)&&x.usd>0&&Number.isFinite(x.usdPerEuro)&&x.usdPerEuro>0))
}

// Les URL comptent pour 23 caractères sur X. Marge pour les emojis et les espaces fines.
const size=s=>s.replace(/https:\S+/g,'x'.repeat(23)).replace(/[\u1100-\u1fff\u200e-\u200f\u2020-\u2031\u2038-\u{10ffff}]/gu,'xx').length
function thread(parts){
  const blocks=[]
  for(const part of parts){
    const joined=blocks.at(-1)+'\n\n'+part
    if(blocks.length&&size(joined)<=275)blocks[blocks.length-1]=joined
    else blocks.push(part)
  }
  if(blocks.length>2&&size(blocks.at(-1))<140){
    const prior=blocks.at(-2).split('\n\n')
    if(prior.length>1&&size(prior.at(-1))+size(blocks.at(-1))<=273){
      blocks[blocks.length-1]=prior.pop()+'\n\n'+blocks.at(-1)
      blocks[blocks.length-2]=prior.join('\n\n')
    }
  }
  return blocks
}

export function profile(d){
  if(!d.name||!valid(d.collected)||!valid(d.date)||!d.detail||!(d.reports?statement(d):shares(d)))return null
  const jo=d.id.startsWith('JO-')
  const macron=d.id==='JO-MACRON'
  const r=d.reports?.at(-1)
  const date=dateLabel(d.date)
  const stamp=macron?'Parts au '+date:
    (jo?'Déclaration du ':r?.filed===d.date?'Dépôt du ':d.table==='nonDerivativeHolding'?'Rapport au ':'Au ')+date
  const amount=r?money(sum(r.values)):d.quantity.toLocaleString('fr-FR',{maximumFractionDigits:3})
  const story=storyFor(d,date,amount)
  if(!story)return null
  const [title,label,value,one,two,limit,body]=story
  const credit=r?(jo?'Journal officiel':'HATVP · ADEL'):'SEC · Form '+d.document
  const prices=d.moves?.filter(x=>x.usd!=null)||[]
  const references=(d.reports||[d]).map(x=>x.url)
  const rates=prices.map(x=>dateLabel(x.date||d.date)+' · '+x.count.toLocaleString('fr-FR')+' × '+x.usd.toLocaleString('fr-FR',{maximumFractionDigits:4})+' USD ÷ '+x.usdPerEuro.toLocaleString('fr-FR',{maximumFractionDigits:4}))
  const sources=[credit,...references]
  if(d.schedule)sources.push(d.schedule)
  if(prices.length)sources.push('Conversion au taux BCE du jour de chaque opération, arrondie à l’euro.',ecb)
  const paragraphs=[...body.split('\n\n'),sources.join('\n')]
  const cards=[[stamp,value,label,one,two]]
  const alt=(d.suspension?'Aperçu privé suspendu. ':'')+`${d.name}. ${title}. ${stamp}. ${label} : ${value}. ${one}. ${two}. ${limit}. Source : ${credit}.`
  // Préserver les clés d’historique, même si le titre éditorial change.
  const key=[d.id,d.version,d.title||'Participation dans '+d.company,d.date].join('|')
  return {name:d.name,title,credit,limit,alt,key,value,cards,rates,editorial:true,suspended:!!d.suspension,
    tweet:paragraphs.join('\n\n'),blocks:thread(paragraphs),banner:r?'PATRIMOINE':'ACTIONNARIAT'}
}

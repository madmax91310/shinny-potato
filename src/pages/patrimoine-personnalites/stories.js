const number=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:4})
const euros=n=>(n/100).toLocaleString('fr-FR',{minimumFractionDigits:n%100?2:0})+' €'
const percent=(part,total)=>number(Math.round(1000*part/total)/10)+' %'
export const ecb='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip'
import stories from './stories.json' with {type:'json'}
const date=s=>s.split('-').reverse().join('/')

// Montants des déclarations en centimes. Le dépôt ne date pas le relevé.
function declaration(d,r){
  const [a,b,c]=r.values.map(euros)
  const [start,second]=r.borrowed?.map(euros)??[]
  const [opened,later]=r.opened??[]
  const total=r.values.reduce((x,y)=>x+y)
  const fields={a,b,c,start,second,opened,later,filed:r.filed&&date(r.filed)}
  if(d.id==='JO-MACRON'){
    const [first,second]=d.reports
    return {firstDate:date(first.date),priorDebt:euros(first.values[0]),priorPolicy:euros(first.surrenderCents),
      secondDate:date(second.date),debt:euros(second.values[0]),policy:euros(second.surrenderCents),
      drop:euros(first.values[0]-second.values[0]),gain:euros(second.surrenderCents-first.surrenderCents),
      latestPolicy:euros(r.surrenderCents),purchase:euros(r.purchaseCents),percent:number(r.percent)+' %',
      liabilities:euros(r.liabilitiesCents)}
  }
  if(d.id==='DSP22430'){
    const parts=[...r.values].sort((x,y)=>y-x)
    const pair=parts[0]+parts[1]
    return {smallest:euros(parts.at(-1)),largest:euros(parts[0]),runnerUp:euros(parts[1]),
      topTwo:euros(pair),others:euros(total-pair),weight:percent(pair,total)}
  }
  if(d.id==='DSP29059')fields.gap=euros(total-1000*100*12*100)
  if(r.values.length===2)fields.share=percent(r.values[1],total)
  if(r.borrowed){
    fields.borrowed=euros(r.borrowed.reduce((x,y)=>x+y))
    fields.difference=euros(r.borrowed[0]-total)
    fields.ratio=percent(total,r.borrowed[0])
  }
  return fields
}

// Seules les opérations chiffrées dans le récit sont converties, chacune au taux du jour.
function shares({quantity,moves,asset,company,published,award}){
  const [a,b,c]=moves.map(x=>number(x.count))
  const priced=moves.filter(x=>x.usd!=null)
  const first=moves[0].count
  const second=moves[1]?.count??0
  return {award:award&&number(award),intermediate:number(quantity+first-second),a,b,c,company,asset,published:date(published),firstDay:moves[0].date&&date(moves[0].date),
    price:moves[0].usd&&number(moves[0].usd),after:number(quantity+first),sold:percent(first,quantity+first),
    combined:number(first+second),net:number(first-second),converted:number(first/1500),
    amount:priced.length?number(Math.round(priced.reduce((s,x)=>s+x.count*x.usd/x.usdPerEuro,0)))+' €':null}
}

export function storyFor(d,stamp,value){
  const story=stories[d.id]
  if(!story)return null
  const fields={name:d.name,stamp,value,...(d.reports?declaration(d,d.reports.at(-1)):shares(d))}
  const render=s=>s.replace(/\{(\w+)\}/g,(_,key)=>fields[key])
  const lines=[story.title,story.label,story.value,story.detail,story.second,story.limit,story.paragraphs.join('\n\n')].map(render)
  return lines.some(s=>/undefined|null|NaN|Infinity|[{}]/.test(s))?null:lines
}

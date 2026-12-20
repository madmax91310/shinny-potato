const number = new Intl.NumberFormat('fr-FR')
const usd = new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})
const dollars = cents => usd.format(cents/100)+' $'
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s)

// Form 4, tableau I. Les lignes de détention ne sont pas des transactions.
const blocks = {
  AMZN:['D',null,'En direct','Jeff Bezos déclarait en direct'],
  CRM:['D','F2','Bloc direct','Marc Benioff déclarait en son nom ou via son trust'],
  TSLA:['I','F2','Trust','Le trust administré par Elon Musk détenait'],
  NFLX:['D','F22','Trust','Le trust familial administré par Reed Hastings détenait'],
  NVDA:['D','F10','Trust','Le trust coadministré par Jensen Huang détenait']
}

export function position(d) {
  const {name,company,id,date,quantity,priceCents,form,quote,collected}=d
  const cents=quantity*priceCents
  const [direction,note,scope,line]=blocks[id]||[]
  const separate=id==='NVDA'||id==='NFLX'
  const trust=separate || id==='TSLA'
  const titles={NFLX:'Actions du trust familial',NVDA:'Actions du trust coadministré',
    TSLA:'Actions du trust révocable',CRM:'Bloc en nom propre ou via le trust',AMZN:'Actions détenues en direct'}
  if (!name || !company || !id || !validDate(date) || !validDate(collected) ||
      !form?.owner || !form.cik || !Number.isInteger(form.row) || form.row<1 ||
      !line || !line.includes(name) || form.direction!==direction || (form.note??null)!==note ||
      !Number.isSafeInteger(form.volume) || form.volume<=0 || quantity===form.volume ||
      (separate ? form.holding!==1 || quantity===form.balance : form.holding!=null || quantity!==form.balance) ||
      d.currency!=='USD' || ![quantity,priceCents,cents].every(v=>Number.isSafeInteger(v)&&v>0) ||
      ![form,quote].every(s=>s && validDate(s.published) && s.published>=date && s.published<=collected &&
        /^[a-f0-9]{64}$/.test(s.sha256) && /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+$/.test(s.url)) ||
      !form.url.endsWith('.xml') || !quote.url.endsWith('.htm')) return null
  const when=date.split('-').reverse().join('/')
  const count=number.format(quantity), price=dollars(priceCents), value=dollars(cents)
  const title=titles[id]
  const limit=trust?'La part personnelle ne peut pas en être déduite.':'Ce montant ne couvre que ce bloc d’actions.'
  const cards=[['Clôture du '+when,value,company+' · '+id,count+' actions à '+price]]
  const credit='SEC · Form 4 et 424B2'
  const tweet=`${line} ${count} actions ${company} le ${when}.\n\nÀ ${price} en clôture, ce bloc valait ${value}.\n\n${limit}\n\nSources SEC\n${form.url}\n${quote.url}`
  const alt=[name,title,'USD',...cards.flat(),limit,credit].join(' · ')
  return {name,title,scope,limit,cards,credit,alt,tweet,cents,count,price,value,
    key:[id,d.version,'Participation',date,scope].join('|')}
}

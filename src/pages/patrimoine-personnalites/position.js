const number = new Intl.NumberFormat('fr-FR')
const usd = new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})
const dollars = cents => usd.format(cents/100)+' $'
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s)

export function position(d) {
  const {name,company,id,date,quantity,priceCents,form,quote,collected}=d
  const cents=quantity*priceCents
  const direct=form?.direction==='D'
  if (!name || !company || !id || !validDate(date) || !validDate(collected) ||
      !form?.owner || !form.cik || !Number.isInteger(form.row) || form.row<1 ||
      (!direct && !(form.direction==='I' && id==='TSLA' && form.cik==='0001494730')) ||
      d.currency!=='USD' || ![quantity,priceCents,cents].every(v=>Number.isSafeInteger(v)&&v>0) ||
      ![form,quote].every(s=>s && validDate(s.published) && s.published>=date && s.published<=collected &&
        /^[a-f0-9]{64}$/.test(s.sha256) && /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+$/.test(s.url)) ||
      !form.url.endsWith('.xml') || !quote.url.endsWith('.htm')) return null
  const when=date.split('-').reverse().join('/')
  const count=number.format(quantity), price=dollars(priceCents), value=dollars(cents)
  const title='Valeur de la participation'
  const scope=direct?'En direct':'Via un trust'
  const limit=direct?'Seules les actions détenues en direct sont comptées.':'Le bloc du trust ne mesure pas la fortune personnelle.'
  const line=direct?name+' déclarait en direct':name+' déclarait via un trust'
  const cards=[['Clôture du '+when,value,company+' · '+id,count+' actions à '+price]]
  const credit='SEC · Form 4 et 424B2'
  const tweet=`Le ${when}, ${line} ${count} actions ${company}.\n\nÀ ${price} à la clôture, ce bloc valait ${value}.\n\n${limit}\n\nSources SEC\n${form.url}\n${quote.url}`
  const alt=[name,title,scope,...cards.flat(),limit,credit].join(' · ')
  return {name,title,scope,limit,cards,credit,alt,tweet,cents,count,price,value,
    key:[id,d.version,'Participation',date,scope].join('|')}
}

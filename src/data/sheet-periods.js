import monthly from './automated-etf-monthly.json' with {type:'json'}
import fx from './monthly-fx.json' with {type:'json'}
import reports from './etf-sheet-periods.json' with {type:'json'}

const offsets=[1,3,12]
function end(month,offset=0) {
  const [year,m]=month.split('-').map(Number)
  return new Date(Date.UTC(year,m-offset,0)).toISOString().slice(0,10)
}
export function fromLevels(row) {
  const levels=new Map(row.points)
  const month=row.periodEnd
  const last=levels.get(month)
  const values=offsets.map(n=>{
    const start=levels.get(end(month,n).slice(0,7))
    return last>0 && start>0 ? (last/start-1)*100 : null
  })
  return {values,asOf:end(month),currency:row.currency,checkedAt:row.checkedAt,
    method:row.field==='adjclose'?'Yahoo Finance · cours ajustés '+row.ticker+' '+row.mic:'Valeur liquidative, revenus réinvestis'}
}
export function convertPeriods(period,currency,rates=fx.months) {
  const {values,asOf,currency:base,checkedAt,method}=period
  const month=asOf.slice(0,7)
  function cross(m) {
    const row=rates[m]?.rates
    return row?.[currency]>0 && row[base]>0 ? row[currency]/row[base] : null
  }
  const converted=values.map((v,i)=>{
    if(!Number.isFinite(v) || v < -100) return null
    if(base===currency) return v
    const a=cross(end(month,offsets[i]).slice(0,7)),b=cross(month)
    return a && b ? ((1+v/100)*b/a-1)*100 : null
  })
  return {asOf,currency,checkedAt,values:converted,method:method+(currency===base?'':' · conversion BCE depuis '+base)}
}
export function sheetPeriods(isin,provider,performance) {
  const options=[]
  const report=reports[isin]
  if(report) options.push({...report,method:provider+(report.source.startsWith('https://etf.deutsche-am.com/')?
    ' · valeurs liquidatives de la part capitalisante':' · rendement de la part')})
  const rows=performance?.observations || []
  const labels=['1 mois','3 mois','1 an']
  const asOf=rows.find(x=>labels.includes(x.label))?.asOf
  if(asOf && asOf===end(asOf.slice(0,7)) && performance.checkedAt) {
    options.push({asOf,currency:performance.currency,checkedAt:performance.checkedAt,method:provider+' · rendement publié',
      values:labels.map(label=>rows.find(r=>r.asOf===asOf && r.label===label)?.value)})
  }
  for(const row of Object.values(monthly).filter(r=>r.isin===isin && (r.field==='nav-total-return' ||
      (r.field==='adjclose' && r.consumerScope==='catalog' && r.listingEvidenceId && r.responseSha256 &&
        r.ticker && r.mic && r.sourceUrls?.length && /division/i.test(r.method))))
    .sort((a,b)=>b.field.localeCompare(a.field))) options.push(fromLevels(row))
  const best=options.filter(p=>p.values.some(Number.isFinite)).sort((a,b)=>b.asOf.localeCompare(a.asOf))[0]
  if(!best) return {}
  return Object.fromEntries([...new Set(['EUR','USD',best.currency,performance?.currency].filter(Boolean))].map(code=>[code,convertPeriods(best,code)]))
}

import { countryCode } from './country.js'

const cash='Cash and/or Derivatives'
const residuals=new Set([cash,'Cash','Cash & Others','Other/Cash','Other','Others','European Union','Union européenne','Supranational','Non classé'])
const sum=rows=>rows.reduce((s,row)=>s+row.weightPct,0)

// Only for an indicative overview. Never mutate the issuer table or reuse
// this projection for comparisons, company holdings or overlap calculations.
export function positiveSecurities(r,o,field){
 if(!r||typeof o.asOf!=='string'||typeof o.sourceUrl!=='string'||typeof o.method!=='string'||r.synthetic!==false||o.basis!=='fund'||r.equitySleeve||!Array.isArray(o.rows))return
 const proof=o.signedProof
 if(!proof||proof.asOf!==o.asOf||!/^([a-f0-9]{64})$/.test(proof.sha256)||!Array.isArray(proof.negativeCash)||!proof.negativeCash.length||
    !proof.negativeCash.every(x=>Number.isFinite(x)&&x<0)||JSON.stringify(proof.rows)!==JSON.stringify(o.rows.map(x=>[x?.name,x?.weightPct])))return
 const negatives=o.rows.filter(x=>x?.weightPct<0)
 if(negatives.length!==1||negatives[0].name!==cash||negatives[0].weightPct<-.25)return
 const dws=proof.sourceUrl===o.sourceUrl&&r.provider==='DWS'&&o.sourceUrl==='https://etf.dws.com/api/pdp/en-gb/etf/'+r.isin+'/holdings'&&
  o.method==='Full physical securities portfolio; registration country and industry; net cash/derivatives retained'
 const published=r.provider==='iShares'&&field==='sectors'&&o.compatibility==='ishares-published-sectors:fund'&&
  o.sourceUrl?.startsWith('https://www.blackrock.com/varnish-api/')&&o.method?.includes('exposureBreakdowns.sector')
 if(!dws&&!published)return
 if(published){
  if(!URL.canParse(proof.sourceUrl)||!URL.canParse(o.sourceUrl))return
  const book=new URL(proof.sourceUrl),table=new URL(o.sourceUrl)
  if(book.origin!==table.origin||book.pathname!==table.pathname||!table.searchParams.get('portfolioId')||
     book.searchParams.get('portfolioId')!==table.searchParams.get('portfolioId')||
     book.searchParams.get('asOfDate')!==o.asOf.replaceAll('-','')||book.searchParams.get('component')!=='holdings.all')return
 }
 const rows=o.rows.filter(x=>x!==negatives[0])
 if(rows.some(x=>!x||x.name===cash||!Number.isFinite(x.weightPct)||x.weightPct<0||x.weightPct>100))return
 const net=sum(o.rows),gross=sum(rows)
 if(!Number.isFinite(net)||Math.abs(net-100)>(dws?Math.min(.0001,o.rows.length*.0000005):1e-9)||gross<=100)return
 return {rows,net,gross,adjustment:negatives[0].weightPct}
}

// Tolerance is per source table, never proportional to the portfolio gap.
// Do not extrapolate the precision of a rounded PDF to an unrelated table.
export function publicationCheck(o,field,net){
 if(field==='countries'){
  const unknown=o.rows.find(x=>!countryCode(x.name)&&!residuals.has(x.name))
  if(unknown)return 'Pays à vérifier · '+unknown.name
 }
 if(field==='sectors'&&(/subindustry|proprietary/i.test(o.method||'')||o.rows.some(x=>['Pétrole, gaz et combustibles','Équipements et services énergétiques'].includes(x.name))))
  return 'Niveau sectoriel distinct · '+(o.method||'industries')
 const delta=Math.abs(100-net)
 if(delta<1e-9)return ''
 if(!URL.canParse(o.sourceUrl))return 'Source invalide'
 const host=new URL(o.sourceUrl).hostname
 const decimals=host==='www.vaneck.com'?(field==='countries'?2:1):
  host==='fund-docs.vanguard.com'&&field==='sectors'?1:
  host==='globalxetfs.eu'?1:host==='docfinder.bnpparibas-am.com'?2:
  host==='www.blackrock.com'&&o.compatibility.startsWith('ishares-published')?2:
  host==='dataspanapi.wisdomtree.com'?4:host==='www.blackrock.com'?5:
  ['www.ssga.com','etf.dws.com','www.amundietf.fr'].includes(host)?6:null
 const unit=10**(-decimals)
 if(decimals!==null&&o.rows.length>=2&&delta<=Math.min(.1,o.rows.length*unit/2)+1e-9&&
    o.rows.every(x=>Math.abs(x.weightPct-Math.round(x.weightPct/unit)*unit)<1e-9))return ''
 return 'Écart non justifié · '+Number((100-net).toFixed(8))+' pt'
}

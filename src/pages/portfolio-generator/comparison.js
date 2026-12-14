import {getAsset} from '../../data/portfolio-assets.js'
import {INSTRUMENT_FACTS_BY_ISIN as facts} from '../../data/instrument-facts.js'
import {computeYearlyPerf,annualizedReturn,assetReturn,performanceYears} from './performance.js'
import {dataLabels} from './compact.js'

const number=value=>value.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})
export function compareWorld(rows){
  const world=getAsset('msci_world_ishares')
  if(![...rows,world].every(r=>facts[r.isin]?.incomePolicy==='accumulating' &&
    !dataLabels(r).includes('Historique reconstitué') && !dataLabels(r).includes('Indice modifié') && r.basis!=='market-price')){
    return {text:'Comparaison indisponible. Seules les parts capitalisantes avec historique propre et convention de rendement documentée sont retenues.'}
  }
  const perf=computeYearlyPerf(rows)
  const years=performanceYears(perf)
  const ref=Object.fromEntries(years.map(y=>[y,assetReturn(world,y)]))
  const a=annualizedReturn(perf),b=annualizedReturn(ref)
  if(years.length<3 || a===null || b===null)return {text:'Comparaison indisponible. Il manque des années civiles complètes et consécutives sur la même période.'}
  const gap=a-b
  const difference=Math.abs(gap)<1e-10?'nul':Math.abs(gap)<0.005?'inférieur à 0,005 point en valeur absolue':(gap>0?'+':'')+number(gap)+' points de pourcentage'
  return {ok:true,a,b,gap,text:`De ${years[0]} à ${years.at(-1)}, en euros, revenus réinvestis, l’ETF ${world.name} (${world.isin}) a rapporté ${number(b)} % par an. Écart annualisé du portefeuille par rapport à cet ETF : ${difference}. Les risques diffèrent, notamment si vous détenez des obligations.`}
}

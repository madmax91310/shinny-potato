import {references} from '../src/pages/dca-profiles/records.js'
export const thomas={id:'fixture',name:'Thomas',age:29,job:'Technicien de maintenance industrielle',income:2300,scope:'Portefeuille investi',lines:[
 ['IE00BLNMYC90','S&P 500 Equal Weight',34,150],['DE0002635307','STOXX Europe 600',22,100],
 ['IE00BF4RFH31','MSCI World Small Cap',15,75],['IE000M7V94E1','VanEck Uranium and Nuclear Technologies',12,50],
 ['', 'Or physique',8,0],['IE00BZCQB185','MSCI India',6,50],['crypto-btc','Bitcoin',3,25],
].map(([id,label,weight,amount])=>{
 const asset=id==='crypto-btc'?id:Object.keys(references).find(k=>references[k].isin===id&&id)
 return {label,weight,amount,...(asset?{asset,isin:references[asset].isin||''}:{asset:'manual:00000000-0000-4000-8000-000000000001',manual:true,category:'Matières premières',isin:''})}
})}

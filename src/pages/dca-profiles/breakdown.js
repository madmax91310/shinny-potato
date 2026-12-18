import { exposureView, sourceAggregate } from './exposure.js'
const colors=['#ffd342','#3899ff','#63dfbd','#bd9eff','#ff9b70','#b7ce6e','#ec99cd','#aec8df']
// Most-covered compatible synthesis, preserving the actual source date range.
// Classify after aggregation. Source buckets are opaque even when they outrank named rows.
export function donutData(analysis,field='countries',limit=4){
 const view=exposureView(analysis[field]),{group}=view
 if(!view.eligible)return {...view,group:null,rows:[{name:'Sans objet',weight:100,color:'#57718e'}]}
 const count=[3,4,6].includes(Number(limit))?Number(limit):4
 const known=view.rows.filter(r=>r.weight>0)
 const named=known.filter(r=>!sourceAggregate(r.name)&&r.name!=='Non classé')
 const rows=named.slice(0,count).map((r,i)=>({...r,color:colors[i]}))
 const sum=items=>items.reduce((s,r)=>s+r.weight,0)
 const identified=sum(named.slice(count))
 const source=sum(known.filter(r=>sourceAggregate(r.name)))
 const unclassified=sum(known.filter(r=>r.name==='Non classé'))
 const gap=view.missing+unclassified
 const combine=gap>0&&gap<1&&identified+source>0
 if(identified+source>0){
  const missing=combine?view.missing:0
  rows.push({name:combine?'Autres et non classés':'Autres expositions',
   weight:identified+source+(combine?gap:0),color:'#aec8df',
   components:{identified,source,missing,unclassified:combine?unclassified:0}})
 }
 if(!combine&&gap>0)rows.push({name:'Non ventilé ici',weight:gap,color:'#57718e',components:{missing:view.missing,unclassified}})
 return {...view,group,rows}
}

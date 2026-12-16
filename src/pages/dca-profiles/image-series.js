import { analyzeProfile, profilePositionLimit } from './engine.js'
import { imageIssue, renderCompanies, donutData, renderDcaImage, loadDcaFont } from './image.js'
import { exposureRecords } from './records.js'
import { holdingImageRows, renderIndividualDonut } from './image-individual.js'

export const imageFields = field => field==='all'?['complete','allocation','countries','sectors']:field==='both'?['both','countries','sectors']:[field]
const titles={complete:'Vue complète',allocation:'Répartition des actifs',countries:'Exposition géographique',sectors:'Exposition sectorielle',both:'Géographie + secteurs',overlap:'Recouvrement et concentration'}
export async function renderImageSeries(profile,field,maxPositions=profilePositionLimit(profile),consume=page=>page){
 await loadDcaFont()
 await Promise.all(profile.lines.map(line=>exposureRecords.load(line.asset)))
 const analysis=analyzeProfile(profile,maxPositions)
 if(analysis.errors.length)throw Error(analysis.errors.join(' '))
 const pages=[]
 const append=async page=>{pages.push(await consume(page));await new Promise(resolve=>setTimeout(resolve,0))}
 for(const id of imageFields(field)){
  if(imageIssue(analysis,id))continue
  if(['complete','both','overlap'].includes(id)){
   await append({id,label:titles[id],canvas:await renderDcaImage(profile,id==='complete'?'all':id,maxPositions)})
  }else{
   const allocation=id==='allocation',data=allocation?null:donutData(analysis,id,profile.exposureLimit)
   const rows=allocation?holdingImageRows(profile.lines):data.rows
   await append({id,label:titles[id],canvas:renderIndividualDonut(titles[id],rows,{allocation,scope:data?.scope||''})})
  }
 }
 if(profile.showCompanies&&field!=='overlap'){
  const canvas=await renderCompanies(profile)
  await append({id:'companies',label:'Principales entreprises',canvas})
 }
 return pages
}

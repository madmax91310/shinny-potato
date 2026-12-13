import {assess} from './archive.mjs'
import archive from './archive.json' with {type:'json'}
// Codage humain séparé, uniquement pour la comparaison rétrospective.
const outputs=archive.map(assess)
const major=new Set([2,4,12,13,14,15,16,17,18,20,24,27,30,31,32])
const opportunities=new Set([25,26,28,29])
const result=outputs.map((row,i)=>{
  const expected=major.has(i+1)?'Majeure':opportunities.has(i+1)?'Idée du jour':'Veille'
  return {...archive[i],...row,expected,delay:null,discovery:'Non évaluable',match:expected===row.decision}
})
console.log(JSON.stringify(result,null,2))

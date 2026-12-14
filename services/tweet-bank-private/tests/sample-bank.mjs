import {TWEETS} from '../../../src/pages/tweet-bank/data.js'
const links=new Map()
for(const tweet of TWEETS) for(const post of tweet.xHistory || []) {
  if(!links.has(post.status)) links.set(post.status,{status:post.status,date:post.date,targets:[String(tweet.id)]})
}
const sample=Array.from({length:96},(_,i)=>({
  status:String(800000000000000000n+BigInt(i)),date:'2025-01-01',time:'09:01:02',
  text:'Exemple synthétique '+i,targets:[],category:'Débat',topic:'Test',subtopic:'Test',format:'Débat',reason:'Test',
  review:{title:'Test',source:'Fiction',theme:'Test',check:'Relire',warning:'',opinion:false,state:'À relire'},
  action:i<26?'add':i<55?'link':'reserve',...(i>=26 && i<55 ? [...links.values()][i-26] : {})
}))
export const lot={schema:'private-review-1',items:sample}

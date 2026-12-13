import {cost} from './scenarios.js'
import assert from 'node:assert/strict'
let rows=[]
for(let market of ['PEA','CTO','USD']) for(let b=0;b<(market==='USD'?2:4);b++)for(let m of [100,300,500,1000])for(let n of [1,12])rows.push([market,b,m,n,cost(market,b,m,n)])
for(let [market,b,m,values] of [
 ['PEA',0,500,[0,0,175]],['PEA',1,400,[200,200,200]],['CTO',1,2500,[200,200,200]],
 ['PEA',2,100,[null,50,50]],['CTO',2,20,[null,199,199]],['PEA',2,398,[199,199,199]],
 ['PEA',2,500,[199,199,250]],['CTO',2,500,[199,199,300]],['CTO',3,1000,[7095,7095,7440]],
 ['USD',1,1250,[412,413,413]],['USD',0,10000,[6200,6200,6200]]
])for(let i=-1;i<=1;i++)assert.equal(cost(market,b,m+i/100,1),values[i+1],market+b+' '+m+' '+i)
assert.equal(cost('PEA',0,500,1,false),175)
assert.equal(cost('PEA',3,100,1),null)
assert.equal(cost('CTO',9,100,1),null)
console.log(JSON.stringify(rows))

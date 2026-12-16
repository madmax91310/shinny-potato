import { readFileSync } from 'node:fs'

const groups = new Map()
const series = new Map()
for (const line of readFileSync(process.argv[2],'utf8').trim().split('\n')) {
  const {engine,width,route,path,i,mode,ready,stable,resources,requests} = JSON.parse(line)
  const id = [engine,width,route,path,mode,i].join(',')
  const visit = (series.get(id) ?? 0) + 1
  series.set(id,visit)
  const key = [engine,width,route,path,mode,visit].join(',')
  const raw = resources.reduce((n,r)=>n+r[3],0)
  const cache = resources.reduce((n,r)=>n+(r[5]===0?r[4]:0),0)
  const sent = requests.reduce((n,r)=>n+r[2],0)
  const json = requests.reduce((n,r)=>n+(r[0].endsWith('.json')?r[2]:0),0)
  const late = resources.filter(r=>r[2]>ready).length
  if (!groups.has(key)) groups.set(key,[])
  groups.get(key).push([ready,stable,raw,cache,sent,json,requests.length,late])
}
const columns = ['readyMs','stableMs','rawResources','cacheEncoded','sentBodies','sentJSON','requests','afterReady']
console.log(['engine','width','route','path','mode','visit','n',...columns.flatMap(c=>[c,c+'IQR'])].join(','))
for (const [key,rows] of [...groups].sort(([a],[b])=>a.localeCompare(b))) {
  const stats = columns.flatMap((_,i)=>{
    const values=rows.map(row=>row[i]).sort((a,b)=>a-b)
    const q=p=>values[Math.floor((values.length-1)*p)]
    return [q(.5),q(.75)-q(.25)].map(Math.round)
  })
  console.log([key,rows.length,...stats].join(','))
}

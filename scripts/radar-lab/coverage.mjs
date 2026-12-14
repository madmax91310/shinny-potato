import {paris} from '../../src/pages/editorial-radar/selection.js'

// Le plan, établi avant l'essai, ne vient jamais des contrôles reçus.
// Chaque créneau est identifié par son début UTC et sa source.
export function coverage(plan,run){
  const first=Date.parse(run.state.start),seen=new Set()
  const weeks=Array.from({length:6},(_,i)=>({week:i+1,sources:{},days:new Map(),missed:[]}))
  for(const slot of plan){
    const {now,until,source}=slot
    const date=paris(now)
    const w=weeks[Math.floor((Date.parse(date)-first)/604800000)]
    const key=JSON.stringify([now,source])
    if(!w||!['direct','second','status','bourso','arkea','press'].includes(source)||
      ![now,until].every(v=>/T.*Z$/.test(v)&&Number.isFinite(Date.parse(v)))||
      Date.parse(until)<=Date.parse(now)||seen.has(key))throw Error('Créneau incohérent')
    seen.add(key)
    const sample=run.checks?.[now]
    const passed=sample?.health[source]===true && Date.parse(sample.at)<Date.parse(until)
    const counts=w.sources[source]??={success:0,expected:0}
    counts.expected++
    if(passed)counts.success++
    else w.missed.push({now,source,reason:!sample?'passage absent':sample.health[source]?'hors délai':'indisponible'})
    if(slot.critical!==false)w.days.set(date,(w.days.get(date)??true)&&passed)
  }
  return weeks.map(({days,...w})=>({...w,covered:[...days.values()].filter(Boolean).length,days:7}))
}

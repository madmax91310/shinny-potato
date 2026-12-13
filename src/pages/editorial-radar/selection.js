const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'})
export const paris = value => day.format(new Date(value))
export const version = row => JSON.stringify([row.fact,row.stage,row.material,row.effective??null])

// Entrées chronologiques déjà qualifiées par le lot 2. Un dossier par occurrence.
export function selection(rows, now, actions={}, coverage='complete') {
  const dossiers = new Map(), today=paris(now)
  for(const row of rows) {
    if(Date.parse(row.detected)>Date.parse(now) || row.decision==='Archiver') continue
    const old=dossiers.get(row.fact)
    const key=version(row)
    const confirmed=['Veille','Alerte théorique'].includes(row.decision)
    if(!confirmed && old?.confirmed && !row.conflict && row.stage!=='resolved') continue
    const history=old?.history??[]
    if(old && old.key!==key) history.push({change:old.change,date:old.detected,action:actions[old.key]})
    const published=row.firstPublication??row.published
    const recent=published && (published.includes('T')?paris(published):published)===today
    const actionable=confirmed && recent && coverage!=='stale' &&
      !['resolved','project','vote','rumor'].includes(row.stage) &&
      (row.stage!=='active'||Date.parse(row.checkedUntil)>Date.parse(now))
    const major=actionable && row.decision==='Alerte théorique' &&
      (!row.deadline||Date.parse(row.deadline)>Date.parse(now))
    const daily=actionable && row.todayReason && row.angle && row.newFact===true
    const level=major?'Majeure':daily?'Idée du jour':confirmed?'Veille confirmée':'À vérifier'
    dossiers.set(row.fact,{...row,key,history,confirmed,level,action:actions[key]})
  }
  const visible=[...dossiers.values()].filter(r=>!['Traité','Écarté'].includes(r.action))
  const rank=r=>Number(r.level==='Majeure')*4+Number(r.broad===true)*2+Number(r.substantial===true)
  const cards=visible.filter(r=>['Majeure','Idée du jour'].includes(r.level))
    .sort((a,b)=>rank(b)-rank(a)||Date.parse(b.detected)-Date.parse(a.detected))
  return {cards,watch:visible.filter(r=>!cards.includes(r)),all:[...dossiers.values()]}
}

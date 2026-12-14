import { previewHistory } from './history.js'
import { normalizeText } from '../../lib/tweet-discovery.js'

export const views = {
  all:'Tout', winner:'⭐ Mes meilleurs tweets', guide:'📚 Mes guides',
  opinion:'💭 Mes convictions', reserve:'💡 Réserve d’idées', revise:'🔄 À retravailler',
}
export const statuses = ['À relire','À compléter','À actualiser','À reformuler']

// A document is never a bank item. The extra review fields travel inside
// the encrypted profile and are not part of the public catalogue.
export function planReview(file, items, reserve, archives) {
  if (file?.schema !== 'private-review-1' || !Array.isArray(file.items) ||
      !file.items.length || file.items.length > 5000) throw Error('Lot invalide')
  const known = new Map([...items,...reserve].map(r=>[r.status,r]))
  const ids = new Set()
  const main = []
  for (const row of file.items) {
    const meta = row?.review
    if (!meta || ids.has(row.status) || !statuses.includes(meta.state) ||
        typeof meta.opinion !== 'boolean' || typeof meta.theme !== 'string' ||
        typeof meta.warning !== 'string' || typeof meta.check !== 'string' ||
        typeof meta.source !== 'string' || typeof meta.title !== 'string' ||
        !['add','link','reserve'].includes(row.action) ||
        (row.action==='reserve' && (row.targets?.length || row.guide || row.winner)) ||
        (row.action==='add' && row.category==='Question dimanche')) throw Error('Ligne invalide')
    ids.add(row.status)
    main.push(row.action==='reserve' ? {...row,action:'skip'} : row)
  }
  return previewHistory({schema:'local-x-1',items:main},[],archives).map(({kind},i)=>{
    const row=file.items[i], old=known.get(row.status)
    if (kind==='conflict') return {kind,row}
    if (!old) return {kind:row.action,row}
    if (old.text!==row.text || old.date!==row.date || old.time!==row.time ||
        old.action!==row.action || ['likes','reposts','replies','impressions','bookmarks'].some(k=>(old[k]??null)!==(row[k]??null)) ||
        (old.review && JSON.stringify(old.review)!==JSON.stringify(row.review)) || JSON.stringify(old.targets)!==JSON.stringify(row.targets))
      return {kind:'conflict',row}
    // An earlier lot may already have the original. Add only missing metadata.
    return {kind:old.review ? 'skip' : 'annotate',row}
  })
}

export function importReview(plan,items,reserve) {
  const annotations=new Map(plan.filter(p=>p.kind==='annotate').map(p=>[p.row.status,p.row.review]))
  const added=plan.filter(p=>['add','link','reserve'].includes(p.kind)).map(p=>p.row)
  const ids=new Set(added.map(p=>p.status))
  return {
    items:[...items.map(r=>annotations.has(r.status)?{...r,review:annotations.get(r.status)}:r),
      ...added.filter(r=>r.action!=='reserve')],
    reserve:[...reserve,...added.filter(r=>r.action==='reserve')],
    undo(current,documents) {
      const keep=r=>!ids.has(r.status)
      return {items:current.filter(keep).map(r=>{
        if (!annotations.has(r.status)) return r
        const copy={...r}
        delete copy.review
        return copy
      }),reserve:documents.filter(keep)}
    }
  }
}

export function reviewLists(items,reserve,{search,theme,state,date}) {
  const query=normalizeText(search)
  const match=r=>r.review && (!theme || theme===r.review.theme) && (!state || state===r.review.state) &&
    (!date || r.date===date) && (!query || normalizeText([r.text,r.review.title,r.review.theme,r.status].join(' ')).includes(query))
  const all=items.filter(match)
  return {all,reserve:reserve.filter(match),winner:all.filter(r=>r.winner),
    guide:all.filter(r=>r.guide),opinion:all.filter(r=>r.review.opinion),
    revise:all.filter(r=>r.review.state!=='À relire')}
}

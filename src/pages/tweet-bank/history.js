import { relevant,metric } from './selection.js'
// The file is a local overlay. No archive, draft, preference or date is overwritten.
const validDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0,10) === d
const counts = ['likes','reposts','replies','impressions','bookmarks']
export const score = e => e?.likes == null || e.reposts == null ? null : e.likes + e.reposts
export const uniquePosts = rows => [...new Map(rows.map(e => [e.status,e])).values()]

export function monthsAgo(today, months) {
  const d = new Date(today)
  const day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() - months + 1, 0)
  d.setUTCDate(Math.min(day,d.getUTCDate()))
  return d.toISOString().slice(0,10)
}

export function previewHistory(file, current, archives) {
  if (file?.schema !== 'local-x-1' || !Array.isArray(file.items) || file.items.length > 5000)
    throw Error('Lot local incompatible.')
  const existing = new Map(current.map(item => [item.status,item]))
  const ids = new Map(archives.map(a => [String(a.id),a]))
  const seen = new Set()
  return file.items.map(row => {
    if (!row || !/^\d{18,20}$/.test(row.status) || typeof row.status !== 'string' ||
      !validDay(row.date) || !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(row.time) ||
      (row.measured != null && !validDay(row.measured)) ||
      counts.some(k => row[k] != null && (!Number.isSafeInteger(row[k]) || row[k]<0)) ||
      ['text','reason','category','topic','format','subtopic'].some(k => typeof row[k] !== 'string') ||
      ['suggested','initialDetail','tool','coverage','update','criterion','interest'].some(k=>row[k]!=null && typeof row[k]!=='string') ||
      ['winner','guide','favorite'].some(k=>row[k]!=null && typeof row[k]!=='boolean') ||
      (row.checked!=null && !validDay(row.checked)) ||
      !row.text.trim() || row.text.length > 32000 || !['add','link','skip'].includes(row.action) ||
      !Array.isArray(row.targets) || !row.targets.every(k => typeof k === 'string') ||
      [row.family,row.series].some(id=>id!=null && (typeof id!=='string' || !/^\d{18,20}$/.test(id))))
      throw Error('Ligne invalide. Lot refusé en entier.')
    const old = existing.get(row.status)
    const matches = archives.filter(a => a.xHistory?.some(p => p.status === row.status))
    let kind = row.action
    if (seen.has(row.status)) kind = 'skip'
    else if (old) kind = JSON.stringify(old) === JSON.stringify(row) ? 'skip' : 'conflict'
    else if (kind === 'link' && (!row.targets.length || row.targets.some(id =>
      !ids.get(id)?.xHistory?.some(p => p.status === row.status && p.date === row.date)))) kind = 'conflict'
    else if (kind === 'add' && (matches.length || row.targets.length || archives.some(a => a.text === row.text))) kind = 'conflict'
    seen.add(row.status)
    return {row,kind}
  })
}

export function applyHistory(current, preview, selected) {
  const seen = new Set(current.map(r => r.status))
  const next = [...current]
  for (const {row,kind} of preview) {
    if (!selected.has(row.status) || seen.has(row.status) || !['add','link'].includes(kind)) continue
    next.push(row)
    seen.add(row.status)
  }
  return next
}

export function enrichBank(archives, items, origin) {
  const stats = new Map(items.filter(e=>e.action==='link').map(e=>[e.status,e]))
  const initial = archives.map(a => !a.xHistory ? a : ({...a, xHistory:a.xHistory.map(p => {
    const post = stats.get(p.status)
    if (!post?.targets.includes(String(a.id))) return p
    const {time,likes,reposts,replies,impressions,measured,text,bookmarks,winner,guide,reason,tool,coverage,checked,update,format} = post
    return {...p,time,likes,reposts,replies,impressions,measured,bookmarks,winner,guide,reason,tool,coverage,checked,update,format,archivedText:text}
  })}))
  if (origin === 'initial') return initial
  const byVersion = new Map()
  for (const row of items) {
    if (row.action !== 'add') continue
    const key = row.family || row.status
    const t = byVersion.get(key)
    if (t && t.text === row.text) {
      t.xHistory.push(row)
      t.last_published = [t.last_published,row.date].sort().at(-1)
    } else {
      byVersion.set(t ? row.status : key, {
        id:'recovered:'+row.status, recovered:true,
        ...(row.series ? {variantGroup:'recovered:'+row.series,title:row.subtopic} : {}), text:row.text, category:row.category, favorite:row.favorite, suggested:row.suggested || row.topic,
        initialDetail:row.initialDetail ?? row.subtopic,
        formats:[row.format], topic:row.topic, subtopic:row.subtopic, reason:row.reason,
        xHistory:[row], last_published:row.date, month:'Historique X',
      })
    }
  }
  return [...(origin === 'all' ? initial : []),...byVersion.values()]
}

export function historyMatch(v, filters) {
  const posts = uniquePosts(v.xHistory || [])
  if (filters.state==='confirm' && !v.recovered) return false
  if (filters.once && posts.length !== 1) return false
  if (filters.subtopic && v.subtopic !== filters.subtopic) return false
  if (filters.period || filters.best || ['guides','winners'].includes(filters.view) || ['update','confirm','selected'].includes(filters.state)) {
    return relevant(posts,filters).some(p => filters.view==='winners' ? metric(p,filters.metric)!==null :
      !filters.best || score(p)!==null)
  }
  return true
}

export function bestScore(g, period, view, key) {
  return Math.max(-1,...g.variants.flatMap(v => relevant(v.xHistory || [],{period,view})
    .map(p=>metric(p,key) ?? -1)))
}

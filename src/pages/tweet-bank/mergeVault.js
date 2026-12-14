// Merge maps by key and imported rows by X status. Order is local-first.
// Missing, null and false have different meanings in publication overrides.
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const rowList = key => key==='items' || key==='reserve'
export function equal(a,b) {
  if (a===b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length===b.length && a.every((v,i)=>equal(v,b[i]))
  return record(a) && record(b) && Object.keys(a).length===Object.keys(b).length &&
    Object.keys(a).every(k=>Object.hasOwn(b,k) && equal(a[k],b[k]))
}
export function normalize(value) {
  if (!record(value) || !record(value.drafts) || !record(value.dates)) throw Error('Profil invalide.')
  if (!Array.isArray(value.items) || ('reserve' in value && !Array.isArray(value.reserve)) ||
      (value.conflictCopies && !record(value.conflictCopies))) throw Error('Profil invalide.')
  const all=[...value.items,...(value.reserve??[])]
  if (new Set(all.map(r=>r.status)).size!==all.length || all.some(r=>typeof r.status!=='string' || !/^\d+$/.test(r.status))) throw Error('Identifiants invalides.')
  return {reserve:[],...value}
}
const index = rows => Object.fromEntries(rows.map(r=>[r.status,r]))
const get = (o,k) => Object.hasOwn(o,k) ? o[k] : undefined
export function mergeVault(base,local,remote,tombstones=[]) {
  const conflicts=[]
  const deleted=new Set(tombstones)
  function visit(path,b,l,r) {
    const key=JSON.stringify(path)
    if (b!==undefined && (l===undefined || r===undefined)) deleted.add(key)
    const stale=b===undefined && deleted.has(key) && r===undefined && l!==undefined
    if (equal(l,r)) return l
    if (record(l) && record(r) && (b===undefined || record(b))) {
      const pairs=[]
      for (const k of new Set([...Object.keys(l),...Object.keys(r),...Object.keys(b||{})])) {
        const v=visit([...path,k],get(b||{},k),get(l,k),get(r,k))
        if (v!==undefined) pairs.push([k,v])
      }
      return Object.fromEntries(pairs)
    }
    if (!stale && equal(l,b)) return r
    if (!stale && equal(r,b)) return l
    conflicts.push({key,path,local:l,remote:r})
    return l
  }
  // Walk shared containers even if one side matches the ancestor, to record deletions.
  function maps(value) {
    const v=normalize(value)
    return {...v,items:index(v.items),reserve:index(v.reserve)}
  }
  const b=maps(base), l=maps(local), r=maps(remote)
  const pairs=[]
  for (const k of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])) {
    const value=visit([k],get(b,k),get(l,k),get(r,k))
    if (value!==undefined) pairs.push([k,rowList(k)?Object.values(value):value])
  }
  return {value:normalize(Object.fromEntries(pairs)),conflicts,tombstones:[...deleted]}
}

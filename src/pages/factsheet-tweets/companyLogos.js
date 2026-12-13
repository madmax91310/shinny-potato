import registry from './companyLogoRegistry.json' with { type: 'json' }
import extra from './additionalLogos.json' with { type: 'json' }
const images = new Map()
const failedLoads = new Map()
// Source names are explicitly reviewed and scoped to an index. Top 10 uses ISINs;
// neither fuzzy names nor ambiguous ticker symbols participate in resolution.
export function companyLogoIdentity(sheet, name, securities) {
  if (securities?.length) {
    const bySecurity = { ...extra.bySecurity, ...registry.bySecurity }
    const ids = [...new Set(securities.map(isin => bySecurity[isin]).filter(Boolean))]
    if (ids.length !== 1 || securities.some(isin => bySecurity[isin] !== ids[0])) return null
    return {id:ids[0], ...(registry.companies[ids[0]] ?? extra.companies[ids[0]])}
  }
  const id = registry.bySheet[sheet.id]?.[name] ?? extra.bySheet[sheet.id]?.[name]
  // Horizontal marks are specific to the mint panel. The ISIN lookup above
  // keeps the original assets for the composition chart.
  if (['amazon', 'nvidia', 'alphabet', 'toyota'].includes(id)) return { id, file: `coulisses/${id}.svg`, support: 'light' }
  return id ? {id, ...(registry.companies[id] ?? extra.companies[id])} : null
}
export async function companyLogo(sheet, name, securities) {
  const identity = companyLogoIdentity(sheet, name, securities)
  if (!identity?.file) return null
  if (!images.has(identity.file)) {
    const pending = new Promise(resolve => {
      const image = new Image()
      let finished = false
      const finish = result => {
        if (finished) return
        finished = true; clearTimeout(timer)
        if (!result) {
          images.delete(identity.file)
          failedLoads.set(identity.file, (failedLoads.get(identity.file) ?? 0) + 1)
        } else failedLoads.delete(identity.file)
        resolve(result)
      }
      const timer = setTimeout(() => finish(null), 5000)
      image.dataset.support = identity.support
      image.onload = async () => {
        try {
          await image.decode()
          finish(image.naturalWidth > 0 && image.naturalHeight > 0 ? image : null)
        } catch { finish(null) }
      }
      image.onerror = () => finish(null)
      // A decoded but empty SVG can remain in the browser's image cache.
      // A subsequent render must be able to retry the actual local resource.
      const attempt = failedLoads.get(identity.file) ?? 0
      image.src = `${import.meta.env.BASE_URL}asset-art/${identity.file}${attempt ? `?logo-retry=${attempt}` : ''}`
    })
    images.set(identity.file, pending)
  }
  return images.get(identity.file)
}
export const companyInitials = name => (String(name).match(/[\p{L}\p{N}]+/gu) ?? []).slice(0,2).map(word=>word[0]).join('').toUpperCase() || '·'

import registry from './companyLogoRegistry.json' with { type: 'json' }
import extra from './additionalLogos.json' with { type: 'json' }
const images = new Map()
const failedLoads = new Map()
const own = (map, key) => map && Object.hasOwn(map, key) ? map[key] : undefined

export function normalizeIsin(value) {
  if (typeof value !== 'string' || /[^a-zA-Z0-9 -]/.test(value)) return null
  const code = value.replace(/[ -]/g, '').toUpperCase()
  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(code)) return null
  const digits = code.replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55))
  let sum = 0
  for (const [i, digit] of [...digits].reverse().entries()) {
    const n = Number(digit) * (1 + i % 2)
    sum += n > 9 ? n - 9 : n
  }
  return sum % 10 === 0 ? code : null
}

export function validateLogoRegistries(a, b) {
  function check(left, right, path) {
    for (const [key, value] of Object.entries(right)) {
      if (own(left, key) !== undefined && JSON.stringify(left[key]) !== JSON.stringify(value))
        throw new Error('Conflit logo ' + path + ' ' + key)
    }
  }
  check(a.bySecurity, b.bySecurity, 'ISIN')
  check(a.companies, b.companies, 'émetteur')
  for (const [sheet, aliases] of Object.entries(b.bySheet)) check(a.bySheet[sheet], aliases, sheet)
}
validateLogoRegistries(registry, extra)

// Only reviewed bindings count. Never discard an unresolved member of a group.
export function companyLogoIdentity(sheet, name, securities, panel = securities == null ? 'mint' : 'chart') {
  const alias = own(own(registry.bySheet, sheet.id), name) ?? own(own(extra.bySheet, sheet.id), name)
  let id = alias
  if (securities !== undefined) {
    if (!Array.isArray(securities) || !securities.length) return null
    for (const raw of securities) {
      const code = normalizeIsin(raw)
      const issuer = code && (own(registry.bySecurity, code) ?? own(extra.bySecurity, code))
      if (!issuer || (id && issuer !== id)) return null
      id = issuer
    }
  }
  const company = own(registry.companies, id) ?? own(extra.companies, id)
  if (!company) return null
  if (panel === 'mint' && ['amazon', 'nvidia', 'alphabet', 'toyota'].includes(id))
    return { id, file: `coulisses/${id}.svg`, support: 'light' }
  return { ...company, id }
}
export async function companyLogo(sheet, name, securities, panel) {
  const identity = companyLogoIdentity(sheet, name, securities, panel)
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

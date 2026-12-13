import { pi, sin, cos, hypot, abs, max, min } from './canvas.js'
export function sectorArt({ c, cache, X, Y, R, inner, path, pts, img, bg, tint, meta, rest }) {
  function contained(e, x, y, w, h, ang, pad) {
    // Every edge of the bounding rectangle must remain inside the annular sector.
    let ca = cos(ang),
      sa = sin(ang),
      dx = x - X,
      dy = y - Y
    let u = dx * ca + dy * sa,
      v = -dx * sa + dy * ca
    if (hypot(max(0, abs(u) - w / 2), max(0, abs(v) - h / 2)) < inner + pad) return false
    for (let a of [-w / 2, w / 2])
      for (let b of [-h / 2, h / 2]) {
        let xx = dx + a * ca - b * sa,
          yy = dy + a * sa + b * ca,
          r = hypot(xx, yy),
          da = Math.atan2(yy, xx) - e.mid
        if (r > R - pad || abs(Math.atan2(sin(da), cos(da))) + pad / r > pi * e.w) return false
      }
    return true
  }
  function logo(e) {
    let art = e.art
    if (!art) return
    let im = cache[art.id],
      ratio = im.width / im.height,
      best = null,
      radial = Math.atan2(sin(e.mid), cos(e.mid))
    if (radial > pi / 2) radial -= pi
    if (radial < -pi / 2) radial += pi
    let angles = [0, radial, radial + (radial < 0 ? pi / 2 : -pi / 2), radial * 0.5]
    for (let shift of e.w > 0.2 ? [0, 0.14, -0.14, 0.28, -0.28] : [0])
      for (let angle of [...angles, abs(radial + shift) > pi / 2 ? radial : radial + shift])
        for (let f = 0.22; f <= 0.96; f += 0.03) {
          let [x, y] = pts(e.mid + shift, inner + f * (R - inner)),
            lo = 0,
            hi = min(405, ratio * 270, im.width)
          for (let j = 0; j < 11; j++) {
            let w = (lo + hi) / 2
            if (contained(e, x, y, w, w / ratio, angle, 4)) lo = w
            else hi = w
          }
          let score =
            lo *
            (1 - abs(shift) * 0.27) *
            (1 - (e.w > 0.3 ? 0.36 : 0.22) * abs(angle)) *
            (angle === 0 ? (ratio < 1.6 ? 1.75 : 1.37) : 1) *
            (1 - abs(f - 0.5) * 0.51)
          if (!best || score > best.score) best = { x, y, w: lo, h: lo / ratio, angle, score }
        }
    let { x, y, w, h, angle } = best
    if (max(w, h) < 30 || min(w, h) < (ratio > 4 ? 12 : 16)) return false
    let fac = 0.97

    if (e.tk === 'PS') fac = min(1, fac + 0.045)

    w *= fac
    h *= fac
    if (!contained(e, x, y, w, h, angle, 3)) throw Error('Débordement ' + e.tk)
    c.save()
    path(e)
    c.clip()
    img(im, x, y, w, h, angle, tint(art, bg(e)))
    c.restore()
    meta.inside.push({ i: e.i, x, y, w, h, angle })
    return true
  }
  function mosaic(e) {
    const candidates = rest.filter(r => r.art)
    if (!candidates.length) return
    // Search a staggered grid for the largest cells that fit every mark.
    // Test the full square, so wide and tall marks remain eligible.
    let best = []
    const minimum = 16
    for (let pitch = 104; pitch >= minimum; pitch -= 2) {
      const side = pitch * 0.79
      const step = pitch * 0.89
      const span = Math.ceil(R / step) + 1
      for (const dx of [0, 0.5]) for (const dy of [0, 0.5]) {
        const slots = []
        for (let j = -span; j <= span; j++) {
          const y = Y + (j + dy) * step
          for (let i = -span; i <= span; i++) {
            const x = X + (i + dx + (j % 2) * 0.5) * pitch
            if (contained(e, x, y, side, side, 0, 3)) slots.push({ x, y, side })
          }
        }
        if (slots.length > best.length) best = slots
      }
      if (best.length >= candidates.length) break
    }
    // A very narrow wedge can fall entirely between two grid columns.
    if (best.length < candidates.length && e.w < 0.04) {
      const along = []
      const step = (R - inner) / candidates.length
      for (let j = 0; j < candidates.length; j++) {
        const [x, y] = pts(e.mid, inner + (j + 0.5) * step)
        let side = min(step * 0.8, 48)
        while (side >= 9 && !contained(e, x, y, side, side, 0, 1.5)) side--
        if (side >= 9) along.push({ x, y, side })
      }
      if (along.length > best.length) best = along
    }
    const count = min(best.length, candidates.length)
    c.save()
    path(e)
    c.clip()
    for (let j = 0; j < count; j++) {
      const { x, y, side } = best[Math.floor((j + 0.5) * best.length / count)]
      const row = candidates[j]
      const im = cache[row.art.id]
      const scale = side / max(im.width, im.height)
      const w = im.width * scale, h = im.height * scale
      img(im, x, y, w, h, 0, row.art.mono ? '#183f42' : '')
      meta.mosaic.push({ i: row.i, x, y, w, h })
    }
    c.restore()
  }
  return { logo, mosaic }
}

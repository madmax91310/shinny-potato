import { TAU, pi, sin, cos, hypot, abs, max, min, clip, colors, ctxNew, tone } from './canvas.js'
export function sectorArt({ c, cache, X, Y, R, inner, path, pts, img, bg, tint, meta, rest, rows, n }) {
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
    const candidates = rest.filter(
      (z) =>
        z.art &&
        !rows.slice(0, n).some((h) => h.art?.id === z.art.id) &&
        z.art.id !== 'pge' &&
        z.art.id !== 'pershingsquareusa',
    )
    let best = [],
      size = 75
    if (e.w < 0.095) {
      let used = new Set()
      let ang = Math.atan2(sin(e.mid), cos(e.mid))
      if (ang > pi / 2) ang -= pi
      if (ang < -pi / 2) ang += pi
      let bands = 2,
        f = (R - inner) / bands
      for (let j = 0; j < bands; j++) {
        let [x, y] = pts(e.mid, inner + f * (j + 0.5))
        for (let a of candidates) {
          if (used.has(a.art.id)) continue
          let im = cache[a.art.id],
            w = min(f - 12, 89),
            h = (w * im.height) / im.width
          while (w > 25 && !contained(e, x, y, w, h, ang, 6)) {
            w -= 1
            h = (w * im.height) / im.width
          }
          if (min(w, h) < 17 || max(w, h) < 34) continue
          img(im, x, y, w, h, ang, tint(a.art, bg(e)))
          meta.mosaic.push({ i: a.i, x, y, w, h, angle: ang })
          used.add(a.art.id)
          break
        }
      }
      return
    }
    if (e.w < 0.31) {
      let slots = []
      for (let num = 2; num <= 5; num++) {
        let test = []
        for (let j = 0; j < num; j++) {
          let radius = inner + ((R - inner) * (j + 0.5)) / num
          let step = (R - inner) / num,
            cols = Math.floor((e.w * TAU * (radius - step / 2)) / (min(step, 70) + 2))
          for (let i = 0; i < cols; i++) {
            let ang = e.from + (e.w * TAU * (i + 0.5)) / cols,
              [x, y] = pts(ang, radius)
            let side = min(step - 7, ((radius - step / 2) * e.w * TAU) / cols - 7, 71)
            while (side > 25 && !contained(e, x, y, side, side * 0.8, 0, 4)) side -= 2
            if (side >= 49) test.push({ x, y, pitch: side })
          }
        }
        let rate = (l) => l.slice(0, candidates.length).reduce((a, b) => a + b.pitch ** 1.45, 0)
        if (rate(test) > rate(slots)) slots = test
      }
      if (slots.length >= 2) best = slots
      else if (e.w > 0.022) {
        let opts = []
        for (let rr of [R - 32, R - 95, inner + 29]) {
          let [x, y] = pts(e.mid, rr),
            size = 49
          while (size > 20 && !contained(e, x, y, size * 0.9, size * 0.75, 0, 3)) size--
          if (size >= 49 && !opts.some((l) => hypot(l.x - x, l.y - y) < 50)) opts.push({ x, y, pitch: size })
        }
        if (opts.length >= 2) best = opts
      }
    }
    if (e.w >= 0.31) {
      for (let num of R - inner > 154 ? [1, 2] : [1]) {
        let step = (R - inner) / num,
          arr = []
        for (let j = 0; j < num; j++) {
          let radius = inner + (j + 0.5) * step,
            ct = Math.floor((e.w * TAU * radius) / 73)
          for (let i = 0; i < ct; i++) {
            let ang = e.from + (e.w * TAU * (i + 0.5)) / ct,
              [x, y] = pts(ang, radius)
            let side = min(90, step - 6, 2 * radius * sin((e.w * pi) / ct) - 7)
            while (side > 44 && !contained(e, x, y, side * 0.82, side * 0.65, 0, 4)) side -= 2
            if (side >= 45) arr.push({ x, y, pitch: side })
          }
        }
        if (arr.length > best.length) best = arr
      }
    }

    for (let pitch of [size, size + 9, size + 18])
      for (let shift of [0, 0.5])
        for (let dy of [0, 0.5]) {
          let slots = []
          for (let i = -6; i <= 6; i++)
            for (let j = -7; j <= 7; j++) {
              let x = X + (i + shift) * pitch,
                y = Y + (j + dy) * pitch * 0.86
              if (contained(e, x, y, pitch * 0.9, pitch * 0.72, 0, 6)) slots.push({ x, y, pitch })
            }
          if (
            min(slots.length, candidates.length) * Math.pow(pitch, 0.45) >
            min(best.length, candidates.length) * Math.pow(best[0]?.pitch || 0, 0.45)
          )
            best = slots
        }
    best.sort((a, b) => a.y - b.y || a.x - b.x)
    if (best.length < 2) return
    if (best.length > candidates.length && candidates.length)
      best = candidates.map((q, i) => best[Math.floor(((i + 0.5) * best.length) / candidates.length)])
    let used = new Set(),
      drawn = []
    for (let slot of best) {
      let z = candidates.find(
        (t) =>
          !used.has(t.art.id) && t.art.w / t.art.h < min(4.4, slot.pitch / 20) && t.art.w / t.art.h > 0.5,
      )
      if (!z)
        z = candidates.find(
          (t) => !used.has(t.art.id) && t.art.w / t.art.h < slot.pitch / 19 && t.art.w / t.art.h > 0.5,
        )
      if (!z) break
      let { x, y, pitch } = slot,
        im = cache[z.art.id],
        col =
          z.tk === 'AMZN'
            ? null
            : z.art.mono
              ? '#' + (colors[z.tk] && tone(colors[z.tk]) < 0.6 ? colors[z.tk] : '183f42')
              : ''
      if (z.tk === 'AMZN') {
        let q = ctxNew(im.width, im.height)
        q.drawImage(im, 0, 0)
        let rgba = q.getImageData(0, 0, im.width, im.height),
          a = rgba.data
        for (let i = 0; i < a.length; i += 4)
          if (a[i + 2] > 180) {
            a[i] = 18
            a[i + 1] = 33
            a[i + 2] = 52
          }
        q.putImageData(rgba, 0, 0)
        im = q.canvas
      }
      // Wide wordmarks get the full available slot. Preserve the mark's own colors.
      let f = min((pitch * 0.97) / im.width, (pitch * 0.75) / im.height),
        w = f * im.width,
        h = f * im.height
      while (!contained(e, x, y, w, h, 0, 4) && w > 25) {
        w *= 0.97
        h *= 0.97
      }
      if (min(w, h) < 16 || max(w, h) < 37) continue
      if (drawn.some((t) => abs(x - t.x) < (w + t.w) / 2 + 4 && abs(y - t.y) < (h + t.h) / 2 + 4)) continue
      drawn.push({ x, y, w, h })
      img(im, x, y, w, h, 0, col)
      used.add(z.art.id)
      meta.mosaic.push({ i: z.i, x, y, w, h })
    }
  }
  return { logo, mosaic }
}

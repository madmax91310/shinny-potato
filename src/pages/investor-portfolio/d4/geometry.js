import advances from './advances.json' with { type: 'json' }
import { TAU, pi, sin, cos, hypot, abs, max, min, clip, sum, pc } from './canvas.js'
export function boxes(d, R, Y) {
  const N = d.rows.length
  const sz = d.fs,
    ps = d.ps
  const margin = 17,
    top = 228,
    bot = d.model ? 1238 : 1196,
    step = 0.016,
    gap = 7
  const memo = {}
  const shape = (e) => {
    let name = e.other
        ? 'Autres'
        : e.group
          ? 'GOOG + GOOGL'
          : d.model
            ? e.tk
            : e.tk
              ? '$' + e.tk.replace('-', '.')
              : e.name,
      p = pc(e.w)
    let size = e.group ? 30 : sz
    // Fixed Inter glyph advances keep pagination independent of Canvas rounding.
    const width = (label, px, weight = 800) =>
      Array.from(label).reduce((em, ch) => em + (advances[weight][ch] ?? 1) - 0.028, 0) * px
    if (d.k === 'buffett-90-10' && e.cusip === 'us-treasury-short') {
      const lines = ['Trésor américain', 'à court terme']
      size = 32
      const w = Math.ceil(max(...lines.map(line => width(line, size)), width(p, ps, 850))) + 4
      return { name: lines.join(' '), lines, p, w, h: size * 2 + ps + 6, size }
    }
    if (e.group && R <= 348) while (size > 24 && width(name, size) > 175) size--
    while (width(name, size) > 165 && size > 30) size--
    if (width(name, size) > (e.group ? 270 : 180)) {
      name = e.name.slice(0, 8) + '…'
      while (width(name, size) > 174 && name.length > 2) name = name.slice(0, -2) + '…'
    }
    const w = Math.ceil(max(width(name, size), width(p, ps, 850), e.other ? 189 : 0)) + 3
    let h = size + ps + 2
    if (e.other) h += 32
    return { name, p, w, h, size }
  }
  function loc(a, b) {
    const key = b.w + '-' + b.h + '-' + Math.round(a / step)
    if (memo[key]) return memo[key]
    let x,
      y,
      dx = cos(a),
      dy = sin(a),
      rx = b.w / 2,
      ry = b.h / 2,
      l = R,
      h = R + 190
    for (let i = 0; i < 11; i++) {
      let f = (l + h) / 2
      x = clip(dx * f, -540 + margin + rx, 540 - margin - rx)
      y = clip(dy * f, top - Y + ry, bot - Y - ry)
      if (hypot(max(abs(x) - rx, 0), max(abs(y) - ry, 0)) < R + 15) l = f
      else h = f
    }
    if (hypot(max(abs(x) - rx, 0), max(abs(y) - ry, 0)) < R + 8) return null
    return (memo[key] = { x: x + 540, y: y + Y, w: b.w, h: b.h })
  }
  const clash = (b, t) => abs(b.x - t.x) < (b.w + t.w) / 2 + gap && abs(b.y - t.y) < (b.h + t.h) / 2 + gap
  let attempts = []
  for (let n = min(N, Math.ceil((TAU * (R + 86)) / (sz + ps + gap))); n > 0; n--) {
    let sel = d.rows.slice(0, n).map((e) => ({ ...e })),
      rest = d.rows.slice(n)
    if (rest.length === 1 || (d.model && rest.length)) continue
    if (
      rest.length &&
      sum(rest) / d.t > 0.25 &&
      sel[n - 1].w * TAU * (R - 20) < 42 &&
      n > 1 &&
      sel[0].w > 0.03
    )
      continue
    if (rest.length) {
      let value = sum(rest)
      sel.push({ other: true, w: value / d.t, value, tk: 'Autres', i: n, count: rest.length })
    }
    sel.forEach((e) => (e.box = shape(e)))
    attempts.push(n)
    const start = -pi / 2
    let a = start,
      rows = sel.map((e) => {
        let from = a
        a += e.w * TAU
        return { ...e, from, to: a, mid: (from + a) / 2 }
      })

    let ok = true
    // Candidate boxes surround each true midpoint. Walk from the widest sector,
    // keeping the least displaced predecessor for each feasible endpoint.
    let cand = rows.map((e) => {
      let q = [],
        lim = d.model ? 0.4 : N <= 17 ? 0.39 : 0.31
      for (let j = 0; j <= (2 * lim) / step; j++) {
        let off = Math.ceil(j / 2) * (j % 2 ? 1 : -1) * step,
          ang = e.mid + off,
          b = loc(ang, e.box)
        if (b) {
          q.push({ b, off, ang, extra: 0 })
          for (let ext of N <= 17 ? [] : [54, 85]) {
            let x = b.x + ext * cos(ang),
              y = b.y + ext * sin(ang)
            if (x - b.w / 2 < margin || x + b.w / 2 > 1080 - margin || y - b.h / 2 < top || y + b.h / 2 > bot)
              continue
            q.push({ b: { ...b, x, y }, off, ang, extra: ext })
          }
        }
      }
      return q
    })
    let first = rows.findIndex((e) => e.w === Math.max(...rows.map((z) => z.w)))
    let paths = [{ cost: 0, last: null, prev: null }]
    for (let j = 0; j < rows.length; j++) {
      let i = (first + j) % rows.length,
        e = rows[i],
        next = []
      for (let opt of cand[i]) {
        let b = opt.b,
          angle = Math.atan2(b.y - Y, b.x - 540),
          dd = Math.atan2(sin(angle - e.mid), cos(angle - e.mid))
        if (abs(dd) > (e.other || d.model || N <= 17 ? 0.36 : e.w < 0.01 ? 0.29 : 0.26)) continue
        let price = dd ** 2 * (1 + e.w * 4) + (opt.extra / 400) ** 2
        let winner = null,
          low = Infinity
        for (let path of paths) {
          if (path.cost >= low) continue
          if (
            path.last &&
            (clash(opt.b, path.last.b) ||
              path.last.off - opt.off >= (rows[(i + rows.length - 1) % rows.length].w + e.w) * pi)
          )
            continue
          if (path.last) {
            let aa = path.last.b,
              bb = opt.b,
              an = Math.atan2(aa.y - Y, aa.x - 540),
              bn = Math.atan2(bb.y - Y, bb.x - 540)
            if (
              Math.atan2(sin(bn - an), cos(bn - an)) < 0.122 &&
              e.w + rows[(i + rows.length - 1) % rows.length].w < 0.45
            )
              continue
          }
          if (path.prev && clash(opt.b, path.prev.b)) continue
          if (j === rows.length - 1 && clash(path.init, opt.b)) continue
          low = path.cost
          winner = path
        }
        if (winner)
          next.push({
            cost: low + price,
            last: opt,
            prev: winner.last,
            init: winner.init || opt.b,
            parent: winner,
            i,
          })
      }
      if (!next.length) {
        ok = false
        break
      }
      paths = next
    }
    if (!ok) continue
    let win = paths.reduce((a, b) => (a.cost < b.cost ? a : b))

    let path = win
    while (path.last) {
      Object.assign(rows[path.i], path.last)
      path = path.parent
    }
    for (const row of rows) {
      const b = row.b
      if (row.w < 0.01 && b.y < Y - R && abs(b.x - 540) < R * 0.5) {
        const lifted = { ...b, y: max(top + b.h / 2, b.y - 14) }
        if (!rows.some((other) => other !== row && clash(lifted, other.b))) row.b = lifted
      }
    }
    if (rows.some((e, i) => rows.slice(i + 1).some((g) => clash(e.b, g.b)))) continue
    return { rows, rest, n, start, attempts }
  }
  return null
}

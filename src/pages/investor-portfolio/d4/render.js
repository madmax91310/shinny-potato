import { loadPortfolioFont } from '../type.js'
import {
  TAU,
  pi,
  sin,
  cos,
  hypot,
  abs,
  max,
  min,
  clip,
  sum,
  fmt,
  colors,
  ctxNew,
  tools,
  tone,
  mix,
} from './canvas.js'
import { pngCredits } from '../png-credits.js'
import { preload } from './media.js'
import { boxes } from './geometry.js'
import { stats, header } from './header.js'
import { sectorArt } from './logos.js'
export function amount(total) {
  if (total >= 1e9) return fmt(total / 1e9, 2) + ' Md$'
  if (total >= 1e6) return fmt(total / 1e6, 2) + ' M$'
  return total.toLocaleString('fr-FR') + ' $'
}

export async function render(d, signal) {
  if (
    !d.t ||
    d.blocked ||
    !d.rows.length ||
    sum(d.rows) !== d.t ||
    d.rows.some((r) => r.value <= 0 || Math.abs(r.w - r.value / d.t) > 1e-12) ||
    new Set(d.rows.map((r) => r.cusip)).size !== d.rows.length
  )
    throw Error('Données non réconciliées')
  d = { ...d, rows: d.rows.slice().sort((a, b) => b.value - a.value || (a.cusip < b.cusip ? -1 : 1)) }
  d = { ...d, rows: d.rows.map((r, i) => ({ ...r, i })) }
  const { name, k, entity, rows } = d,
    mode = 4
  await loadPortfolioFont()
  signal?.throwIfAborted()
  const c = ctxNew()
  const ink = '#10211f',
    green = '#006346',
    paper = '#fbfcf9'
  const X = 540,
    Y = d.model ? 730 : 712
  let layout = null,
    R
  for (let [r, fs, ps] of [
    [383, 36, 39],
    [378, 33, 35],
    [373, 34, 36],
    [361, 33, 34],
    [348, 32, 34],
    [330, 32, 34],
  ]) {
    d.fs = rows.length <= 7 ? 40 : fs
    d.ps = rows.length <= 7 ? 43 : ps
    let l = boxes(d, r, Y)
    if (l && (!layout || l.n > layout.n)) {
      layout = { ...l, ps: d.ps }
      R = r
    }
    if (l?.n === rows.length) break
    if (r === 348 && layout) break
  }
  if (!layout) throw Error('Placement ' + k)
  const inner = Math.round(R * (rows.length <= 7 ? 0.544 : rows.length <= 16 ? 0.503 : 0.472))
  const { n, rest } = layout,
    meta = {
      mode,
      n,
      rest: sum(rest),
      count: rest.length,
      order: [],
      inside: [],
      mosaic: [],
      outside: [],
      empty: [],
      radius: R,
      inner,
      rotation: layout.start,
      attempts: layout.attempts,
      labels: [],
      stat: null,
    }
  // Issuer symbols belong only to the aggregate. Never assign a stock ticker
  // or an equity logo to an individual convertible bond or warrant.
  const seen = new Set()
  const candidates = []
  for (const r of rest) {
    r.art = r.issuerArt || r.art
    if (!r.art || seen.has(r.art.id)) continue
    seen.add(r.art.id)
    candidates.push(r)
  }
  meta.otherTitles = rest.reduce((total, row) => total + row.ids.length, 0)
  meta.missingArt = rest.filter((r) => !r.art).length
  meta.availableMarks = candidates.length
  const cache = await preload({ ...d, rows: [...rows.slice(0, n), ...candidates] }, signal)
  const { txt, line, dot, img } = tools(c, cache)
  for (const r of [...layout.rows, ...rest]) if (!cache[r.art?.id]) r.art = null
  c.fillStyle = paper
  c.fillRect(0, 0, 1080, 1350)
  meta.stat = stats(d)
  header(c, d)
  const pts = (a, r) => [X + cos(a) * r, Y + sin(a) * r]
  const path = (e) => {
    c.beginPath()
    c.arc(X, Y, R, e.from, e.to)
    c.arc(X, Y, inner, e.to, e.from, true)
    c.closePath()
  }
  const bg = (e) => {
    if (e.other) return 'edf3ee'
    if (e.art?.id === 'anglogold') return '394450'
    if (e.art?.id === 'american-express') return '006fcf'
    let h =
      colors[e.tk] ||
      (e.art
        ? ['e4edf3', 'e1ede8', 'ffeedc', 'ebe8f8', 'f5e1e3', 'd8eff1'][
            Array.from(e.cusip).reduce((a, b) => a + b.charCodeAt(0), 0) % 6
          ]
        : null) ||
      ['385476', 'cde0d4', 'e7c192', '255e55', '964566', '604d87'][e.i % 6]

    if (tone(h) < 0.65) h = mix(h, '080f12', 0.06)
    return h
  }
  const tint = (a, h) =>
    a.id === 'wiki-PDD_Holdings'
      ? null
      : a.id === 'twist'
        ? '#fff'
        : a.id === 'cocacola'
          ? '#fff'
          : a.mono
            ? tone(h) > 0.57
              ? '#102323'
              : '#ffffff'
            : ''
  for (let e of layout.rows) {
    path(e)
    c.fillStyle = '#' + bg(e)
    c.fill()
    meta.order.push([e.tk, e.value])
  }
  for (let [i, e] of layout.rows.entries()) {
    let prev = layout.rows[(i + layout.rows.length - 1) % layout.rows.length]
    if (min(prev.w, e.w) * TAU * inner > 7) line(...pts(e.from, inner), ...pts(e.from, R), paper, 2.3)
  }
  const { logo, mosaic } = sectorArt({
    c,
    cache,
    X,
    Y,
    R,
    inner,
    path,
    pts,
    img,
    bg,
    tint,
    meta,
    rest: candidates,
  })
  let external = []
  for (let e of layout.rows) {
    if (e.other) {
      mosaic(e)
      continue
    }
    if (!logo(e)) {
      if (e.art) external.push(e)
      else meta.empty.push(e.i)
      let [x, y] = pts(e.mid, (R + inner) / 2),
        col = tone(bg(e)) > 0.58 ? '#123934' : 'white'
      if (d.model) {
        let a = e.cusip,
          u = min(56, (e.w * TAU * (R + inner)) / 5)
        c.save()
        path(e)
        c.clip()
        c.translate(x, y)
        c.scale(u / 50, u / 50)
        c.lineWidth = 6
        c.lineCap = 'round'
        c.lineJoin = 'round'
        c.strokeStyle = col
        function draw(...p) {
          c.beginPath()
          for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
          c.stroke()
        }
        if (/reit|real-estate/.test(a)) {
          draw(-40, 0, 0, -34, 40, 0)
          draw(-30, 0, -30, 33, 30, 33, 30, 0)
          draw(-8, 32, -8, 10, 8, 10, 8, 32)
        } else if (/treasury|bills|corporate|bonds|tips/.test(a)) {
          draw(-40, -17, 0, -38, 40, -17, -40, -17)
          for (let xx of [-26, 0, 26]) draw(xx, -6, xx, 21)
          draw(-39, 32, 39, 32)
        } else if (/gold|resources|commodities/.test(a)) {
          for (let [x, y] of [
            [0, -24],
            [-23, 8],
            [23, 8],
          ])
            draw(x - 20, y + 18, x - 12, y, x + 12, y, x + 20, y + 18, x - 20, y + 18)
        } else if (a === 'cash') {
          txt('$', 0, 1, 80, 700, col)
        } else {
          draw(-36, 33, -36, 20)
          draw(-6, 33, -6, 6)
          draw(25, 33, 25, -9)
          draw(-41, 1, -17, -21, -4, -12, 33, -41)
          draw(11, -41, 33, -41, 33, -20)
        }
        c.restore()
      } else if (e.w > 0.044) {
        txt(e.tk || e.name.slice(0, 7), x, y, 42, 780, col, 'center', min(163, TAU * inner * e.w * 0.7))
      }
    }
  }
  dot(X, Y, inner + 1, paper)
  dot(X, Y, inner - 5, '#e7eeea')
  c.save()
  c.clip()
  if (d.photo.file && cache['photo-' + k]) {
    let im = cache['photo-' + k],
      h = inner * 2,
      scale = min((h * 1.28) / im.width, (h * 0.965) / im.height)
    c.drawImage(
      im,
      X - (im.width * scale) / 2,
      Y + inner - im.height * scale,
      im.width * scale,
      im.height * scale,
    )
    if (/^CC BY/.test(d.photo.license)) photoCredit(c, d.photo, X, Y, inner, paper)
  } else if (k === 'berkshire') {
    txt('BERKSHIRE', X, Y - 21, 47, 850, ink, 'center', inner * 1.78)
    txt('HATHAWAY', X, Y + 27, 43, 675, green, 'center', inner * 1.66)
  } else if (cache[d.logo?.id]) {
    img(cache[d.logo.id], X, Y, inner * 1.7, inner)
  } else {
    txt(String(rows.length), X, Y - 24, inner * 0.64, 825, '#093d32', 'center', inner * 1.55)
    txt(
      d.model ? 'classes d’actifs' : d.grouped ? 'expositions' : 'positions',
      X,
      Y + inner * 0.32,
      36,
      670,
      green,
      'center',
      inner * 1.56,
    )
  }
  c.restore()
  const occupied = layout.rows.map((e) => e.b)
  let leaders = []
  for (let e of layout.rows) {
    let b = e.b,
      { x, y, w, h } = b,
      [sx, sy] = pts(e.mid, R + 2)
    let u = clip(sx, x - w / 2, x + w / 2),
      v = clip(sy, y - h / 2, y + h / 2),
      dist = hypot(sx - u, sy - v)
    let ang = Math.atan2(y - Y, x - X),
      delta = ang - e.mid
    delta = Math.atan2(sin(delta), cos(delta))
    let endR = R + 8
    let ptsLine = [pts(e.mid, R + 2)]
    for (let j = 0; j <= 16; j++) ptsLine.push(pts(e.mid + (delta * j) / 16, R + 2 + (5 * j) / 16))
    // Keep tiny adjacent sectors independently traceable near noon.
    if (e.w < 0.01 && y < Y - R && abs(sx - X) < R * 0.25) {
      const target = clip(sx, x - w / 2 + 12, x + w / 2 - 12)
      const bottom = y + h / 2 + 4
      if (bottom < sy - 6)
        ptsLine = [
          [sx, sy],
          [sx, sy - 5],
          [target, bottom],
        ]
    }
    let [a1, a2] = ptsLine.at(-1),
      q = min((w / 2 + 4) / abs(cos(ang)), (h / 2 + 4) / abs(sin(ang)))
    let end = [x - cos(ang) * q, y - sin(ang) * q]
    if (ptsLine.length !== 3 && hypot(end[0] - X, end[1] - Y) > endR) {
      for (let f = 0.05; f <= 1.01; f += 0.05) {
        let pt = [a1 + (end[0] - a1) * f, a2 + (end[1] - a2) * f]
        if (occupied.some((t) => abs(pt[0] - t.x) < t.w / 2 + 3 && abs(pt[1] - t.y) < t.h / 2 + 3)) break
        ptsLine.push(pt)
      }
    }
    if ((!e.other || e.w < 0.14) && (abs(delta) > min(0.065, e.w * pi * 0.8) || dist > 43 || e.w < 0.018)) {
      c.beginPath()
      for (let [x0, y0] of ptsLine) c.lineTo(x0, y0)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.lineWidth = 2.2
      c.strokeStyle = '#73928b'
      c.stroke()
      dot(sx, sy, 2.7, green)
      leaders.push(ptsLine)
    }
    let { name: tk, p, size: sz } = e.box,
      ps = layout.ps
    let y0 = y - (e.other ? 16 : 0)
    const lines = e.box.lines || [tk]
    const extra = (lines.length - 1) * (sz + 4)
    const fs = Math.min(...lines.map((line, i) =>
      txt(line, x, y0 - ps / 2 - 1 - extra / 2 + i * (sz + 4), sz, 800, ink, 'center', w)))
    const fp = txt(p, x, y0 + (sz + extra) / 2 + 1, ps, 850, green, 'center', w)
    if (e.other)
      txt(
        meta.otherTitles.toLocaleString('fr-FR') + ' titres',
        x,
        y + h / 2 - 14,
        27,
        570,
        '#465d56',
        'center',
        w - 2,
      )
    meta.labels.push({ i: e.i, x, y, w, h, fs, fp })
  }
  for (let e of external) {
    let { x, y, w, h } = e.b,
      im = cache[e.art.id],
      ok = false
    for (let side of [Math.sign(x - X) || 1, -Math.sign(x - X) || 1, 2, -2, 3, -3, 4, -4]) {
      let f = min((e.tk === 'SEG' ? 122 : 87) / im.width, 50 / im.height),
        ww = f * im.width,
        hh = f * im.height
      if (min(ww, hh) < 15) continue
      let xx = x + (abs(side) === 1 ? side * ((w + ww) / 2 + 11) : 0),
        yy = y + (abs(side) === 2 ? (side / 2) * ((h + hh) / 2 + 8) : 0)
      if (abs(side) >= 3 && e.tk !== 'PSUS') continue
      if (abs(side) >= 3) {
        xx = x + (Math.sign(side) * (w + ww)) / 2
        yy = y + (abs(side) === 3 ? -1 : 1) * ((h + hh) / 2 + 1)
      }
      if (
        xx - ww / 2 < 16 ||
        xx + ww / 2 > 1064 ||
        yy - hh / 2 < 226 ||
        yy + hh / 2 > 1196 ||
        hypot(max(abs(xx - X) - ww / 2, 0), max(abs(yy - Y) - hh / 2, 0)) < R + 24
      )
        continue
      if (occupied.some((t) => abs(xx - t.x) < (ww + t.w) / 2 + 7 && abs(yy - t.y) < (hh + t.h) / 2 + 7))
        continue
      if (leaders.some((l) => l.some(([lx, ly]) => abs(lx - xx) < ww / 2 + 5 && abs(ly - yy) < hh / 2 + 5)))
        continue
      img(im, xx, yy, ww, hh, 0, e.tk === 'PSUS' ? '#173f60' : e.art.mono ? green : '')
      occupied.push({ x: xx, y: yy, w: ww, h: hh })
      meta.outside.push(e.i)
      ok = true
      break
    }
    if (!ok) meta.empty.push(e.i)
  }
  const footer = d.model ? ['Épargnant Libre'] : [amount(d.t), 'Épargnant Libre']
  if (!d.model) txt(footer[0], 540, 1240, 56, 815, ink)
  txt('Épargnant Libre', 540, 1305, 40, 810, green)
  meta.footer = footer

  const credits = {
    ...d.photo,
    adaptation: d.photo.file ? 'Détourage du dépôt, recadrage circulaire' : 'Sans photographie',
  }

  meta.angles = layout.rows.map((e) => [e.from, e.to])
  meta.leaders = leaders
  meta.extras = occupied.slice(layout.rows.length)
  const positions = layout.rows.map((e) => ({
    label: e.box.name,
    value: e.value,
    weight: e.w,
    ids: (e.other ? rest : [e]).flatMap((r) => r.ids),
  }))
  const logos = [...meta.inside, ...meta.mosaic, ...meta.outside.map((i) => ({ i }))].map((z) => ({
    ...rows[z.i].art,
    rank: z.i + 1,
  }))
  const png = pngCredits(c.canvas.toDataURL(), {
    title: name,
    description: entity,
    source: d.sources,
    portrait: cache['photo-' + k] ? credits : null,
    visual: { logos, center: cache['photo-' + k] ? 'portrait' : 'filing-symbol' },
    periodEnd: d.period,
    scope: d.model ? 'Allocation modèle' : 'Déclaration SEC 13F hors options',
    view: d.view,
    count: d.original.length,
    total: d.t,
    positions,
    meta,
  })
  c.canvas.width = 0
  return { meta, png }
}

// Attribute the photograph on its own edge even when a platform strips iTXt.
function photoCredit(c, photo, x, y, inner, paper) {
  const text = photo.author + ' · ' + photo.license + ' · adaptée'
  const radius = inner - 15
  c.save()
  c.translate(x, y)
  c.font = '600 17px PortfolioInter'
  c.letterSpacing = '0px'
  const widths = Array.from(text, (ch) => c.measureText(ch).width)
  const angle = widths.reduce((a, b) => a + b, 0) / radius
  c.beginPath()
  c.arc(0, 0, radius, Math.PI / 2 - angle / 2 - 0.055, Math.PI / 2 + angle / 2 + 0.055)
  c.lineWidth = 24
  c.strokeStyle = paper
  c.stroke()
  c.rotate(angle / 2)
  c.fillStyle = '#153f36'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  Array.from(text).forEach((ch, i) => {
    const turn = -widths[i] / radius / 2
    c.rotate(turn)
    c.fillText(ch, 0, radius)
    c.rotate(turn)
  })
  c.restore()
}

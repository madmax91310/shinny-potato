import { budgetSegments } from './flows.js'
import { display, join, identity, period } from './labels.js'
import { planColumns } from './layout.js'
import { detailPages } from './pages.js'
export async function drawBudget(p, deferPages = false) {
  const can = document.createElement('canvas')
  can.width = 1080
  can.height = 1350
  const g = can.getContext('2d'),
    boxes = [],
    errors = []
  const white = '#ffffff',
    ink = '#122e2b',
    green = '#003c32',
    em = '#006747',
    sub = '#425d58',
    light = '#b8f5a5',
    coral = '#ffb6a2',
    red = '#9d2820',
    blue = '#234e60',
    teal = '#008767',
    rule = '#d4dfda'
  const unit = p.c === 'EUR' ? '€' : p.c === 'USD' ? '$' : p.c
  const cents = (r) => {
    if (!Number.isFinite(r.amount) || r.amount < 0) throw Error('Montant à vérifier')
    return Math.round(r.amount * 100)
  }
  const sum = (rows) => rows.reduce((n, r) => n + cents(r), 0)
  const money = (n) =>
    (n < 0 ? '−' : '') +
    Math.abs(n / 100).toLocaleString('fr-FR', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 }) +
    ' ' +
    unit
  const inc = p.inc,
    groups = [...p.cols.map((c) => c.rows), p.plan.rows],
    has = !!groups[2].length
  const [I, E, T, F, B] = p.totals
  const neg = B < 0,
    dense = groups.flat().length >= 17
  const m = 46,
    W = 1080 - 2 * m,
    xr = 1080 - m
  const rectangle = (x, y, w, h, c) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const dot = (x, y, c, r = 9) => {
    g.fillStyle = c
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  let last = ''
  function face(s, b, f) {
    let key = b + ' ' + s + 'px BudgetD' + f
    if (key !== last) {
      g.font = last = key
    }
  }
  function width(t, s, b = 480, f = 'N') {
    face(s, b, f)
    return g.measureText(t).width
  }
  function text(t, x, y, size, b = 500, color = ink, align = 'left', max = W, f = 'N', role = 'legend') {
    if (!t) return
    let s = size
    while (width(t, s, b, f) > max && s > 22) s--
    if (width(t, s, b, f) > max || s < 25) errors.push('width')
    g.fillStyle = color
    g.textAlign = align
    const base = Math.round(y + s * 0.35),
      d = g.measureText(t)
    g.fillText(t, x, base)
    const box = {
      t,
      l: x - d.actualBoundingBoxLeft,
      r: x + d.actualBoundingBoxRight,
      u: base - d.actualBoundingBoxAscent,
      d: base + d.actualBoundingBoxDescent,
      s,
      role,
      color,
      f,
    }
    if (box.l < 23 || box.r > 1057 || box.u < 0 || box.d > 1350) errors.push('border')
    for (const q of boxes)
      if (Math.min(q.r, box.r) - Math.max(q.l, box.l) > 1 && Math.min(q.d, box.d) - Math.max(q.u, box.u) > 1)
        errors.push('overlap')
    boxes.push(box)
  }
  function wrap(t, max, s, b = 480, f = 'N') {
    let z = []
    for (let word of t.split(' ')) {
      let k = z.length - 1
      if (k >= 0 && width(z[k] + ' ' + word, s, b, f) <= max) z[k] += ' ' + word
      else z.push(word)
    }
    return z
  }
  rectangle(0, 0, 1080, 1350, white)
  const planned = has && groups[2].every((r) => r.status === 'planned'),
    paid = has && groups[2].every((r) => r.status === 'paid')
  const mixed = p.plan.distinct,
    pre = !!p.kind || p.projected
  const pay = planned
    ? 'Versements prévus'
    : paid
      ? 'Versements effectués'
      : mixed
        ? p.plan.mixed && groups[2].some((r) => r.status === 'paid')
          ? 'Versés et prévus'
          : 'Versements'
        : 'Versements'
  const final = p.avg
    ? 'Solde avant placements'
    : neg
      ? planned || pre
        ? 'Déficit prévu'
        : has
          ? 'Déficit après versements'
          : 'Déficit mensuel'
      : B === 0
        ? planned || pre
          ? 'Solde prévu'
          : 'Solde en fin de mois'
        : pre || planned || mixed
          ? 'Marge prévue'
          : has
            ? 'Reste après versements'
            : 'Reste en fin de mois'
  const before =
    F < 0
      ? 'Déficit avant versements'
      : F === 0
        ? 'Solde avant versements'
        : paid
          ? 'Capacité d’épargne'
          : 'Disponible avant versements'
  const title = 'Le budget ' + (/^[aeiouhéèêàâîôùëïü]/i.test(p.n) ? 'd’' : 'de ') + p.n
  const meta = identity(p),
    sz = dense ? 29 : 32
  const balanceLines = (t, max, s, b) => {
    const lines = wrap(t, max, s, b, 'N')
    if (lines.length !== 2) return lines
    const parts = t.split(' · ')
    let best = Infinity,
      chosen = lines
    for (let k = 1; k < parts.length; k++) {
      let l = join(parts.slice(0, k)),
        r = join(parts.slice(k))
      const a = width(l, s, b),
        c = width(r, s, b)
      if (Math.max(a, c) <= max && Math.abs(a - c) < best) {
        best = Math.abs(a - c)
        chosen = [l, r]
      }
    }
    return chosen
  }
  const info = balanceLines(meta, W, sz, 470)
  const titles = width(title, 52, 770, 'I') > W ? wrap(title, W, 52, 770, 'I') : [title]
  const offset = (titles.length - 1) * 60,
    line = offset + 198 + (info.length - 1) * (sz + 5)
  const thick = dense ? 102 : 129,
    H = line + thick
  rectangle(0, 0, 1080, H, green)
  text(period(p), m, 37, 29, 560, '#c7e8d9', 'left', p.adapted ? 800 : W, 'N', 'period')
  if (p.adapted) text('Cas adapté', xr, 37, 28, 500, '#c7e8d9', 'right', 170)
  titles.forEach((t, i) => text(t, m, 97 + i * 60, titles.length === 1 ? 68 : 52, 770, white, 'left', W, 'I', 'title'))
  info.forEach((t, i) => text(t, m, offset + 160 + i * (sz + 5), sz, 470, white, 'left', W, 'N', 'meta'))
  rectangle(m, line, W, 2, '#507a6e')
  const resultColor = neg ? coral : B ? light : white
  const c = line + thick / 2
  text(final, m, c, 41, 620, white, 'left', Math.min(550, W - width(money(B), 67, 790, 'I') - 25), 'N', 'result')
  text(
    money(B),
    xr,
    c - 1,
    dense ? 75 : 94,
    790,
    resultColor,
    'right',
    Math.max(423, W - width(final, 41, 620) - 26),
    'I',
    'balance',
  )
  const segments = budgetSegments(p)
  const kpis = [['Revenus', I, green], ['Dépenses', E, blue], ...(has ? [[pay, T, teal]] : [])]
  const step = W / kpis.length
  kpis.forEach(([l, n], i) => {
    let x = m + step * i + (i ? 10 : 0),
      max = step - (i === kpis.length - 1 ? 10 : i ? 38 : 29)
    if (i) rectangle(x - 19, H + 26, 2, 83, rule)
    text(l, x, H + 36, 32, 560, sub, 'left', max, 'N', 'kpi-label')
    text(
      (!i && p.approx ? '≈ ' : '') + money(n),
      x,
      H + 89,
      i ? 52 : 58,
      760,
      i === 1 ? ink : em,
      'left',
      max,
      'I',
      ['income', 'expenses', 'transfers'][i],
    )
  })
  let y = H + (dense ? 126 : 141)
  if (segments.length) {
    let x = m
    let start = m
    for (const { label, color, ratio } of segments) {
      const len = W * ratio
      rectangle(x, y, len, 16, color)
      x += len
      dot(start + 7, y + 46, color, 7)
      text(label, start + 25, y + 46, 30, 570, sub, 'left', W / segments.length - 35, 'N', 'part')
      start += W / segments.length
    }
    y += dense ? 80 : 91
  } else {
    rectangle(m, y - 4, W, 2, rule)
    y += 26
  }
  const src = inc.map(
    (r) =>
      (p.catalogue ? display(r.label) : r.label) +
      (r.inKind ? ' (hors total)' : '') +
      (inc.length > 1 || r.inKind ? ' : ' + money(cents(r)) : ''),
  )
  const basis =
    p.basis &&
    p.basis !== 'Montants mensuels' &&
    !join(src).toLowerCase().includes(p.basis.toLowerCase()) &&
    !(p.basis === 'Moyenne sur l’année' && src.join().match(/année|annualis/))
      ? p.basis
      : ''
  let desc = join([...src, basis, p.scope, p.incomePeriod])
  const ss = dense ? 29 : 31
  const sources = balanceLines(desc, W, ss, 480)
  sources.forEach((t, i) => text(t, m, y + i * (ss + 5), ss, 480, sub, 'left', W, 'N', 'source'))
  let top = y + (sources.length - 1) * (ss + 5) + (dense ? 29 : 37)
  const bottom = T ? (dense ? 1181 : 1163) : 1239
  if (T) {
    rectangle(m, dense ? 1195 : 1180, W, dense ? 65 : 77, F === 0 ? '#edf0ef' : F < 0 ? '#ffede8' : '#e4f4eb')
    let col = F < 0 ? red : F === 0 ? ink : green
    text(before, m + 24, dense ? 1227 : 1218, 35, 600, col, 'left', 562, 'N', 'beforeLabel')
    text(money(F), xr - 24, dense ? 1227 : 1218, 44, 750, col, 'right', 365, 'I', 'available')
  }
  const z = width('Épargnant Libre', 38, 755, 'I'),
    x = (1080 - z - 63) / 2
  g.save()
  g.translate(x, 1304)
  g.scale(1.12, 1.12)
  g.fillStyle = green
  g.fill(new Path2D('M21 17C21 2 13 -7 0 -7C0 7 9 17 21 17M21 6C20 -11 29 -21 44 -21C44 -6 37 4 21 6'))
  g.restore()
  text('Épargnant Libre', x + 63, 1304, 38, 755, green, 'left', 480, 'I', 'brand')
  const rows = groups.flatMap((list, j) =>
    list.map((r, i) => {
      let label = p.catalogue ? display(r.label) : r.label
      if (j === 2 && mixed)
        label =
          (r.status === 'paid' ? 'Versé · ' : r.status === 'planned' ? 'Prévu · ' : 'Au budget · ') +
          label.replace(/ prévu(e|s)?$/, '')
      return { j, i, label, n: money(cents(r)) }
    }),
  )
  const headings = [
    groups[0].some((r) => r.mixed) ? 'Dépenses courantes' : 'Dépenses contraintes',
    'Autres dépenses',
    pay,
  ]
  const space = bottom - top,
    gap = dense ? 30 : 36
  const lay = errors.length ? null : await planColumns({ rows, W, gap, dense, space, width, wrap })
  if (lay) {
    const { s, f, area, hh, lh, ls } = lay
    const spanning = lay.split && ls[1][0].j === 0
    if (spanning) {
      rectangle(m, top, W, 3, green)
      text(headings[0], m, top + hh * 0.53, Math.min(36, s + 1), 720, green, 'left', 600, 'N', 'category')
      text(money(sum(groups[0])), xr, top + hh * 0.53, Math.min(34, s), 720, green, 'right', 350, 'N', 'subtotal')
    }
    for (let [k, list] of ls.entries()) {
      const left = m + k * (area + gap),
        right = left + area
      let height = list.reduce((h, r, i) => h + r.h + (!r.i ? hh + (i ? 10 : 0) : 0), 0)
      const pad = Math.min(s * 0.9, (space - height - (spanning && k ? hh : 0)) / list.length)
      let pos = top + (spanning ? hh : 0)
      for (let [idx, r] of list.entries()) {
        if (!r.i && !(spanning && r.j === 0)) {
          if (idx) pos += 10
          let hcol = r.j === 2 ? em : green
          rectangle(left, pos, area, 3, hcol)
          const total = r.j === 2 ? '' : money(sum(groups[r.j]))
          const tw = total ? width(total, Math.min(34, s), 720, 'N') + 12 : 0
          text(headings[r.j], left, pos + hh * 0.53, Math.min(36, s + 1), 720, hcol, 'left', area - tw, 'N', 'category')
          text(total, right, pos + hh * 0.53, Math.min(34, s), 720, hcol, 'right', tw, 'N', 'subtotal')
          pos += hh
        } else if (idx || !spanning) rectangle(left, pos, area, idx ? 1.5 : 3, idx ? rule : r.j === 2 ? em : green)
        const ht = r.h + pad,
          cy = pos + ht / 2
        r.lines.forEach((l, t) =>
          text(
            l,
            left,
            cy + (t - (r.lines.length - 1) / 2) * lh,
            s,
            465,
            r.j === 2 ? em : ink,
            'left',
            r.max,
            f,
            'detail',
          ),
        )
        text(r.n, right, cy, s, 710, r.j === 2 ? em : ink, 'right', r.nw + 1, f, 'amount')
        pos += ht
      }
    }
  }
  if (errors.length || !lay || boxes.some((b) => ['detail', 'amount'].includes(b.role) && b.s < 34)) {
    can.width = 0
    return detailPages(p, { money, headings, rows, title, final, before, pay, meta, basis, segments, deferPages })
  }
  return [can]
}

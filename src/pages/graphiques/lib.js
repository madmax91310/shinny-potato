export const normalize = (value) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// The midpoint of the tied block, scaled to [0,1].
export function rank(rows, axis, value) {
  let total = 0
  for (const row of rows)
    total += row[axis] < value ? 2 : Number(row[axis] === value)
  return (total - 1) / (2 * (rows.length - 1))
}

export function alternative({ rows, x, y, heading, subtitle, ends }) {
  const range = (i) => {
    const order = [...rows].sort((a, b) => a[i] - b[i])
    return [order[0], order.at(-1)]
      .map((r) => r[0] + ' (' + r[i].toLocaleString('fr-FR') + ')')
      .join(' à ')
  }
  return (
    heading +
    '. ' +
    subtitle +
    '. ' +
    ends[0] +
    ' à gauche, ' +
    ends[1].toLowerCase() +
    ' à droite. ' +
    ends[2] +
    ' en haut, ' +
    ends[3].toLowerCase() +
    ' en bas. ' +
    rows.length +
    ' éléments. De gauche à droite, ' +
    x[1] +
    ' de ' +
    range(1) +
    '. De bas en haut, ' +
    y[1] +
    ' de ' +
    range(2) +
    '. Valeurs complètes dans le tableau.'
  )
}

export const X = 782,
  Y = 825
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export function labelSize(n) {
  return n <= 10
    ? 29
    : n <= 22
      ? 23
      : n <= 30
        ? 20
        : n <= 42
          ? 18
          : n <= 55
            ? 16
            : 13
}
export function side(card, row, axis) {
  if (card.id === '016') return row[axis] >= (axis === 1 ? 38 : 20000)
  return rank(card.rows, axis, row[axis]) >= 0.5
}
export function format(v, u) {
  const n = v.toLocaleString('fr-FR', {
    maximumFractionDigits: u === '€/kWh' ? 3 : Math.abs(v) >= 1000 ? 0 : 2,
  })
  return u && u !== 'indice' ? n + ' ' + u : n
}
export function caption(card, r) {
  const name = r[4] || r[0]
  if (
    card.category === 'Humour' ||
    card.category === 'France' ||
    card.category === 'Métiers'
  )
    return [name, '']
  if (card.category === 'Banques')
    return [name, format(r[1], '€') + ' / ' + format(r[2], '€')]
  if (card.category === 'Argent') {
    const parts = name.split(' · ')
    if (card.id === '075') return [parts[0] + ' à ' + parts[1], parts[2]]
    if (card.id === '073')
      return [
        format(r[1], '€') + ' en réserve',
        format(
          Math.round(
            parseFloat(parts[0].split(' / ')[1].replace(',', '.')) * 1000,
          ),
          '€',
        ) +
          '/mois' +
          ' · ' +
          parts[1],
      ]
    if (card.id === '069')
      return [
        parts[0] + ' · ' + format(Math.round(r[1]), '€') + '/mois',
        parts[1] + ' d’intérêts',
      ]
    if (card.id === '072') return [parts[0], parts[1] + ' de plus']
    return parts
  }
  return [name, [1, 2].map((i) => format(r[i], card.units[i - 1])).join(' · ')]
}
export function layout(card, measure) {
  const rows = card.rows,
    n = rows.length
  const groups = [1, 2].map((i) =>
    Object.groupBy(rows, (r) => side(card, r, i)),
  )
  const coords = rows.map((row) => {
    function relative(i) {
      const group = groups[i - 1][side(card, row, i)]
      return group.length === 1 ? 0.5 : rank(group, i, row[i])
    }
    const right = side(card, row, 1),
      top = side(card, row, 2)
    const x = (right ? 886 : 158) + relative(1) * (right ? 490 : 518)
    const y = (top ? 710 : 1360) - relative(2) * (top ? 390 : 420)
    return { x, y, right, top, row }
  })
  for (let size = labelSize(n); size >= 8; size--) {
    const sub = Math.round(size * 0.85),
      icon = Math.round(size * (n > 54 ? 1.46 : 1.68))
    const items = coords.map((o) => {
      const [name, detail] = caption(card, o.row)
      const lines = [name]
      if (measure(name, size) > size * 8.6 && name.includes(' ')) {
        const words = name.split(' ')
        const cuts = words
          .slice(1)
          .map((_, i) => [
            words.slice(0, i + 1).join(' '),
            words.slice(i + 1).join(' '),
          ])
        const width = (l) => Math.max(...l.map((t) => measure(t, size)))
        lines.splice(0, 1, ...cuts.sort((a, b) => width(a) - width(b))[0])
      }
      const w =
        Math.ceil(
          Math.max(
            o.row[5]
              ? measure(o.row[5], icon)
              : card.category === 'Banques'
                ? icon * 3
                : (icon * 4) / 3,
            ...lines.map((s) => measure(s, size)),
            measure(detail, sub),
          ),
        ) + (n > 54 ? 7 : 10)
      const h =
        Math.ceil(
          icon + size * 1.16 * lines.length + (detail ? sub * 1.25 : 0),
        ) + (n > 54 ? 9 : 12)
      return { ...o, lines, detail, w, h, size, sub, icon }
    })
    if (separate(items)) return items
  }
  throw new Error('Disposition impossible ' + card.id)
}
// Each axis has two ordered halves. Only increase the gap between
// neighbours if two labels actually collide. All ties share their anchor.
function axis(boxes, coord, extent, lo, hi) {
  const values = [...new Set(boxes.map((b) => b[coord]))].sort((a, b) => a - b)
  const nodes = values.map((value) => ({
    value,
    min: lo,
    max: hi,
    pad: 0,
    edges: [],
  }))
  for (const b of boxes) {
    const i = values.indexOf(b[coord])
    b[coord + 'Index'] = i
    if (coord === 'y' && b.members.length > 1)
      nodes[i].pad = Math.max(
        nodes[i].pad,
        (b.h - Math.min(...b.members.map((m) => m.h))) / 2,
      )
    nodes[i].min = Math.max(nodes[i].min, lo + b[extent] / 2)
    nodes[i].max = Math.min(nodes[i].max, hi - b[extent] / 2)
  }
  for (let i = 1; i < nodes.length; i++)
    nodes[i].edges.push([i - 1, 1 + nodes[i].pad + nodes[i - 1].pad])
  function update() {
    for (const n of nodes) {
      n.low = n.min
      n.high = n.max
      for (const [j, gap] of n.edges)
        n.low = Math.max(n.low, nodes[j].low + gap)
      if (n.low > n.max) return false
    }
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i]
      for (const [j, gap] of n.edges)
        nodes[j].high = Math.min(nodes[j].high, n.high - gap)
    }
    for (const n of nodes) {
      let l = n.low
      for (const [j, gap] of n.edges) l = Math.max(l, nodes[j].pos + gap)
      n.pos = clamp(n.value, l, n.high)
    }
    for (const b of boxes) b['c' + coord] = nodes[b[coord + 'Index']].pos
    return true
  }
  function option(a, b) {
    let i = a[coord + 'Index'],
      j = b[coord + 'Index']
    if (j < i) [i, j] = [j, i]
    const gap = Math.ceil((a[extent] + b[extent]) / 2)
    const need = gap - (nodes[j].pos - nodes[i].pos)
    if (need <= 0) return null
    const room = nodes[j].high - nodes[i].low - gap
    return i === j || room < 0
      ? { score: Infinity }
      : {
          score: need / (1 + Math.min(room, 180) / 120),
          apply() {
            nodes[j].edges.push([i, gap])
            return update()
          },
        }
  }
  return { option, update }
}

function separate(items) {
  const groups = Object.values(
    Object.groupBy(items, (b) => [b.x, b.y].join('/')),
  ).map((members) => {
    const { x, y, right, top } = members[0]
    return {
      x,
      y,
      right,
      top,
      members,
      w: Math.max(...members.map((b) => b.w)),
      h: members.reduce((n, b) => n + b.h, 0),
    }
  })
  for (const boxes of Object.values(
    Object.groupBy(groups, (b) => 2 * b.right + b.top),
  )) {
    // Vary priority between the two axes before reducing the type size.
    if (
      ![1, 0.65, 1.5, 0.4, 2.5].some(
        (weight) =>
          arrange(boxes, weight) || arrange([...boxes].reverse(), weight),
      )
    )
      return false
    for (const g of boxes) {
      let y = g.cy - g.h / 2
      for (const b of g.members) {
        b.cx = g.cx
        b.cy = y + b.h / 2
        y += b.h
      }
    }
  }
  return true
}
function arrange(boxes, weight) {
  const { right, top } = boxes[0]
  const xAxis = axis(
    boxes,
    'x',
    'w',
    right ? X + 14 : 60,
    right ? 1478 : X - 14,
  )
  const yAxis = axis(boxes, 'y', 'h', top ? 260 : Y + 19, top ? Y - 54 : 1408)
  if (!xAxis.update() || !yAxis.update()) return false
  let dirty = true
  for (let pass = 0; dirty; pass++) {
    if (pass > boxes.length * 2) return false
    dirty = false
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i]
      for (let j = 0; j < i; j++) {
        const b = boxes[j]
        if (
          Math.abs(a.cx - b.cx) * 2 >= a.w + b.w - 1e-6 ||
          Math.abs(a.cy - b.cy) * 2 >= a.h + b.h - 1e-6
        )
          continue
        const x = xAxis.option(a, b),
          y = yAxis.option(a, b)
        const move = x.score * weight < y.score ? x : y
        if (!move.apply || !move.apply()) return false
        dirty = true
      }
    }
  }
  return true
}

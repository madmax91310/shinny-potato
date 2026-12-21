export function labelSize(count) {
  if (count <= 10) return 36
  if (count <= 28) return 30
  if (count <= 42) return 22
  if (count <= 75) return 19
  return 16
}

export const normalize = (value) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// The midpoint of the tied block, scaled to [0,1].
export function rank(rows, axis, value) {
  let total = 0
  for (const row of rows)
    total += row[axis] < value ? 2 : Number(row[axis] === value)
  return (total - 1) / (2 * (rows.length - 1))
}

export function alternative({ rows, x, y }) {
  const range = (i) => {
    const order = [...rows].sort((a, b) => a[i] - b[i])
    return [order[0], order.at(-1)]
      .map((r) => r[0] + ' (' + r[i].toLocaleString('fr-FR') + ')')
      .join(' à ')
  }
  return (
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

const overlaps = (a, b) =>
  Math.abs(a.cx - b.cx) * 2 < a.w + b.w && Math.abs(a.cy - b.cy) * 2 < a.h + b.h

// Work in 1400 logical pixels. Reserve anchors before placing any labels.
function crosses({ x, y, ex, ey }, box) {
  // Parametric segment against an axis-aligned rectangle.
  let start = 0,
    end = 1
  for (const [a, d, c, size] of [
    [x, ex - x, box.cx, box.w],
    [y, ey - y, box.cy, box.h],
  ]) {
    const lo = c - size / 2 - a,
      hi = c + size / 2 - a
    if (!d) {
      if (lo > 0 || hi < 0) return false
      continue
    }
    start = Math.max(start, (d > 0 ? lo : hi) / d)
    end = Math.min(end, (d > 0 ? hi : lo) / d)
    if (start > end) return false
  }
  return true
}

export function layout(rows, measure, size) {
  const points = rows.map((row) => ({
    row,
    x: 130 + 1140 * rank(rows, 1, row[1]),
    y: 1210 - 1070 * rank(rows, 2, row[2]),
  }))
  const occupied = points.map(({ x, y }) => ({ cx: x, cy: y, w: 14, h: 14 }))
  occupied.push(
    { cx: 700, cy: 675, w: 8, h: 1220 },
    { cx: 700, cy: 675, w: 1300, h: 8 },
  )
  const boxes = []
  const leaders = []
  for (const p of points) {
    const name = p.row[4] || p.row[0]
    const lines = ['']
    for (const word of name.split(/ +(?!(?:\d{3}\b|€))/)) {
      const phrase = (lines.at(-1) + ' ' + word).trim()
      if (lines.at(-1) && measure(phrase) > size * 8) lines.push(word)
      else lines[lines.length - 1] = phrase
    }
    const icon = p.row[3]
      ? size * 2
      : p.row[5] || rows.length <= 10
        ? size * 1.65
        : 0
    const w = Math.max(...lines.map(measure)) + icon + 18
    const h = Math.max(size * 1.6, lines.length * size * 1.2) + 8
    let best,
      score = Infinity
    // Keep names in the same quadrant as their point whenever space allows.
    function consider(cx, cy, ex, ey, penalty = 0) {
      const length = Math.hypot(p.x - ex, p.y - ey)
      if (length + penalty >= score) return
      const box = { cx, cy, w, h }
      if (occupied.some((b) => overlaps(b, box))) return
      const segment = { x: p.x, y: p.y, ex, ey }
      const cost =
        length +
        penalty +
        180 * leaders.filter((l) => crosses(l, box)).length +
        180 * boxes.filter((b) => crosses(segment, b)).length
      if (cost < score) {
        score = cost
        best = { ...p, ...box, lines, icon, ex, ey, segment }
      }
    }
    const across = (x, y) =>
      (x - 700) * (p.x - 700) < 0 || (y - 675) * (p.y - 675) < 0
    // Try all four edges. Penalise lines passing through other names or anchors.
    for (let d = 9; d < 700 && d < score; d += 8) {
      for (const delta of [0, 0.32, -0.32, 0.62, -0.62, 1, -1, 1.5, -1.5]) {
        for (const side of [1, -1, 2, -2]) {
          const vertical = Math.abs(side) === 2
          const cx =
            p.x + (vertical ? delta * w : Math.sign(side) * (w / 2 + d))
          const cy =
            p.y + (vertical ? Math.sign(side) * (h / 2 + d) : delta * h)
          if (
            cx - w / 2 < 62 ||
            cx + w / 2 > 1338 ||
            cy - h / 2 < 76 ||
            cy + h / 2 > 1274
          )
            continue
          const ex = vertical
            ? cx - Math.sign(delta) * Math.min(0.4, Math.abs(delta)) * w
            : cx - Math.sign(side) * (w / 2 - 4)
          const ey = vertical
            ? cy - Math.sign(side) * (h / 2 - 4)
            : cy - Math.sign(delta) * Math.min(0.4, Math.abs(delta)) * h
          consider(
            cx,
            cy,
            ex,
            ey,
            Math.abs(delta) * 4 + (across(cx, cy) ? 1500 : 0),
          )
        }
      }
    }
    // A dense cluster may need diagonal leaders to avoid crossing an axis.
    if (!best || score > 160) {
      for (let cx = 63 + w / 2; cx <= 1338 - w / 2; cx += 10) {
        if (Math.abs(cx - p.x) > score + w / 2) continue
        for (let cy = 77 + h / 2; cy <= 1274 - h / 2; cy += 9) {
          if (across(cx, cy)) continue
          const ex = cx + Math.max(-w / 2 + 4, Math.min(w / 2 - 4, p.x - cx))
          const ey = cy + Math.max(-h / 2 + 4, Math.min(h / 2 - 4, p.y - cy))
          consider(cx, cy, ex, ey)
        }
      }
    }
    if (!best) throw new Error('Placement impossible pour ' + name)
    boxes.push(best)
    leaders.push(best.segment)
    occupied.push(best)
  }
  return boxes
}

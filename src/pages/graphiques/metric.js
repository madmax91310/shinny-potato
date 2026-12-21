// One linear scale per dimension. Keep every marker fixed and move only its caption.
import { X, Y } from './lib.js'

const format = (v, unit) =>
  v.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) +
  (unit.startsWith('/') ? unit : unit ? ' ' + unit : '')

// Signed areas identify segments passing on opposite sides of both lines.
function crosses(x, y, ex, ey, q) {
  const side = (a, b) => (ex - x) * (b - y) - (ey - y) * (a - x)
  const other = (a, b) => (q.ex - q.x) * (b - q.y) - (q.ey - q.y) * (a - q.x)
  return (
    side(q.x, q.y) * side(q.ex, q.ey) < 0 && other(x, y) * other(ex, ey) < 0
  )
}

// Clip a segment to a rectangle centred at the origin.
function blocked(a, b, u, v, rx, ry) {
  let start = 0,
    end = 1
  for (const [from, to, r] of [
    [a, u, rx],
    [b, v, ry],
  ]) {
    if (from === to) {
      if (Math.abs(from) > r) return false
    } else {
      const lo = (-r - from) / (to - from),
        hi = (r - from) / (to - from)
      start = Math.max(start, Math.min(lo, hi))
      end = Math.min(end, Math.max(lo, hi))
    }
  }
  return start <= end
}

export function metricLayout(card, measure) {
  const scale = (axis, span) =>
    span /
    Math.max(
      ...card.rows.map((row) => Math.abs(row[axis + 1] - card.threshold[axis])),
    )
  const sx = scale(0, 594),
    sy = scale(1, 476)
  const points = card.rows.map((row, i) => ({
    row,
    i,
    x: X + (row[1] - card.threshold[0]) * sx,
    y: Y - (row[2] - card.threshold[1]) * sy,
  }))
  // Try the most constrained points first, then alternate the order if a label is boxed in.
  const sorted = points
    .slice()
    .sort((a, b) => Math.hypot(a.x - X, a.y - Y) - Math.hypot(b.x - X, b.y - Y))
  for (let turn = 0; turn < 2 * points.length; turn++) {
    const placed = []
    for (const p of sorted) {
      const { row, x, y } = p
      const dense = points.length >= 10
      const size = dense ? 31 : 34,
        sub = 26,
        icon = dense ? 44 : 48
      const name = row[4] || row[0]
      const lines = [name]
      if (measure(name, size) > 265 && name.includes(' ')) {
        const words = name.split(' ')
        const split = words
          .slice(1)
          .map((_, i) => [
            words.slice(0, i + 1).join(' '),
            words.slice(i + 1).join(' '),
          ])
        const width = (pair) => Math.max(...pair.map((t) => measure(t, size)))
        lines.splice(0, 1, ...split.sort((a, b) => width(a) - width(b))[0])
      }
      const detail = dense
        ? ''
        : card.units.map((unit, i) => format(row[i + 1], unit)).join(' · ')
      const h = Math.ceil(
        10 + icon + size * 1.16 * lines.length + (detail ? sub * 1.25 : 0),
      )
      const w =
        Math.ceil(
          Math.max(
            ...lines.map((t) => measure(t, size)),
            measure(detail, sub),
            icon,
          ),
        ) + 14
      const right = x >= X,
        top = y <= Y
      const left = (right ? X + 10 : 56) + w / 2,
        end = (right ? 1484 : X - 10) - w / 2
      const low = (top ? 265 : Y + 20) + h / 2,
        high = (top ? 758 : 1400) - h / 2
      let best
      for (let cy = low; cy <= high; cy += 10)
        for (let cx = left; cx <= end; cx += 10) {
          const ex = Math.max(cx - w / 2, Math.min(cx + w / 2, x)),
            ey = Math.max(cy - h / 2, Math.min(cy + h / 2, y))
          const distance =
            Math.hypot(ex - x, ey - y) + 0.2 * Math.hypot(cx - x, cy - y)
          if (distance > 380 || (best && distance >= best.distance)) continue
          if (
            points.some(
              (q) =>
                Math.abs(cx - q.x) < w / 2 + 10 &&
                Math.abs(cy - q.y) < h / 2 + 10,
            )
          )
            continue
          if (
            placed.some(
              (q) =>
                Math.abs(cx - q.cx) < (w + q.w) / 2 + 5 &&
                Math.abs(cy - q.cy) < (h + q.h) / 2 + 5,
            )
          )
            continue
          // Reserve the entire leader segment against other labels and markers.
          if (placed.some((q) => crosses(x, y, ex, ey, q))) continue
          if (
            placed.some(
              (q) =>
                blocked(
                  x - q.cx,
                  y - q.cy,
                  ex - q.cx,
                  ey - q.cy,
                  q.w / 2 + 2,
                  q.h / 2 + 2,
                ) ||
                blocked(
                  q.x - cx,
                  q.y - cy,
                  q.ex - cx,
                  q.ey - cy,
                  w / 2 + 2,
                  h / 2 + 2,
                ),
            )
          )
            continue
          if (
            points.some(
              (q) =>
                q !== p && blocked(x - q.x, y - q.y, ex - q.x, ey - q.y, 7, 7),
            )
          )
            continue
          best = {
            ...p,
            ex,
            ey,
            cx,
            cy,
            w,
            h,
            distance,
            lines,
            detail,
            size,
            sub,
            icon,
          }
        }
      if (!best) {
        sorted.push(sorted.shift())
        if (turn === points.length - 1) sorted.reverse()
        break
      }
      placed.push(best)
    }
    if (placed.length === points.length) return placed.sort((a, b) => a.i - b.i)
  }
  throw new Error(card.id + ' · ' + sorted[0].row[0])
}

export function markers(ctx, boxes) {
  for (const { x, y, ex, ey } of boxes) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(ex, ey)
    ctx.strokeStyle = '#68686d'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 7, 0, Math.PI * 2)
    ctx.lineWidth = 5
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.fillStyle = '#111'
    ctx.fill()
  }
}

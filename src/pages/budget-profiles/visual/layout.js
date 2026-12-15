import { loadCondensed } from "./fonts.js"
// Measure the entire list before drawing. Prefer complete groups and a shared
// heading when a first category has to cross the column break.
export async function planColumns({ rows, W, gap, dense, space, width, wrap }) {
  function layout(s, f, one, tight = false) {
    const area = one ? W : (W - gap) / 2,
      hh = s + (tight ? 6 : dense ? 9 : 16),
      lh = s * (tight ? 1 : dense ? 1.02 : 1.05)
    const list = rows.map((r) => {
      const nw = width(r.n, s, 710, f),
        max = area - nw - 14
      const lines = wrap(r.label, max, s, 465, f)
      return { ...r, nw, max, lines, h: lines.length * lh + (tight ? 1 : dense ? 3 : 6) }
    })
    if (list.some((r) => r.lines.some((line) => width(line, s, 465, f) > r.max))) return null
    const cost = (a, b) => list.slice(a, b).reduce((h, r, k) => h + r.h + (r.i === 0 ? hh + (k ? 10 : 0) : 0), 0)
    const n = list.length
    if (one) return cost(0, n) <= space ? { s, f, area, hh, lh, ls: [list], split: false } : null
    let best
    for (let k = 1; k < n; k++) {
      let l = cost(0, k),
        r = cost(k, n)
      if (Math.max(l, r) > space) continue
      let split = !!list[k].i
      if (split && list[k].j === 0 && r + hh > space) continue
      if (split && list[k].j === 1 && list[k - 1].i === 0) continue
      const score = Math.abs(l - r) + (split ? 100 : 0) + (split && list[k].j === 2 ? 120 : 0)
      if (!best || score < best.score)
        best = { s, f, area, hh, lh, ls: [list.slice(0, k), list.slice(k)], split, score }
    }
    return best
  }
  let lay
  if (rows.length <= 13) for (let s = 44; s >= 35 && !lay; s--) lay = layout(s, 'W', true)
  if (!lay && rows.length)
    for (let s = 40; s >= 34 && !lay; s--) {
      for (const f of ['W', 'N', 'R']) {
        if (f === 'R' && s > 34) continue
        if (f === 'R') await loadCondensed()
        lay = layout(s, f, false)
        if (lay) break
      }
      if (rows.length === 1) lay = layout(s, 'N', true)
    }
  if (lay?.split)
    for (let q = lay.s; q >= Math.max(lay.s - 2, 34) && lay.split; q--)
      for (const font of ['W', 'N', 'R']) {
        if (font === 'R' && q > 34) continue
        if (font === 'R') await loadCondensed()
        let alt = layout(q, font, false)
        if (alt && !alt.split) {
          lay = alt
          break
        }
      }
  // Engines disagree on a few word widths. Spend row padding before paginating.
  if (!lay && rows.length) await loadCondensed()
  return lay || (rows.length ? layout(34, 'R', rows.length < 2, true) : null)
}

import { pngCredits } from '../png-credits.js'
import { preload } from './media.js'
import { header } from './header.js'
import { ctxNew, tools, pc } from './canvas.js'
export async function detail(d, list, index, total, signal) {
  if (!list.length || list.length > 16 || d.model) throw Error('Page invalide')
  const cache = await preload({ rows: list }, signal)
  const c = ctxNew(),
    { txt, line, img, font } = tools(c, cache),
    green = '#006346',
    ink = '#112d26'
  c.fillStyle = '#fbfcf9'
  c.fillRect(0, 0, 1080, 1350)
  header(c, d, null, index + ' / ' + total)
  const pitch = Math.min(1030 / list.length, 153),
    top = 735 - (pitch * list.length) / 2
  for (const [i, e] of list.entries()) {
    const rank = d.original.indexOf(e) + 1,
      y = top + (i + 0.5) * pitch
    if (i) line(30, y - pitch / 2, 1050, y - pitch / 2, '#d7e4dc', 1.8)
    txt(String(rank), 102, y, 33, 600, '#547067', 'right', 75)
    const a = cache[e.art?.id]
    if (a) img(a, 162, y, 90, Math.min(pitch - 13, 59), 0, e.art.mono ? green : '')
    const val = pc(e.w)
    txt(val, 1050, y, 42, 780, green, 'right')
    let end = 1020 - c.measureText(val).width
    const tag = e.tk ? '$' + e.tk.replace('-', '.') : e.cusip
    txt(tag, end, y, e.tk ? 34 : 27, 690, '#386358', 'right')
    end -= c.measureText(tag).width + 27
    let x = a ? 226 : 120,
      label = e.full
    font(33, 690)
    while (label.length > 2 && c.measureText(label).width > end - x)
      label = label.replace(/.?…?$/u, '').slice(0, -1) + '…'
    txt(label, x, y, 42, 690, ink, 'left', end - x)
  }
  txt('Épargnant Libre', 540, 1305, 40, 810, green)
  const png = pngCredits(c.canvas.toDataURL(), {
    title: d.name,
    period: d.period,
    view: d.view,
    scope: 'Déclaration SEC 13F hors options',
    page: index,
    pages: total,
    classes: list.map((r) => r.cls),
    weights: list.map((r) => r.w),
    source: d.sources,
    rows: list.map((e) => [d.original.indexOf(e) + 1, e.cusip, e.issuer, e.value, e.art?.source]),
  })
  c.canvas.width = 0
  return png
}

import { period, join } from './labels.js'

// A long budget switches to a full-width ledger. Never split the amount from its row.
export function detailPages(
  p,
  { money, headings, rows, title, final, before, pay, meta, basis, segments, deferPages },
) {
  const measure = document.createElement('canvas').getContext('2d')
  const graphemes = new Intl.Segmenter('fr', { granularity: 'grapheme' })
  const font = (s, b) => b + ' ' + s + 'px BudgetDN'
  function lines(t, max, s, b) {
    measure.font = font(s, b)
    const result = []
    let current = ''
    for (const word of t.split(' ')) {
      if (current && measure.measureText(current + ' ' + word).width > max) {
        result.push(current)
        current = ''
      }
      if (current) current += ' '
      if (measure.measureText(word).width <= max) current += word
      else
        for (const { segment } of graphemes.segment(word)) {
          if (measure.measureText(current + segment).width > max) {
            result.push(current)
            current = ''
          }
          current += segment
        }
    }
    if (current) result.push(current)
    return result
  }
  const green = '#003c32',
    ink = '#122e2b',
    em = '#006747',
    red = '#9d2820'
  const [income, expenses, transfers, available, balance] = p.totals
  const plans = [[]]
  let y = segments.length ? 325 : 245
  function block(label, amount = '', color = ink, bold = false, section = '', subtotal = '') {
    const size = 34,
      weight = bold ? 720 : 480
    measure.font = font(size, 710)
    const width = amount ? 958 - measure.measureText(amount).width : 988
    const parts = lines(label, width, size, weight)
    const h = parts.length * 43 + 16
    let page = plans.at(-1)
    let newGroup = section && page.at(-1)?.section !== section
    if (y + h + (newGroup ? 60 : 0) > 1242 && page.length) {
      page = []
      plans.push(page)
      y = 245
      newGroup = !!section
    }
    if (newGroup) {
      page.push({ y, parts: [section], amount: subtotal, weight: 730, color: green, section })
      y += 60
    }
    if (y + h > 1242) throw new Error('Une ligne dépasse la hauteur disponible. Raccourcis son libellé pour exporter.')
    page.push({ y, parts, amount, weight, color, section })
    y += h
  }
  block(title, '', green, true)
  if (meta) block(meta)
  block(period(p))
  const context = join([basis, p.scope, p.incomePeriod])
  if (context) block(context)
  block('Revenus' + (p.approx ? ' estimés' : ''), money(income), green, true)
  for (const r of p.inc) block(r.label + (r.inKind ? ' (hors total)' : ''), money(Math.round(r.amount * 100)))
  block('Dépenses', money(expenses), ink, true)
  if (transfers) {
    block(before, money(available), available < 0 ? red : green, true)
    block(pay, money(transfers), em, true)
  }
  for (const r of rows)
    block(
      r.label,
      r.n,
      r.j === 2 ? em : ink,
      false,
      headings[r.j],
      r.i === 0 && r.j < 2 ? money(Math.round(p.cols[r.j].amount * 100)) : '',
    )
  function render(page, i) {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1350
    const g = canvas.getContext('2d')
    function text(t, x, y, size, weight, color, max, align = 'left') {
      g.font = font(size, weight)
      g.fillStyle = color
      g.textAlign = align
      if (g.measureText(t).width > max + 0.5) throw new Error('Un intitulé est trop long. Ta saisie est conservée.')
      g.fillText(t, x, y)
    }
    g.fillStyle = 'white'
    g.fillRect(0, 0, 1080, 1350)
    g.fillStyle = green
    g.fillRect(0, 0, 1080, 215)
    text(period(p).split(' · ')[0] + (p.adapted ? ' · Cas adapté' : ''), 46, 56, 35, 650, 'white', 710)
    text('Page ' + (i + 1) + ' / ' + plans.length, 1034, 56, 32, 590, 'white', 255, 'right')
    text(i ? 'Rappel · ' + final : final, 46, 150, 32, 620, 'white', 510)
    text(money(balance), 1034, 154, 53, 760, balance < 0 ? '#ffb6a2' : balance ? '#b8f5a5' : 'white', 460, 'right')
    if (i === 0 && segments.length) {
      let x = 46
      segments.forEach(({ color, label, ratio }, k) => {
        g.fillStyle = color
        g.fillRect(x, 239, 988 * ratio, 16)
        x += 988 * ratio
        const left = 46 + (k * 988) / segments.length
        g.fillRect(left, 279, 14, 14)
        text(label, left + 24, 296, 29, 570, ink, 988 / segments.length - 30)
      })
    }
    for (const r of page) {
      g.fillStyle = '#d4dfda'
      g.fillRect(46, r.y, 988, 2)
      r.parts.forEach((s, j) => text(s, 46, r.y + 39 + 43 * j, 34, r.weight, r.color, 988))
      if (r.amount) text(r.amount, 1034, r.y + 39, 34, 710, r.color, 520, 'right')
    }
    g.save()
    g.translate(363, 1305)
    g.fillStyle = green
    g.fill(new Path2D('M21 17C21 2 13 -7 0 -7C0 7 9 17 21 17M21 6C20 -11 29 -21 44 -21C44 -6 37 4 21 6'))
    g.restore()
    text('Épargnant Libre', 420, 1315, 38, 750, green, 365)
    return canvas
  }
  // Le parcours d’export peut encoder puis libérer chaque canevas séparément.
  return deferPages ? plans.map((page, i) => () => render(page, i)) : plans.map(render)
}

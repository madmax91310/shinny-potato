import { euro } from './model.js'

export function render(m) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const ctx = c.getContext('2d')
  const green = '#073e34',
    mint = '#a1ecc3',
    cream = '#faf6eb',
    gold = '#ffd274'
  function box(x, y, w, h, color, r = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  function text(value, y, size, color = green, x = 72, width = 936, bold = true) {
    ctx.fillStyle = color
    do {
      ctx.font = (bold ? 'bold ' : '') + size-- + 'px Arial, sans-serif'
    } while (ctx.measureText(value).width > width && size >= 29)
    ctx.fillText(value, x, y, width)
  }
  const { id, a, b, p, lines, foot } = m
  box(0, 0, 1080, 1350, cream)
  box(72, 73, 34, 34, green, 17)
  text(m.source.toUpperCase(), 103, 34, green, 126)
  text(m.title, 220, 82)
  box(72, 264, 936, 4, green)
  if (id === 'home') {
    lines.forEach((s, i) => text(s, 346 + i * 60, 44))
    text(m.unit, 500, 40)
    ;[a, b].forEach((r, i) => {
      const x = 72 + i * 480
      box(x, 540, 456, 420, green, 30)
      text(i ? b.label : p.years + ' ans', 614, 46, mint, x + 30, 396)
      text(euro(r.income), 718, 88, cream, x + 30, 396)
      text('Pic avec assurance', 786, 33, mint, x + 30, 396, false)
      text(euro(r.peak), 837, 46, cream, x + 30, 396)
      text('Coût • ' + euro(r.cost), 913, 36, cream, x + 30, 396)
    })
  } else if (id === 'save') {
    text(euro(p.saving) + ' à épargner / mois', 365, 64)
    text('Revenu nécessaire après impôt', 440, 42)
    const max = Math.max(a.expenses, b.expenses) + p.saving
    ;[a, b].forEach((r, i) => {
      const y = 550 + i * 250
      text(euro(r.income), y, 68)
      box(72, y + 30, (936 * r.expenses) / max, 64, green)
      box(72 + (936 * r.expenses) / max, y + 30, (936 * p.saving) / max, 64, gold)
      text(
        'Dépenses ' +
          euro(r.expenses - p.margin) +
          '  +  marge ' +
          euro(p.margin) +
          '  +  épargne ' +
          euro(p.saving),
        y + 150,
        34,
      )
    })
    text(lines[2], 1020, 38)
  } else {
    box(72, 320, 936, 278, green, 32)
    text(m.headline, 464, 112, mint, 116, 848)
    text(m.unit, 540, 48, cream, 116, 848)
    lines.forEach((s, i) => text(s, 680 + i * 78, 47))
  }
  foot.forEach((s, i) => text(s, 1190 - (foot.length - 1 - i) * 60, 39, green, 72, 936, false))
  box(0, 1240, 1080, 110, green)
  text('Épargnant Libre', 1314, 48, cream)
  return c.toDataURL('image/png')
}

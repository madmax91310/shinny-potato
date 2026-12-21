import { labelSize, layout } from './lib.js'
const flags = import.meta.glob('./flags/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})
let font
async function resources(rows) {
  font ??= new FontFace(
    'Quadrants',
    'url(' +
      import.meta.env.BASE_URL +
      'asset-art/investment-b/manrope-latin-800-normal.woff2)',
  ).load()
  document.fonts.add(await font)
  return Promise.all(
    rows.map(async (row) => {
      if (!row[3]) return null
      const img = new Image()
      img.src = flags['./flags/' + row[3] + '.svg']
      await img.decode()
      return img
    }),
  )
}
export async function render(card, signal) {
  const images = await resources(card.rows)
  if (signal.aborted) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4200
  const c = canvas.getContext('2d', { alpha: false })
  c.scale(2.8, 2.8)
  c.fillStyle = 'white'
  c.fillRect(0, 0, 1500, 1500)
  c.textBaseline = 'middle'
  const ink = '#112c46',
    green = '#006957',
    blue = '#2255ae'
  function text(str, x, y, size, color = ink, align = 'center') {
    c.fillStyle = color
    c.font = size + 'px Quadrants'
    c.textAlign = align
    c.fillText(str, x, y)
  }
  function line(x, y, a, b, width, color) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  // Leave the original rank coordinates and label clearances unchanged.
  c.translate(50, 95)
  c.font = '60px Quadrants'
  const headingSize = Math.min(
    60,
    (60 * 1420) / c.measureText(card.heading).width,
  )
  text(card.heading, 700, -46, headingSize)
  const context =
    card.category === 'Argent' || card.category === 'Banques'
      ? 'Simulation'
      : card.category === 'Humour'
        ? 'Humour'
        : card.category === 'Métiers'
          ? '87 métiers'
          : card.category === 'France'
            ? 'Départements'
            : card.category === 'Placements' &&
                card.period.includes('structure')
              ? 'ETF'
              : card.period
  text(context, -8, 1370, 38, blue, 'left')
  text('Par rang', 700, 1370, 38, ink)
  text('Épargnant Libre', 1408, 1370, 38, ink, 'right')
  for (const [x, y, color] of [
    [50, 65, '#eaf7f2'],
    [700, 65, '#e5f0ff'],
    [50, 675, '#f4f6fa'],
    [700, 675, '#fff3de'],
  ]) {
    c.fillStyle = color
    c.fillRect(x, y, 650, 610)
  }
  function arrow(angle, length, label, color) {
    c.save()
    c.translate(700, 675)
    c.rotate(angle)
    line(0, 0, length, 0, 4, ink)
    for (const side of [-1, 1]) line(length - 21, side * 11, length, 0, 5, ink)
    c.translate(length + 34, 0)
    c.rotate(angle === 0 ? -Math.PI / 2 : Math.PI / 2)
    if (angle === Math.PI / 2) c.rotate(Math.PI)
    text(label, 0, 0, 44, color)
    c.restore()
  }
  arrow(0, 640, card.x[0] + ' +', blue)
  arrow(Math.PI, 640, card.x[0] + ' −', blue)
  arrow(-Math.PI / 2, 610, card.y[0] + ' +', green)
  arrow(Math.PI / 2, 610, card.y[0] + ' −', green)
  const size = labelSize(card.rows.length)
  c.font = size + 'px Quadrants'
  const boxes = layout(card.rows, (s) => c.measureText(s).width, size)
  for (const b of boxes) line(b.x, b.y, b.ex, b.ey, 2, '#43617b')
  for (const { x, y } of boxes) {
    c.fillStyle = green
    c.beginPath()
    c.arc(x, y, 6, 0, Math.PI * 2)
    c.fill()
  }
  boxes.forEach(({ cx, cy, w, h, icon, lines, row }, i) => {
    const left = cx - w / 2 + 5
    c.fillStyle = row[3] === 'fr' ? '#ffdc7f' : 'white'
    c.fillRect(left - 1, cy - h / 2 + 2, w - 8, h - 4)
    if (images[i]) {
      c.drawImage(images[i], left, cy - icon * 0.375, icon, icon * 0.75)
      c.strokeStyle = '#b8c5cb'
      c.lineWidth = 0.75
      c.strokeRect(left, cy - icon * 0.375, icon, icon * 0.75)
    } else {
      const mark =
        card.category === 'Argent'
          ? '€'
          : row[5] || lines[0].slice(0, 1).toUpperCase()
      c.fillStyle = '#e2f3ee'
      c.beginPath()
      c.arc(left + icon / 2, cy, icon / 2, 0, Math.PI * 2)
      c.fill()
      text(
        mark,
        left + icon / 2,
        cy,
        mark.length > 2 ? size * 0.69 : size * 0.85,
        green,
      )
    }
    lines.forEach((s, j) =>
      text(
        s,
        left + icon + 7,
        cy + (j - (lines.length - 1) / 2) * size * 1.2,
        size,
        ink,
        'left',
      ),
    )
  })
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('Échec PNG')
  return blob
}

import { layout } from './lib.js'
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
  c.scale(3, 3)
  c.fillStyle = 'white'
  c.fillRect(0, 0, 1400, 1400)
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
  function arrow(angle, length, label, color) {
    c.save()
    c.translate(700, 675)
    c.rotate(angle)
    line(0, 0, length, 0, 2.4, ink)
    for (const side of [-1, 1]) line(length - 14, side * 7, length, 0, 3, ink)
    c.translate(length + 29, 0)
    c.rotate(angle === 0 ? -Math.PI / 2 : Math.PI / 2)
    if (angle === Math.PI / 2) c.rotate(Math.PI)
    text(label, 0, 0, 26, color)
    c.restore()
  }
  arrow(0, 640, card.x[0] + ' +', blue)
  arrow(Math.PI, 640, card.x[0] + ' −', blue)
  arrow(-Math.PI / 2, 610, card.y[0] + ' +', green)
  arrow(Math.PI / 2, 610, card.y[0] + ' −', green)
  text('Épargnant Libre', 700, 1367, 27, ink)
  const size =
    card.rows.length > 75
      ? 15
      : card.rows.length > 42
        ? 18
        : card.rows.length > 28
          ? 20
          : 22
  c.font = size + 'px Quadrants'
  const boxes = layout(card.rows, (s) => c.measureText(s).width, size)
  for (const b of boxes) line(b.x, b.y, b.ex, b.ey, 1.35, '#69869c')
  for (const { x, y } of boxes) {
    c.fillStyle = green
    c.beginPath()
    c.arc(x, y, 4.5, 0, Math.PI * 2)
    c.fill()
  }
  boxes.forEach(({ cx, cy, w, h, icon, lines, row }, i) => {
    const left = cx - w / 2 + 5
    c.fillStyle = 'white'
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

import { loadArtImage, loadEditorialFont } from '../../../../lib/art-resources.js'

export async function draw(card, variant) {
  const classic = variant === 'A'
  await loadEditorialFont()
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const ink = '#103c31', cream = '#faf8ef', accent = classic ? '#f3d996' : '#c5f3be'
  function box(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  function text(str, x, y, size, width, color = ink, align = 'center', serif = false, weight = 700) {
    ctx.font = serif ? '500 ' + size + 'px ExportEditorial' : weight + ' ' + size + 'px Arial, sans-serif'
    if (ctx.measureText(str).width > width) throw new Error('Largeur insuffisante pour ' + str)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(str, x, y)
  }
  box(0, 0, 1080, 1350, cream)
  if (classic) {
    ctx.drawImage(await loadArtImage('comparison-paper-card.webp'), 0, 0, 1080, 2050)
    for (const x of [36, 550]) box(x, 336, 494, 610, '#fffdf5', 25)
  } else {
    box(0, 0, 1080, 306, ink)
    for (const x of [944, 976]) {
      ctx.strokeStyle = accent
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(x, 63, 26, 0, 2 * Math.PI)
      ctx.stroke()
    }
  }
  const heading = classic ? ink : cream
  const left = classic ? 540 : 56
  const align = classic ? 'center' : 'left'
  text('COMPARATIF ETF   /   ' + card.label, left, 77, 34, 860, classic ? ink : accent, align)
  card.title.forEach((s, i) => text(s, left, 176 + i * 87, classic ? 85 : 79, 978, heading, align, classic))
  const centers = [283, 797]
  card.names.forEach((name, i) => text(name, centers[i], 401, 48, 475, ink, 'center', classic))
  card.rows.forEach(([label, ...values], i) => {
    const y = 438 + i * 175
    if (!i) box(36, y, 1008, 166, classic ? ink : accent, 20)
    if (i === 2) box(76, y - 10, 928, 2, '#c9d5cb')
    const color = !i && classic ? cream : ink
    text(label.toLocaleUpperCase('fr'), 540, y + 48, 32, 920, color)
    values.forEach((s, j) => text(s, centers[j], y + 125, i ? 52 : 64, 478, color))
  })
  box(36, 962, 1008, 159, classic ? '#f3e7c7' : '#e5eee5', 20)
  card.note.forEach((s, i) => text(s, 540, 1026 + i * 54, 43, 956, ink, 'center', false, 500))
  text(card.source, 540, 1175, 33, 995, ink, 'center', false, 500)
  text('Risque de perte en capital', 540, 1221, 33, 995, ink, 'center', false, 500)
  text('Épargnant Libre', 540, 1314, 57, 990, ink, 'center', true)
  return canvas
}

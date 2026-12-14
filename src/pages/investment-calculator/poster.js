import { loadArtImage } from '../../lib/art-resources.js'
import { INVESTMENT_ART } from './emeraldArt.js'
import { fmtEUR } from './lib.js'

export const gold = '#edcc88', white = '#faf7ed', grey = '#c1c6cb', red = '#ff797b', mint = '#83dfcf'
export const serif = 'InvestmentSerif', sans = 'InvestmentSans'
let pending
function fonts() {
  pending ??= Promise.all([['dm-serif-display', 400], ['manrope', 600], ['manrope', 800]].map(async ([name, weight]) => {
    const source = `url("${import.meta.env.BASE_URL}asset-art/investment-b/${name}-latin-${weight}-normal.woff2")`
    document.fonts.add(await new FontFace(weight === 400 ? serif : sans, source, { weight: String(weight) }).load())
  })).catch(error => { pending = undefined; throw error })
  return pending
}

export const date = (ym, short = false) => new Date(ym + '-01T00:00Z').toLocaleDateString('fr-FR', {
  month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC',
})

export async function poster(id, name, currency) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const art = INVESTMENT_ART[id]
  const file = id === 'msciWorld' ? 'investment-b/world.svg' : id === 'bitcoin' ? null : art?.mark ?? art?.scene ?? art?.background
  const [image] = await Promise.all([file && loadArtImage(file).catch(() => null), fonts()])
  const money = n => fmtEUR(n, currency)
  function box(x, y, w, h, color, radius = 0) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fillStyle = color
    ctx.fill()
  }
  function line(x, y, end, color = '#3c3c40', width = 2, dash = []) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(end, y)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.setLineDash(dash)
    ctx.stroke()
    ctx.setLineDash([])
  }
  function dot(x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function text(value, x, y, size, color = white, font = sans, width = 1025 - x, align = 'left', weight = 800) {
    ctx.textBaseline = 'middle'
    ctx.textAlign = align
    ctx.fillStyle = color
    do {
      ctx.font = `${font === serif ? 400 : weight} ${size}px ${font}`
      if (ctx.measureText(value).width <= width) break
    } while (--size >= 32)
    ctx.fillText(value, x, y, width)
  }
  box(0, 0, 1080, 1350, '#101010')
  text('Épargnant Libre', 540, 1304, 39, gold, serif, 700, 'center')
  const label = name.replace(/^Indice /, '').trim()
  ctx.font = '400 57px ' + serif
  if (ctx.measureText(label).width <= 675) text(label, 56, 95, 91, white, serif, 675)
  else {
    // Wrap unbroken custom labels as well as long fund names.
    const rows = ['']
    ctx.font = '400 35px ' + serif
    for (const word of label.split(/\s+/)) {
      if (ctx.measureText(rows.at(-1) + ' ' + word).width > 670 && rows.at(-1)) rows.push('')
      for (const ch of word) {
        if (ctx.measureText(rows.at(-1) + ch).width > 670) rows.push('')
        rows[rows.length - 1] += ch
      }
      rows[rows.length - 1] += ' '
    }
    rows.slice(0, 4).forEach((row, i) => text(row.trim() + (i === 3 && rows.length > 4 ? '…' : ''),
      56, 92 + (i - (Math.min(4, rows.length) - 1) / 2) * 39, 35, white, serif, 675))
  }
  if (id === 'msciWorld' && image) ctx.drawImage(image, 720, 16, 332, 332)
  else {
    ctx.save()
    ctx.translate(886, 182)
    dot(0, 0, 122, gold)
    dot(0, 0, 120, '#0b0c0f')
    if (id === 'bitcoin') {
      for (let i = 0; i < 80; i++) {
        ctx.rotate(Math.PI / 40)
        box(102, 0, 12, 3, gold)
      }
      ctx.rotate(.22)
      text('B', 0, 3, 165, gold, serif, 200, 'center')
      for (const x of [-23, 4]) box(x, -73, 9, 150, gold)
    } else if (image) {
      ctx.clip()
      const side = art.mark ? 160 : 240
      const scale = side / Math.max(image.width, image.height)
      ctx.drawImage(image, -image.width * scale / 2, -image.height * scale / 2, image.width * scale, image.height * scale)
    } else for (let i = 0; i < 3; i++) box(-62 + i * 45, 5 - i * 30, 30, 55 + i * 30, gold, 5)
    ctx.restore()
  }
  return { canvas, ctx, text, box, line, dot, money }
}

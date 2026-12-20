const person =
  'M3 29Q3 18 14 18H22Q33 18 33 29V40A3 3 0 0 1 27 40V30H25.8V59A3.6 3.6 0 0 1 18.6 59V44H17.4V59A3.6 3.6 0 0 1 10.2 59V30H9V40A3 3 0 0 1 3 40Z'
const house = 'M1 27L16 13Q18 11 20 13L35 27V45Q35 48 32 48H22V35H14V48H4Q1 48 1 45Z'
const white = '#faf8f1'
const gold = '#ffda8d'

function icons(ctx, homes, count) {
  const shape = new Path2D(homes ? house : person)
  if (!homes) {
    shape.moveTo(25.5, 8)
    shape.arc(18, 8, 7.5, 0, Math.PI * 2)
  }
  for (let col = 0; col < 20; col++) {
    for (let row = 0; row < 5; row++) {
      ctx.save()
      ctx.translate(79 + col * 46.6 + (col >= 10 ? 10 : 0), 490 + row * 82)
      if (col * 5 + row < count) {
        const fill = ctx.createLinearGradient(0, 0, 13, homes ? 48 : 63)
        fill.addColorStop(0, '#ffe4a0')
        fill.addColorStop(1, '#edb65a')
        ctx.fillStyle = fill
      } else ctx.fillStyle = '#3e536e'
      ctx.fill(shape)
      ctx.restore()
    }
  }
}

export function poster(r) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.scale(1, 1.25)
  const bg = ctx.createRadialGradient(410, 389, 0, 410, 389, 960)
  bg.addColorStop(0, '#152e4c')
  bg.addColorStop(0.48, '#091a32')
  bg.addColorStop(0.93, '#051020')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.restore()
  ctx.textAlign = 'center'
  function font(size, weight) {
    ctx.font = weight + ' ' + size + 'px PositionInter, Arial, sans-serif'
    ctx.letterSpacing = -(size * (size > 70 ? 0.012 : 0.018)) + 'px'
  }
  function line(text, y, size, weight, color = white, width = 930) {
    font(size, weight)
    while (ctx.measureText(text).width > width && size > 30) font(--size, weight)
    ctx.fillStyle = color
    ctx.fillText(text, 540, y, width)
  }
  const { amountText, subtitle, filter, graphic, area, period } = r
  const homes = r.id === 'gross' || r.id === 'net'
  ctx.textBaseline = 'middle'
  line(amountText.replaceAll('\u202f', ' '), filter ? 186 : 222, homes ? 185 : 222, 800)
  line(subtitle, filter ? 318 : 376, 50, 500)
  if (filter) {
    font(36, 600)
    if (ctx.measureText(filter).width > 930) {
      const [role, group] = filter.split(' : ')
      line(role + ' :', 389, 36, 600, '#c6d6e8')
      line(group, 433, 36, 600, '#c6d6e8')
    } else line(filter, 403, 38, 600, '#c6d6e8')
  }
  icons(ctx, homes, graphic.count)
  line(graphic.first, 993, 53, 600)
  const prefix = graphic.gold
  const suffix = ' ' + graphic.rest
  function measure(size) {
    font(size, 800)
    const left = ctx.measureText(prefix).width
    font(size, 600)
    return { left, total: left + ctx.measureText(suffix).width }
  }
  let size = 53
  let widths = measure(size)
  while (widths.total > 930) widths = measure(--size)
  const x = 540 - widths.total / 2
  ctx.textAlign = 'left'
  font(size, 800)
  ctx.fillStyle = gold
  ctx.fillText(prefix, x, 1058)
  font(size, 600)
  ctx.fillStyle = white
  ctx.fillText(suffix, x + widths.left, 1058)
  ctx.fillStyle = 'rgba(233,195,128,0.5)'
  ctx.fillRect(78, 1207, 924, 2)
  ctx.fillStyle = gold
  ctx.font = 'italic 700 42px Georgia, "Times New Roman", serif'
  ctx.letterSpacing = '-1px'
  ctx.fillText('Épargnant Libre', 77, 1272, 332)
  font(28, 500)
  ctx.fillStyle = '#adc0d6'
  ctx.textAlign = 'right'
  ctx.fillText('Insee · ' + area + ' · ' + period, 1003, 1272, 570)
  return canvas.toDataURL('image/png')
}

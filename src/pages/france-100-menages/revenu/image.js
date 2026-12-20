import { euro } from './model.js'

const base = import.meta.env.BASE_URL + 'asset-art/'
let fonts
async function typeface(name, path, weight) {
  const font = await new FontFace(name, 'url(' + base + path + ')', { weight }).load()
  document.fonts.add(font)
}

export async function render(m) {
  fonts ??= Promise.allSettled([
    typeface('IncomeOutfit', 'coulisses/outfit.woff2', '100 900'),
    typeface('IncomeSerif', 'investment-b/dm-serif-display-latin-400-normal.woff2', '400'),
  ])
  const photo = new Image()
  photo.src = base + 'revenu/' + m.id + '.webp'
  const [faces, loaded] = await Promise.all([
    fonts,
    photo.decode().then(
      () => true,
      () => false,
    ),
  ])
  const degraded = !loaded || faces.some((f) => f.status === 'rejected')
  return { url: draw(m, loaded ? photo : null), degraded }
}

const navy = '#02091c',
  white = '#fffdf9',
  gold = '#ffd45a'
function draw(m, photo) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = navy
  ctx.fillRect(0, 0, 1080, 1350)
  const table = m.table
  const shade = (x, y, w, h, gradient, stops) => {
    for (const [offset, color] of stops) gradient.addColorStop(offset, color)
    ctx.fillStyle = gradient
    ctx.fillRect(x, y, w, h)
  }
  if (photo) {
    const y = table ? 0 : m.id === 'family' ? 205 : 155,
      h = table ? 480 : 795 - y
    const crop = (photo.width * h) / 1080
    ctx.drawImage(photo, 0, 0, photo.width, Math.min(photo.height, crop), 0, y, 1080, h)
    if (m.id === 'home') {
      ctx.fillStyle = '#06195130'
      ctx.fillRect(0, y, 1080, h)
    }
    shade(
      0,
      y,
      1080,
      h,
      ctx.createLinearGradient(0, y, 0, y + h),
      table
        ? [
            [0, navy + '33'],
            [0.34, navy + '55'],
            [0.78, navy],
            [1, navy],
          ]
        : [
            [0, navy],
            [0.14, navy + 'df'],
            [0.32, navy + '14'],
            [0.71, navy + '08'],
            [1, navy],
          ],
    )
    if (table)
      shade(0, 0, 1080, h, ctx.createLinearGradient(0, 0, 1000, 0), [
        [0, navy],
        [0.33, navy + 'de'],
        [1, navy + '00'],
      ])
  }
  function line(x, y, x2, y2, color = gold, width = 3) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  function text(value, x, y, size, max = 982, color = white, weight = 750, align = 'center', serif = false) {
    ctx.textAlign = align
    ctx.fillStyle = color
    const family = serif ? 'IncomeSerif, Georgia, serif' : 'IncomeOutfit, Arial, sans-serif'
    ctx.font = weight + ' ' + size + 'px ' + family
    const fitted = Math.min(size, Math.floor((size * max) / ctx.measureText(value).width))
    ctx.font = weight + ' ' + Math.max(29, fitted) + 'px ' + family
    ctx.fillText(value, x, y, max)
  }
  function highlight(y, size) {
    const g = ctx.createLinearGradient(0, y - size * 0.72, 0, y)
    g.addColorStop(0, '#ffe68a')
    g.addColorStop(0.52, '#ffce3c')
    g.addColorStop(1, '#eeb135')
    return g
  }
  function person(x, y) {
    ctx.beginPath()
    ctx.arc(x, y - 16, 15, 0, Math.PI * 2)
    ctx.moveTo(x - 28, y + 30)
    ctx.arc(x, y + 30, 28, Math.PI, 2 * Math.PI)
    ctx.closePath()
    ctx.strokeStyle = white
    ctx.lineWidth = 4
    ctx.stroke()
  }
  ctx.shadowColor = '#0009'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 4
  if (table) {
    m.heading.forEach((s, i) => text(s, 52, 153 + i * 73, 78, 970, white, 790, 'left'))
    text(m.gold, 48, 355, 134, 984, highlight(355, 134), 860, 'left')
  } else {
    m.heading.forEach((s, i) => text(s, 540, 76 + i * 69, 75, 980, white, 770))
    text(m.gold, 540, 287, 168, 980, highlight(287, 168), 850)
  }
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  if (table) {
    const gap = m.notes.length > 2 ? 77 : 85
    const top = m.notes.length > 2 ? 475 : 514
    text('Dépenses', 260, top - 29, 53, 408)
    text('Revenu nécessaire', 770, top - 29, 53, 512)
    table.forEach((row, i) => {
      const y = top + i * gap
      line(54, y, 1026, y, '#ffffffaa', 2)
      text(euro(row.expenses), 260, y + gap * 0.77, 68, 402)
      const mid = y + gap * 0.52
      line(490, mid, 537, mid, white, 4)
      for (const d of [-1, 1]) line(537, mid, 522, mid + d * 14, white, 4)
      text(euro(row.income), 785, y + gap * 0.77, 71, 466, highlight(y + gap * 0.77, 71), 820)
    })
    line(54, top + 7 * gap, 1026, top + 7 * gap, '#ffffffaa', 2)
  } else {
    const pair = m.columns.length === 2
    if (pair) line(540, 792, 540, m.id === 'home' ? 1030 : 984, gold, 3)
    m.columns.forEach(([label, value, suffix], i) => {
      const x = pair ? 285 + 510 * i : 540
      if (m.id === 'home') {
        person(x - (i ? 139 : 91), 822)
        if (i) person(x - 85, 822)
      }
      text(label, x + (m.id === 'home' ? (i ? 58 : 36) : 0), 845, 58, 452)
      text(value, x, 974, 138, pair ? 458 : 950, i ? highlight(974, 138) : white, 830)
      if (suffix) text(suffix, x, 1030, 54, 440, gold)
    })
  }
  const start = table ? (m.notes.length > 2 ? 1068 : 1185) : m.id === 'home' ? 1090 : 1055
  const step = Math.min(56, (1228 - start) / Math.max(1, m.notes.length - 1))
  m.notes.forEach((s, i) =>
    text(s, 540, start + i * step, i === 0 ? 44 : 39, 988, white, i === 0 ? 740 : 610),
  )
  text('Épargnant Libre', 540, 1304, 59, 590, white, 400, 'center', true)
  line(118, 1284, 234, 1284)
  line(846, 1284, 962, 1284)
  return canvas.toDataURL('image/png')
}

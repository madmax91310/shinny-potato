export const palettes = {
  Atlas: ['#9e2948', '#ef8565', '#ffd690', '#b6ddbf', '#51bda5', '#006459'],
  Océan: ['#e4f4fd', '#bbdffc', '#83cced', '#66b6df', '#245581', '#102e51'],
  Épices: ['#ffefbe', '#ffd079', '#fd9c50', '#ad3c20', '#91314a', '#56153b'],
}
export function labelColor(bg) {
  const [r, g, b] = bg.match(/[a-f0-9]{2}/gi).map((hex) => {
    const x = parseInt(hex, 16) / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#071822' : '#ffffff'
}
const ink = '#112f3a',
  paper = '#fffdf6',
  nd = '#c5c8cd'
export function draw(model, palette) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const colors = palettes[palette]
  const box = (x, y, w, h, color, r = 0) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const text = (
    s,
    x,
    y,
    size,
    color = ink,
    weight = 700,
    width = 1060,
    align = 'center',
  ) => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.font = weight + ' ' + size + 'px Arial, sans-serif'
    ctx.fillText(s, x, y, width)
  }
  box(0, 0, 1080, 1350, paper)
  text(model.title, 540, 58, 66, ink, 800, 1020)
  if (model.caption) text(model.caption, 540, 112, 31, ink, 600, 1010)
  box(20, 660, 235, 268, '#edf0e9', 22)
  text('Paris et couronne', 137, 685, 24)
  const cuts = model.cuts
  function fill(r) {
    if (r.raw === null) return nd
    return colors[cuts.filter((c) => r.value >= c).length]
  }
  function shape(path, color) {
    const p = new Path2D(path)
    ctx.fillStyle = color
    ctx.fill(p, 'evenodd')
    ctx.strokeStyle = paper
    ctx.lineWidth = 2
    ctx.stroke(p)
  }
  for (const r of model.rows) {
    shape(r.path, fill(r))
    if (r.main) shape(r.main, fill(r))
  }
  const offsets = {
    80: [576, 251],
    55: [792, 367],
    57: [867, 326],
    74: [858, 651],
    59: [670, 229],
    13: [777, 910],
    84: [803, 855],
    42: [704, 678],
    69: [757, 696],
    60: [580, 303],
    54: [846, 381],
    39: [827, 590],
    81: [583, 876],
    '07': [736, 802],
    14: [410, 333],
    61: [450, 386],
    10: [726, 425],
    26: [789, 793],
    38: [844, 753],
    73: [900, 702],
    44: [321, 515],
    82: [508, 849],
    65: [431, 958],
    90: [1000, 510],
    68: [940, 451],
    78: [552, 376],
    95: [595, 349],
    91: [592, 416],
    75: [121, 790],
    92: [80, 845],
  }
  for (const r of model.rows) {
    const dom = r.code.length === 3
    let [x, y] = offsets[r.code] || [r.x, r.y]
    if (dom) {
      x = 169 + 206 * ['971', '972', '973', '974', '976'].indexOf(r.code)
      y = 1102
    }
    if (r.code === '90') {
      ctx.strokeStyle = ink
      ctx.beginPath()
      ctx.moveTo(r.x, r.y)
      ctx.lineTo(x - 25, y)
      ctx.stroke()
    }
    const bg = fill(r)
    const color = labelColor(bg)
    const small = ['95', '78', '91', '75', '68'].includes(r.code)
    const size = dom ? 36 : small ? 23 : 29
    const width = dom ? 76 : small ? 37 : 49
    box(x - width / 2, y - size * 0.85, width, size * 1.67, bg, 9)
    text(r.code, x, y - size * 0.46, dom ? 25 : small ? 17 : 20, color, 600)
    text(
      (model.signed && r.value > 0 ? '+' : '') + String(r.value).replace('.', ','),
      x,
      y + size * 0.33,
      size,
      color,
      800,
      width - 2,
    )
  }
  box(36, 1038, 1008, 2, '#d9ddd7')
  const labels = [
    '< ' + cuts[0],
    ...cuts
      .slice(1)
      .map((c, i) =>
        model.decimal ? cuts[i] + ' à <' + c : c === cuts[i] + 1 ? String(c - 1) : cuts[i] + '–' + (c - 1),
      ),
    '≥ ' + cuts.at(-1),
    'ND',
  ]
  text('En ' + model.unit, 90, 1201, 27)
  labels.forEach((s, i) => {
    const x = 156 + i * 127
    box(x, 1173, 121, 58, colors[i] || nd, 10)
    text(s, x + 60, 1203, 29, labelColor(colors[i] || nd), 700, 112)
  })
  box(0, 1248, 1080, 102, ink)
  const signature = 'Épargnant Libre'
  ctx.font = '700 40px Arial, sans-serif'
  ctx.fillStyle = '#92E1D1'
  // Le milieu de la boîte typographique diffère de celui des glyphes accentués.
  const metrics = ctx.measureText(signature)
  const offset =
    (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
  ctx.fillText(signature, 540, 1248 + 102 / 2 + offset, 1060)
  return canvas
}

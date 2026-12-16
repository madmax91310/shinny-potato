export const palettes = {
  Atlas: ['#9e2948', '#ef8565', '#ffd690', '#b6ddbf', '#51bda5', '#006459'],
  Océan: ['#e4f4fd', '#bbdffc', '#83cced', '#469ac8', '#245581', '#102e51'],
  Épices: ['#ffefbe', '#ffd079', '#fd9c50', '#c84c2a', '#91314a', '#56153b'],
}
const ink = '#112f3a',
  paper = '#fffdf6',
  nd = '#d2d6d8'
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
  text(model.subtitle, 540, 117, 32, '#36605e', 600, 1010)
  box(20, 660, 235, 268, '#edf0e9', 22)
  text('Paris et sa couronne', 137, 685, 21)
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
    13: [777, 910],
    84: [803, 855],
    42: [704, 678],
    69: [757, 693],
    60: [580, 303],
    54: [844, 382],
    39: [827, 590],
    81: [583, 876],
    '07': [736, 802],
    14: [410, 333],
    61: [450, 386],
    10: [726, 425],
    26: [789, 793],
    38: [844, 753],
    73: [897, 705],
    44: [321, 515],
    82: [508, 849],
    65: [431, 958],
    90: [1000, 510],
    68: [940, 451],
    78: [552, 376],
    95: [595, 346],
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
    const light = [
      '#9e2948',
      '#006459',
      '#245581',
      '#102e51',
      '#c84c2a',
      '#91314a',
      '#56153b',
    ].includes(bg)
    const color = light ? 'white' : ink
    const small = ['95', '78', '91', '75', '68'].includes(r.code)
    const size = dom ? 35 : small ? 23 : 28
    const width = dom ? 76 : small ? 37 : 49
    box(x - width / 2, y - size * 0.85, width, size * 1.67, bg, 9)
    text(r.code, x, y - size * 0.46, dom ? 23 : small ? 16 : 18, color, 500)
    text(r.value, x, y + size * 0.33, size, color, 800, width - 2)
  }
  box(36, 1038, 1008, 2, '#d9ddd7')
  const labels = [
    '< ' + cuts[0],
    ...cuts
      .slice(1)
      .map((c, i) =>
        c === cuts[i] + 1 ? String(c - 1) : cuts[i] + '–' + (c - 1),
      ),
    '≥ ' + cuts.at(-1),
    'ND',
  ]
  text('En ' + model.unit, 90, 1201, 27)
  labels.forEach((s, i) => {
    const x = 156 + i * 127
    box(x, 1172, 121, 18, colors[i] || nd, 6)
    text(s, x + 60, 1214, 24, ink, 700, 120)
  })
  box(0, 1248, 1080, 102, ink)
  text(
    model.producer + ' • ' + model.year,
    30,
    1280,
    26,
    paper,
    700,
    690,
    'left',
  )
  text('Épargnant Libre', 1048, 1280, 32, '#92e2cc', 700, 320, 'right')
  text(
    'Fond data.gouv.fr • IGN 2025 • ODbL     |     ND = données indisponibles',
    540,
    1321,
    24,
    paper,
    400,
    1020,
  )
  return canvas
}

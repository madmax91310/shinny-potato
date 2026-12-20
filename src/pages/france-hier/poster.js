import { number } from './model.js'
const navy = '#102e44',
  paper = '#fff9ea',
  sea = '#006f68',
  mint = '#84e1cb',
  gold = '#ffd36d'
export function draw(canvas, d) {
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  function box(x, y, w, h, color, r = 0) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function text(s, x, y, size, width = 932, color = navy, align = 'center', weight = 700) {
    c.fillStyle = color
    c.textAlign = align
    do {
      c.font = weight + ' ' + size-- + 'px Arial, sans-serif'
    } while (c.measureText(s).width > width && size > 27)
    if (c.measureText(s).width > width) throw Error('Libellé trop long')
    c.fillText(s, x, y)
  }
  box(0, 0, 1080, 1350, paper)
  box(0, 0, 1080, 335, navy)
  text('FRANCE    /    HIER  &  AUJOURD’HUI', 70, 93, 32, 610, mint, 'left')
  text(d.period, 1010, 95, 38, 302, gold, 'right')
  text(d.title, 70, 211, 85, 940, paper, 'left')
  text(d.scope, 70, 286, 40, 940, paper, 'left', 400)
  const xs = [306, 774]
  if (d.mode === 'clock') {
    xs.forEach((x, i) => {
      text(i ? d.b : d.a, x, 474, 65)
      for (let tick = 0; tick < 60; tick++) {
        c.save()
        c.translate(x, 730)
        c.rotate((Math.PI * tick) / 30)
        box(-3, -197, 6, tick % 5 ? 12 : 24, navy)
        c.restore()
      }
      c.lineWidth = 28
      c.strokeStyle = '#e3dcc9'
      c.beginPath()
      c.arc(x, 730, 146, 0, Math.PI * 2)
      c.stroke()
      c.strokeStyle = i ? sea : navy
      c.lineCap = 'round'
      c.beginPath()
      c.arc(x, 730, 146, -Math.PI / 2, Math.PI * (d.minutes[i] / 30 - 0.5))
      c.stroke()
      text(d.values[i], x, 748, 53, 244)
      text(number(i ? d.rows[0].y : d.rows[0].x) + ' €/kg', x, 1021, 55, 400)
    })
    text('Un tour = 1 heure • moyennes annuelles', 540, 1132, 38)
  } else if (d.mode === 'basket') {
    xs.forEach((x, i) => {
      box(x - 213, 458, 426, 591, '#eee4c9', 12)
      box(x - 213, 440, 426, 591, '#fff', 12)
      for (let j = 0; j < 12; j++) box(x - 209 + j * 35, 1019, 25, 24, paper, 12)
      text(d.b, x, 562, 64, 395, sea)
      text(i ? 'Inflation' : 'Aliments et', x, 670, 44, 395)
      text(i ? 'générale' : 'boissons sans alcool', x, 724, 44, 395)
      for (let j = 0; j < 18; j++) box(x - 175 + j * 20, 776, 10, 3, navy)
      text(d.values[i], x, 912, 76, 390)
    })
    text('Même budget de départ • deux indices IPCH', 540, 1142, 37)
  } else if (d.mode === 'auto') {
    const high = Math.max(0, ...d.rows.map((r) => r.delta)),
      low = Math.min(0, ...d.rows.map((r) => r.delta))
    const scale = 868 / (high - low || 1),
      zero = 106 - low * scale
    d.rows.forEach((r, i) => {
      const y = 474 + i * 246
      text(
        [
          'Entretien et réparation de véhicules personnels',
          'Carburants et lubrifiants pour véhicules personnels',
          'IPCH • ensemble',
        ][i],
        74,
        y,
        41,
        932,
        navy,
        'left',
      )
      text(r.change, 74, y + 82, 68, 932, sea, 'left')
      box(106, y + 115, 868, 35, '#e6decb', 16)
      box(
        Math.min(zero, zero + r.delta * scale),
        y + 115,
        Math.abs(r.delta) * scale,
        35,
        i === 2 ? navy : sea,
        16,
      )
      box(zero - 2, y + 105, 4, 55, navy)
    })
  } else if (d.mode === 'summary') {
    text('INDICES', 78, 451, 32, 500, sea, 'left')
    text('ÉVOLUTION', 1000, 451, 32, 400, sea, 'right')
    d.rows.forEach((r, i) => {
      const y = 480 + i * (660 / d.rows.length)
      box(78, y, 924, 2, '#ced3c6')
      text(r.label, 78, y + 87, 47, 605, navy, 'left')
      text(r.change, 1000, y + 87, 58, 306, sea, 'right')
    })
  } else {
    ;[d.a, d.b].forEach((year, i) => {
      const y = 406 + i * 214
      box(70, y, 940, 191, i ? sea : navy, 24)
      text(year, 108, y + 118, 51, 180, i ? paper : mint, 'left')
      text(d.values[i], 965, y + 126, 98, 638, paper, 'right')
    })
    text(d.rows[0].change, 540, 982, 122)
    if (d.details) {
      const [first, last] = d.details.split(' Variation')
      text(first, 540, 1065, 41)
      text('Variation' + last, 540, 1126, 41)
    }
  }
  box(0, 1200, 1080, 150, navy)
  text('Épargnant Libre', 70, 1291, 45, 433, paper, 'left')
  text(d.source, 1010, 1289, 36, 490, mint, 'right')
}

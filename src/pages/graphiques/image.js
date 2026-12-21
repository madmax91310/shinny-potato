import { metricLayout, markers } from './metric.js'
import { X, Y, layout } from './lib.js'
const flags = import.meta.glob('./flags/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

let fonts
async function resources(card) {
  fonts ??= Promise.all(
    [600, 800].map(async (weight) => {
      const family = 'Max' + weight
      const url =
        import.meta.env.BASE_URL +
        'asset-art/investment-b/manrope-latin-' +
        weight +
        '-normal.woff2'
      document.fonts.add(await new FontFace(family, 'url(' + url + ')').load())
    }),
  )
  await fonts
  return Promise.all(
    card.rows.map(async (r, i) => {
      if (r[5]) return null
      const img = new Image()
      img.src =
        card.art?.[i] === 'bitcoin'
          ? import.meta.env.BASE_URL + 'asset-art/bitcoin.svg'
          : card.category === 'Banques'
            ? import.meta.env.BASE_URL + 'broker-logos/' + card.art[i] + '.svg'
            : r[3]
              ? flags['./flags/' + r[3] + '.svg']
              : import.meta.env.BASE_URL +
                'asset-art/graphiques/' +
                card.art[i] +
                '.svg'
      await img.decode()
      return img
    }),
  )
}
export async function render(card, signal) {
  const images = await resources(card)
  if (signal.aborted) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4200
  const c = canvas.getContext('2d', { alpha: false })
  c.scale(4200 / 1536, 4200 / 1536)
  c.fillStyle = 'white'
  c.fillRect(0, 0, 1536, 1536)
  c.textBaseline = 'middle'
  const black = '#0b0b0c',
    grey = '#626267'
  function measure(s, size, light = false) {
    c.font = size + 'px Max' + (light ? 600 : 800)
    return c.measureText(s).width
  }
  function text(
    s,
    x,
    y,
    size,
    align = 'center',
    color = black,
    max = 1500,
    heavy = false,
  ) {
    const width = measure(s, size, color !== black)
    if (width > max) measure(s, (size * max) / width, color !== black)
    c.textAlign = align
    c.fillStyle = color
    if (heavy) {
      c.lineWidth = size * 0.032
      c.strokeStyle = color
      c.strokeText(s, x, y)
    }
    c.fillText(s, x, y)
  }
  c.letterSpacing = '-2px'
  text(
    card.heading,
    61,
    73,
    card.threshold ? 71 : 65,
    'left',
    black,
    1412,
    true,
  )
  c.letterSpacing = '0px'
  text(card.subtitle, 64, 134, card.threshold ? 31 : 26, 'left', grey, 1408)
  if (!card.threshold) {
    c.fillStyle = '#dedee0'
    for (let i = X + 12; i < 1478; i += 10)
      for (let j = 223; j < Y - 60; j += 10) {
        c.beginPath()
        c.arc(i, j, 1.12, 0, 2 * Math.PI)
        c.fill()
      }
  }
  c.fillStyle = black
  c.fillRect(67, Y - 1.35, 1405, 2.7)
  c.fillRect(X - 1.35, 200, 2.7, 1250)
  for (const [x, y, a] of [
    [60, Y, Math.PI],
    [1480, Y, 0],
    [X, 191, -Math.PI / 2],
    [X, 1460, Math.PI / 2],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-19, 8)
    c.lineTo(-19, -8)
    c.fill()
    c.restore()
  }
  const [l, r, t, d] = card.ends
  const boxes = card.threshold
    ? metricLayout(card, measure)
    : layout(card, measure)
  // Leave room for dots just above the horizontal axis.
  const inset =
    card.threshold &&
    boxes.some(({ x, y }) => x > 1300 && Math.abs(y - 795) < 26)
      ? 140
      : 0
  text(l, 64, 795, card.threshold ? 31 : 25, 'left', black, 660, true)
  text(
    r,
    1476 - inset,
    795,
    card.threshold ? 31 : 25,
    'right',
    black,
    658 - inset,
    true,
  )
  text(
    t,
    X,
    card.threshold ? 177 : 170,
    card.threshold ? 30 : 25,
    'center',
    black,
    620,
    true,
  )
  text(d, X, 1484, card.threshold ? 30 : 25, 'center', black, 520, true)
  card.corners.forEach((s, i) =>
    text(
      s,
      i % 2 ? 1474 : 64,
      i < 2 ? 232 : 1430,
      card.threshold ? 32 : 19,
      i % 2 ? 'right' : 'left',
      card.threshold ? '#303035' : '#76767b',
      632,
    ),
  )
  text(
    card.credit,
    62,
    card.threshold ? 1479 : 1488,
    card.threshold ? 25 : 16,
    'left',
    grey,
    card.threshold ? 480 : 450,
  )
  text(
    card.threshold
      ? 'Égalité à droite ou en haut'
      : card.id === '016'
        ? 'Rangs indicatifs · Seuil inclus à droite ou en haut'
        : card.category === 'Humour'
          ? 'Positions imaginaires'
          : card.category === 'Argent'
            ? 'Scénarios par rang · Placement indicatif'
            : 'Quadrants par rang · Placement indicatif',
    62,
    1512,
    card.threshold ? 23 : 16,
    'left',
    grey,
    540,
  )
  if (card.art && card.category !== 'Banques')
    text(
      'Twemoji · CC BY 4.0',
      1476,
      1517,
      card.threshold ? 22 : 14,
      'right',
      grey,
    )
  text(
    'Épargnant Libre',
    1476,
    card.threshold ? 1483 : 1490,
    card.threshold ? 38 : 27,
    'right',
    black,
    400,
    true,
  )
  if (card.threshold) markers(c, boxes)
  boxes.forEach(({ cx, cy, h, icon, lines, row, detail, size, sub }, i) => {
    let y = cy - h / 2 + 4
    if (row[5]) text(row[5], cx, y + icon / 2, icon)
    else {
      const bank = card.category === 'Banques'
      const ratio = bank
        ? {
            fortuneo: 283.5 / 80.9,
            saxo: 660.06 / 286.33,
            caidf: 150.3 / 179.4,
            xtb: 2.5,
            bourso: 500 / 120,
          }[card.art[i]]
        : row[3]
          ? 4 / 3
          : 1
      const w = Math.min(icon * 3, icon * ratio),
        height = w / ratio
      const top = y + (icon - height) / 2
      if (bank && card.art[i] === 'fortuneo') {
        c.fillStyle = '#15344a'
        c.fillRect(cx - w / 2 - 3, top - 2, w + 6, height + 4)
      }
      c.drawImage(images[i], cx - w / 2, top, w, height)
      if (row[3]) {
        c.strokeStyle = '#bbb'
        c.lineWidth = 0.6
        c.strokeRect(cx - w / 2, y, w, icon)
      }
    }
    y += icon + 4
    for (const s of lines) {
      text(s, cx, y + size * 0.58, size)
      y += size * 1.16
    }
    if (detail) text(detail, cx, y + sub * 0.68, sub, 'center', grey)
  })
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('Échec PNG')
  return blob
}

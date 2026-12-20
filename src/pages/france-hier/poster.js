const ink = '#053E36',
  cream = '#FCF8EC',
  mint = '#A5EFD4',
  gold = '#FFCF60',
  green = '#08785F',
  soft = '#519489',
  track = '#DFE8DF'
let fontReady
function loadFont() {
  return (fontReady ??= new FontFace(
    'FranceManrope',
    `url(${import.meta.env.BASE_URL}asset-art/investment-b/manrope-latin-800-normal.woff2)`,
    { weight: '800' },
  )
    .load()
    .then((font) => document.fonts.add(font))
    .catch(() => null))
}

// All icons share a 300 × 212 drawing area, independent of the text.
function illustration(c, icon) {
  c.save()
  c.translate(712, 264)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function path(d, fill, stroke, width = 7) {
    const p = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  function dot(x, y, r, color) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function shine(x, y, r) {
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    path('M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1', cream)
    c.restore()
  }
  function loaf() {
    path('M76 183 Q52 171 70 115 L97 40 Q113 -2 139 12 Q163 26 146 63 L105 168 Q94 191 76 183', gold, ink)
    path('M96 54 l23 17 M86 82 l22 16 M76 111 l20 13', null, cream, 11)
  }
  if (icon === 'car') {
    path(
      'M12 142 L18 100 Q20 91 40 86 L72 44 Q82 30 103 30 H164 Q187 30 203 49 L237 86 L267 94 Q288 99 288 125 L291 151 Q288 164 267 164 H30 Q9 164 12 142',
      gold,
    )
    path('M59 86 L88 49 Q92 45 105 45 H127 V86Z M140 45 H165 Q181 45 193 60 L216 86 H140Z', mint, ink, 6)
    path('M137 98 V145 M91 151 H195 M153 103 h18', null, ink, 6)
    path('M266 105 Q286 105 286 123 H267 Q254 119 266 105', cream)
    path('M18 106 h17 v17 H15', green)
    for (const x of [65, 233]) {
      dot(x, 158, 37, ink)
      dot(x, 158, 28, cream)
      dot(x, 158, 14, green)
    }
    shine(245, 39, 23)
    shine(277, 63, 12)
  } else if (icon === 'basket') {
    c.save()
    c.translate(-45, 105)
    c.rotate(-0.75)
    loaf()
    c.restore()
    path(
      'M181 115 Q139 70 163 33 Q181 44 185 72 Q190 9 228 15 Q237 38 209 70 Q251 36 266 61 Q246 99 211 116',
      mint,
      ink,
    )
    path('M194 106 L218 42 M201 98 L242 72', null, green, 5)
    dot(133, 86, 37, '#FF7952')
    path('M134 56 Q130 33 116 25', null, cream)
    path('M133 48 Q140 16 173 24 Q163 48 133 48', mint)
    path('M118 69 l-6 7', null, cream)
    path('M35 105 H265 L241 183 Q239 196 223 196 H77 Q61 196 57 182Z', gold, ink)
    path('M32 97 H269 Q281 97 281 110 Q281 122 269 122 H32 Q19 122 19 110 Q19 97 32 97', gold, ink)
    for (let x = 86; x <= 214; x += 32) path('M' + x + ' 141 l' + (150 - x) * 0.1 + ' 33', null, ink, 11)
    shine(23, 80, 13)
  } else {
    c.translate(12, 0)
    if (icon === 'house') {
      path('M52 93 L137 26 L222 93 V192 H52Z', cream)
      path('M28 105 L137 14 L246 105', null, gold, 23)
      path('M85 192 V122 H127 V192 M151 115 H192 V153 H151Z', green)
    } else if (icon === 'clock') {
      dot(138, 106, 94, gold)
      dot(138, 106, 77, cream)
      for (let i = 0; i < 12; i++)
        dot(138 + 65 * Math.sin((i * Math.PI) / 6), 106 - 65 * Math.cos((i * Math.PI) / 6), 4, green)
      path('M138 60 V106 L174 124', null, ink, 12)
      dot(138, 106, 10, ink)
    } else if (icon === 'bread') {
      c.save()
      c.translate(2, -28)
      c.scale(1.05, 1.2)
      loaf()
      c.restore()
      c.save()
      c.translate(97, -20)
      c.rotate(0.24)
      loaf()
      c.restore()
      path('M60 129 H206 L190 201 H76Z', mint)
      path('M98 154 H167 M113 175 H152', null, green)
    } else if (icon === 'chart') {
      for (let i = 0; i < 3; i++) {
        c.fillStyle = [mint, cream, gold][i]
        c.fillRect(44 + 66 * i, 128 - i * 48, 48, 60 + i * 48)
      }
    } else if (icon === 'shirt') {
      path(
        'M103 18 Q139 54 175 18 L216 32 L253 89 L207 119 L193 98 V193 H85 V98 L71 119 L25 89 L62 32Z',
        gold,
      )
      path('M103 18 Q139 83 175 18 M87 170 H191', null, green, 9)
    } else if (icon === 'meal') {
      dot(135, 104, 89, cream)
      dot(135, 104, 68, mint)
      dot(135, 104, 57, cream)
      path('M14 30 V79 Q28 90 42 79 V30 M28 30 V186 M251 185 V31 Q224 56 232 105 H251', null, gold, 10)
    } else if (icon === 'bulb') {
      dot(138, 78, 70, gold)
      path('M77 109 L109 161 H167 L199 109', gold)
      path('M119 97 L138 119 L157 97 M138 119 V162', null, ink)
      path('M107 166 H169 M116 186 H160', null, mint, 13)
    } else if (icon === 'train') {
      path('M50 132 V49 Q50 12 90 12 H187 Q227 12 227 49 V132 Q227 160 194 160 H83 Q50 160 50 132', gold)
      path('M65 45 H212 V104 H65Z', mint, ink)
      path('M138 48 V100', null, ink)
      dot(87, 131, 12, ink)
      dot(190, 131, 12, ink)
      path('M90 164 L59 197 M185 164 L217 197 M80 182 H197', null, cream, 9)
    } else if (icon === 'baby') {
      dot(59, 115, 22, mint)
      dot(217, 115, 22, mint)
      dot(138, 111, 85, cream)
      dot(105, 111, 8, ink)
      dot(170, 111, 8, ink)
      path('M118 143 Q138 164 158 143 M144 56 C103 58 122 7 162 25', null, ink, 8)
    } else {
      for (let y = 176; y >= 96; y -= 26)
        path('M31 ' + (y - 20) + ' q54 -22 108 0 v20 q-54 22 -108 0Z', mint, ink, 5)
      dot(172, 105, 82, ink)
      dot(172, 105, 75, gold)
      dot(172, 105, 61, ink)
      dot(172, 105, 55, gold)
      path('M195 76 C146 45 133 164 195 134 M138 98 H180 M138 112 H180', null, ink, 9)
    }
    shine(248, 25, 17)
    shine(36, 61, 12)
  }
  c.restore()
}

export async function draw(canvas, d) {
  await loadFont()
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d'),
    card = d.card
  function box(x, y, w, h, color, r = 0) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function text(s, x, y, size, width, color = ink, align = 'left', serif = false) {
    c.fillStyle = color
    c.textAlign = align
    const value = String(s).replaceAll('\u202f', '\u00a0')
    do {
      c.font = serif
        ? 'bold ' + size + 'px Georgia, serif'
        : '800 ' + size + 'px FranceManrope, Arial, sans-serif'
      if (c.measureText(value).width <= width) break
      size--
    } while (size > 28)
    if (c.measureText(value).width > width) throw Error('Libellé trop long')
    c.fillText(value, x, y)
  }
  box(0, 0, 1080, 1350, cream)
  box(0, 0, 1080, 510, ink)
  text(card.heading[0], 60, 117, 78, 960, cream)
  text(card.heading[1], 60, 207, 78, 960, cream)
  text(card.question, 60, 293, 51, 650, mint)
  text(card.answer, 60, 453, 150, 642, gold)
  illustration(c, card.icon)
  text(card.section, 60, 609, 50, 960)
  if (card.bars) {
    const rows = card.bars
    const lo = Math.min(0, ...rows.map((r) => r.delta)),
      hi = Math.max(0, ...rows.map((r) => r.delta))
    const max = lo === 0 && hi >= 50 && hi <= 100 && ['basket', 'auto'].includes(d.mode) ? 100 : hi
    const scale = 960 / (max - lo || 1),
      zero = 60 - lo * scale
    const step = 422 / rows.length
    rows.forEach((r, i) => {
      const y = 635 + i * step
      const size = rows.length === 5 ? 37 : 43
      const line = y + step * 0.39
      text(r.label, 60, line, size, 682)
      text(r.change, 1020, line, size + 5, 261, ink, 'right')
      const h = Math.min(42, step * 0.24),
        top = line + step * 0.15
      box(60, top, 960, h, track, h / 2)
      const length = Math.abs(r.delta) * scale
      if (length) box(Math.min(zero, zero + r.delta * scale), top, length, h, i === 0 ? green : soft, h / 2)
      if (lo < 0) box(Math.min(1016, Math.max(60, zero - 2)), top - 6, 4, h + 12, ink)
    })
  } else {
    text(card.caption, 60, 683, 37, 960, green)
    d.values.forEach((v, i) => {
      const y = 734 + i * 155
      box(60, y, 960, 135, i ? green : track, 24)
      text(i ? d.b : d.a, 100, y + 88, 54, 213, i ? cream : ink)
      text(v, 980, y + 93, 71, 620, i ? cream : ink, 'right')
    })
  }
  box(60, 1085, 960, 125, d.mode === 'auto' ? gold : mint, 28)
  text(card.conclusion, 540, 1162, 43, 900, ink, 'center')
  box(60, 1251, 960, 3, '#C6D5CA')
  text('Épargnant Libre', 60, 1311, 43, 406, ink, 'left', true)
  text(card.credit, 1020, 1310, 33, 535, ink, 'right')
  return canvas
}

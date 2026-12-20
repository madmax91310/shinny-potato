const navy = '#08182f', gold = '#ffcb68', cream = '#fff6df'
const sans = 'HumourManrope', serif = 'HumourSerif'
let pending
export function loadFonts() {
  pending ??= Promise.all([[sans, 'manrope-latin-800'], [serif, 'dm-serif-display-latin-400']].map(async ([name, file]) => {
    const url = import.meta.env.BASE_URL + 'asset-art/investment-b/' + file + '-normal.woff2'
    const face = await new FontFace(name, `url("${url}")`).load()
    document.fonts.add(face)
  })).catch(error => { pending = undefined; throw error })
  return pending
}

export function draw(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  const glow = c.createRadialGradient(540, 360, 10, 540, 360, 920)
  glow.addColorStop(0, '#193965')
  glow.addColorStop(1, navy)
  c.fillStyle = glow
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.textBaseline = 'middle'
  c.lineJoin = c.lineCap = 'round'
  function text(value, y, size, color = cream, font = sans, x = 540, align = 'center', width = 920) {
    c.fillStyle = color
    c.textAlign = align
    c.font = `${size}px ${font}`
    c.fillText(value, x, y, width)
  }
  function line(path, color, width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(path))
  }
  function box(x, y, w, h, radius, color) {
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fillStyle = color
    c.fill()
  }

  if (scene.id === 'cafe') {
    // Paper ticket with a torn lower edge.
    box(100, 84, 880, 1050, 8, cream)
    for (let x = 100; x < 980; x += 40) {
      c.fill(new Path2D(`M${x} 1124l20 32 20 -32Z`))
    }
    line('M465 212h134v27q0 52-67 52t-67-52Z M599 220h13a21 21 0 0 1 0 42h-16 M450 310h180', navy, 10)
    for (const x of [501, 534, 567]) line(`M${x} 185c-20-20 18-30 0-48`, '#ae6c23', 8)
    text('Café des intérêts', 390, 82, navy, serif)
    text(scene.terms, 488, 46, navy)
    c.setLineDash([12, 14])
    line('M165 550H915 M165 760H915', '#ae8955', 4)
    scene.rows.forEach(([label, amount], i) => {
      text(label, 614 + i * 82, 47, navy, sans, 168, 'left')
      text(amount, 614 + i * 82, 51, navy, sans, 912, 'right')
    })
    text(scene.capital, 865, 127, navy)
    text('Simulation hors frais et impôts', 968, 39, navy)
    box(150, 1020, 780, 82, 8, gold)
    text('Temps d’attente : 42 ans', 1060, 49, navy)
  } else if (scene.id === 'retour') {
    for (let i = 0; i < 86; i++) {
      const x = (i * 197) % 1030 + 25, y = (i * i * 31) % 990 + 46
      if (x > 105 && x < 975 && (y > 300 || Math.abs(x - 540) < 198)) continue
      c.save()
      c.translate(x, y)
      c.rotate(i * 2.4)
      box(-6, -17, 12, 34, 3, [gold, cream, '#67bcff'][i % 3])
      c.restore()
    }
    line('M456 115H405Q405 213 492 213 M624 115H675Q675 213 588 213 M540 211V277M473 279H607', gold, 20)
    c.fillStyle = gold
    c.fill(new Path2D('M450 76H630Q630 230 540 230T450 76'))
    text('1', 148, 77, navy, serif)
    text('Bravo pour le +100 % !', 389, 80, cream, serif)
    line('M186 586H894', '#537196', 4)
    line('M186 586L540 753', '#ff9485', 17)
    line('M540 753L894 586M828 578L894 586L859 645', gold, 17)
    for (const [x, y, value] of [[186, 514, scene.start], [540, 824, scene.low], [894, 514, scene.start]]) {
      text(value, y, 52, cream, sans, x, 'center', 245)
    }
    text('Gain depuis l’achat', 943, 54)
    text('0 €', 1064, 174, gold)
    text('Fiction hors frais et dividendes', 1190, 40)
  } else {
    scene.rows.forEach(([label, value], i) => {
      const y = 95 + i * 418
      box(78, y, 924, 375, 38, i ? gold : cream)
      text(label, y + 85, 55, navy)
      text(value, y + 234, 178, navy, sans, 540, 'center', 816)
      for (const x of [80, 966]) box(x, y + 174, 33, 25, 6, navy)
    })
    text(scene.note, 996, 47)
    text(scene.line, 1112, 73, gold, serif)
    text('Scène fictive', 1208, 39)
  }
  text('Épargnant Libre', 1280, 51, gold, serif)
  return canvas
}

import { ages, euro, label } from './model.js'

export function poster(r) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const ink = '#073d35',
    paper = '#faf6eb',
    lime = '#ccf373',
    muted = '#58736b'
  function box(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  function line(text, x, y, size, color = ink, width = 940, weight = 700, align = 'left') {
    ctx.fillStyle = color
    ctx.textAlign = align
    do {
      ctx.font = weight + ' ' + size-- + 'px Arial, sans-serif'
    } while (ctx.measureText(text).width > width && size > 24)
    ctx.fillText(text, x, y)
  }
  const { example, id, interval: t, amountText, population, period, median } = r
  const age = example === 'age',
    couple = example === 'couple',
    salary = id === 'salary'
  box(0, 0, 1080, 1350, paper)
  box(0, 0, 1080, 390, ink)
  line('LA FRANCE EN CHIFFRES', 70, 84, 34, lime)
  line(period, 1010, 84, 36, paper, 340, 700, 'right')
  line(
    age ? 'Patrimoine brut médian' : couple ? 'Patrimoine net du couple' : r.title,
    70,
    169,
    56,
    paper,
  )
  line(age ? 'Selon l’âge' : couple ? amountText + ' nets' : amountText, 65, 320, 135, lime)
  if (age) {
    line('Âge du principal apporteur de revenus', 70, 475, 44)
    ages.forEach((key, i) => {
      const y = 520 + 85 * i
      if (i === 1) box(49, y, 982, 80, lime, 14)
      line(key.split(' · ')[1], 70, y + 56, 41, ink, 490, i === 1 ? 700 : 400)
      line(euro(r.source.groups[key][1]), 1010, y + 56, 45, ink, 410, 700, 'right')
    })
    line('Groupes distincts, sans suivi individuel.', 70, 1110, 39, muted)
  } else if (salary) {
    for (let i = 0; i < 100; i++) {
      const x = 89 + (i % 10) * 48,
        y = 460 + Math.floor(i / 10) * 60
      const active = !t.near && i >= t.low && i < t.high
      const color = active ? ink : '#94aba2'
      if (active) box(x - 24, y - 25, 48, 60, lime)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y - 10, 9, 0, 2 * Math.PI)
      ctx.fill()
      box(x - 14, y + 2, 28, 26, color, [12, 12, 4, 4])
      if (active) box(x - 10, y + 14, 20, 4, lime)
    }
    line('NETS PAR MOIS', 600, 492, 35, muted, 410)
    line(t.text, 600, 598, 61, ink, 410)
    line(t.bounds, 600, 665, 42, ink, 410)
    line(t.near ? 'Seuil arrondi' : 'Tranche publiée', 600, 727, 36, muted, 410)
    line('Médiane', 600, 897, 40, muted)
    line(median, 600, 977, 66)
    line('Alternants, stagiaires et contrats aidés inclus.', 70, 1102, 35)
    line('Hors agriculture et particuliers employeurs.', 70, 1150, 35)
  } else {
    if (couple) {
      line('270 000 € de biens et d’épargne', 70, 490, 53)
      line('− 150 000 € de dette', 70, 563, 53)
      line('Cas fictif, sans autre actif ni dette', 70, 627, 36, muted)
    } else {
      line(
        id === 'living'
          ? 'Par unité de consommation'
          : id === 'net'
            ? 'Dettes déduites'
            : 'Avant déduction des dettes',
        70,
        490,
        50,
      )
      line('Médiane du groupe • ' + median, 70, 587, 45, muted)
    }
    line(t.text, 70, 760, 78)
    line(t.bounds, 70, 850, 60)
    if (t.near) line('Seuil arrondi • rang individuel incertain', 70, 982, 42)
    else if (r.values.length > 1) {
      box(70, 935, 940, 60, '#d7e2da')
      box(70 + t.low * 9.4, 935, (t.high - t.low) * 9.4, 60, ink)
      for (const p of r.ranks) {
        box(69 + p * 9.4, 925, 3, 80, muted)
        if (p === t.low || p === t.high) line(label(p), 70 + p * 9.4, 1050, 32, ink, 75, 700, 'center')
      }
    }
    if (population) {
      const words = population.split(' ')
      const lines = ['']
      ctx.font = '700 36px Arial'
      for (const word of words) {
        if (ctx.measureText(lines.at(-1) + ' ' + word).width > 920) lines.push('')
        lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim()
      }
      lines.forEach((value, i) => line(value, 70, 1102 + i * 46, 36))
    } else
      line(
        id === 'living' ? 'Revenu disponible annuel du ménage ÷ UC' : 'Ménages en logement ordinaire',
        70,
        1140,
        39,
        muted,
      )
  }
  line(r.context + (population && salary ? ' • ' + population : ''), 70, 1210, 38)
  box(70, 1243, 940, 3, ink)
  line('Épargnant Libre', 70, 1310, 42)
  line('Insee • ' + r.table, 1010, 1310, 32, muted, 545, 700, 'right')
  return canvas.toDataURL('image/png')
}

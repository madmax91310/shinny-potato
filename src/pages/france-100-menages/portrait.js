import { format as f } from './edition.js'

const ink = '#072f2b',
  accent = '#007457',
  muted = '#395d52',
  soft = '#dbe6d9',
  paper = '#fff9ec',
  rust = '#ab4829'
const notes = {
  N06: 'Taux nominal annuel • hors frais et assurance',
  N21: 'Mensualités constantes • hors frais et assurance',
  N22: 'Prime annuelle du couple en fin décembre • sans intérêts',
  P64: '3,5 % fixe + assurance 0,30 % du capital initial • hors frais',
  P65: 'Mensualité hors frais, pénalités et assurance',
  P66: '36 × 900 € ou 19 000 € de frais + 4 000 €/an • sans rendement',
  P31: 'Revente immédiate, sans frais • montant net de dette',
  P78: 'Performances fictives nettes • capital restant après deux ans',
  P77: 'Revenus constants • pas de rendement',
  N28: 'Rendement, frais et impôts nuls • euros courants',
}
export function renderPortrait(item) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const rect = (x, y, w, h, c = soft) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  function write(text, x, y, size, color = ink, width = 952, align = 'left', weight = 700) {
    ctx.textBaseline = 'middle'
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px Arial, sans-serif'
    const fit = Math.min(size, Math.floor((size * width) / ctx.measureText(text).width))
    if (fit < 25) throw Error(item.code + ' • libellé trop long : ' + text)
    ctx.font = weight + ' ' + fit + 'px Arial, sans-serif'
    ctx.fillText(text, x, y)
  }
  function split(text, limit) {
    if (text.length <= limit) return [text]
    const positions = [...text.matchAll(/ /g)]
      .filter((m) => !(/\d/.test(text[m.index - 1]) && /[0-9€%]/.test(text[m.index + 1])))
      .map((m) => m.index)
    const mid = positions.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0]
    return [text.slice(0, mid), text.slice(mid + 1)]
  }
  const { code, heading, caption, labels, values, years, unit } = item
  const center = (text, y, size, color) => write(text, 540, y, size, color, 952, 'center')
  const right = (text, y, size, color, width) => write(text, 1016, y, size, color, width, 'right')
  const amount = (v) => f(v) + (unit ? ' ' + unit : '')
  rect(0, 0, 1080, 1350, paper)
  ;[20, 34, 48].forEach((h, i) => rect(64 + i * 20, 94 - h, 13, h, accent))
  write('LA FRANCE EN CHIFFRES', 145, 74, 34, accent)
  right(item.source === 'M' ? 'SIMULATION' : item.period, 74, 34, accent, 420)
  const lines =
    code === 'N22'
      ? ['40 000 €', 'd’apport à deux']
      : code === 'P65'
        ? ['20 000 € de', 'remboursement anticipé']
        : code === 'N03'
          ? ['Même niveau de vie,', 'deux budgets']
          : split(heading, 21)
  lines.forEach((s, i) => write(s, 64, lines.length === 1 ? 230 : 184 + i * 89, 85, i ? accent : ink))
  write(caption, 64, 380, 39, muted, 952, 'left', 400)
  rect(64, 426, 952, 3)
  function table(head, rows) {
    const space = 631 / rows.length
    const width = rows[0].length === 5 ? 190 : 320
    ;[head, ...rows].forEach((row, j) => {
      const y = j ? 518 + space * (j - 0.5) : 478
      if (j) rect(64, y + space / 2 - 2, 952, 2)
      row.forEach((s, i) => {
        const x = i ? 1016 - (row.length - i - 1) * width : 64
        write(
          s,
          x,
          y,
          j ? Math.min(space * 0.61, width * 0.21, 70) : 35,
          j ? (i === 2 ? accent : ink) : muted,
          width - (row.length === 5 ? 12 : 32),
          i ? 'right' : 'left',
        )
      })
    })
  }
  if (code === 'N01' || code === 'P18') {
    write(code === 'N01' ? 'Part des salaires' : 'Part des ménages', 64, 473, 33, muted)
    right('Tranche en euros', 473, 33, muted)
    for (let i = 0; i < 10; i++) {
      const y = 542 + i * 64
      if (i === 4) rect(54, y - 31, 972, 62, soft)
      const band =
        i === 0
          ? 'Moins de ' + f(values[0])
          : i === 9
            ? f(values[8]) + ' et plus'
            : f(values[i - 1]) + ' à ' + f(values[i])
      write(i * 10 + ' – ' + (i + 1) * 10 + ' %', 64, y, 41)
      right(band, y, 45, i === 4 ? accent : ink)
    }
  } else if (code === 'N05') {
    table(
      ['Âge', 'Méd. brute', 'Méd. nette', 'Moy. brute', 'Moy. nette'],
      values.map((row, i) => [labels[i], ...row.map((v) => f(v))]),
    )
  } else if (code === 'P64') {
    table(
      ['Emprunt', 'Sur 20 ans', 'Sur 25 ans'],
      values.map((row, i) => [labels[i], ...row.map(amount)]),
    )
  } else if (['N06', 'N21'].includes(code)) {
    table(
      [code === 'N06' ? 'Durée' : 'Taux fixe', 'Par mois', 'Intérêts'],
      values.map(([label, m, c]) => [label, amount(m), amount(c)]),
    )
  } else if (years) {
    const min = Math.floor(Math.min(...values.flat())),
      max = Math.ceil(Math.max(...values.flat()))
    const x = (i) => 198 + (767 * (years[i] - years[0])) / (years.at(-1) - years[0])
    const y = (n) => 1024 - (365 * (n - min)) / (max - min || 1)
    for (let i = 0; i <= 4; i++) {
      const value = min + ((max - min) * i) / 4
      rect(176, y(value), 810, 2)
      write(f(value) + (unit === 'indice' ? '' : ' ' + unit), 155, y(value), 31, muted, 135, 'right')
    }
    values.forEach((row, j) => {
      const color = j ? rust : accent
      write(labels[j], 64, 492 + j * 62, 39, color, 565)
      right(
        f(row[0]) + ' → ' + f(row.at(-1)) + (unit === 'indice' ? '' : ' ' + unit),
        492 + j * 62,
        42,
        color,
        410,
      )
      ctx.strokeStyle = color
      ctx.lineWidth = 7
      ctx.beginPath()
      row.forEach((v, i) => ctx.lineTo(x(i), y(v)))
      ctx.stroke()
      row.forEach((v, i) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x(i), y(v), 9, 0, 2 * Math.PI)
        ctx.fill()
      })
    })
    let last = -100
    years.forEach((year, i) => {
      if ((x(i) - last > 137 && 965 - x(i) > 131) || i === years.length - 1) {
        write(year, x(i), 1100, 36, ink, 125, 'center')
        last = x(i)
      }
    })
  } else if (values.length === 1) {
    center(amount(values[0]), 683, 211, accent)
    split(labels[0], 36).forEach((s, j) => center(s, 877 + j * 70, 55))
  } else {
    const row = 679 / values.length
    const max = Math.max(...values)
    values.forEach((v, i) => {
      const color = i === 0 ? accent : ink
      const y = 455 + row * (i + 0.5)
      const lines = split(labels[i], 31)
      lines.forEach((s, j) =>
        write(s, 64, y - 24 + (j - (lines.length - 1) / 2) * 41, values.length > 4 ? 41 : 49, ink, 592),
      )
      right(amount(v), y - 23, values.length > 4 ? 50 : 64, color, 343)
      if (!values.some((n) => n < 0) && !['P42', 'P52', 'P28'].includes(code)) {
        rect(64, y + 27, 952, values.length > 4 ? 17 : 30)
        rect(64, y + 27, (952 * v) / max, values.length > 4 ? 17 : 30, color)
      } else rect(64, y + 32, 952, 2)
    })
  }
  rect(64, 1184, 952, 3, ink)
  const source =
    item.reference.publisher +
    ' · ' +
    item.area +
    (item.status.startsWith('Provisoire') ? ' · provisoire' : '')
  center(notes[code] ?? source, 1226, 34, muted)
  center('Épargnant Libre', 1296, 44, ink)
  return canvas.toDataURL('image/png')
}

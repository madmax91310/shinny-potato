import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import { annualItem, euro, pct } from '../purchasing-power/annual.js'

const ink = '#102944',
  ivory = '#fffaf0',
  gold = '#efc66c',
  bronze = '#895c13',
  rule = '#ded7c9'

export async function renderPurchasingPowerImage(item) {
  if (item.monthly) return (await import('./monthlyPowerImage.js')).renderPurchasingPowerImage(item)
  const d = item.result ?? annualItem(item).result
  if (!d) throw new Error('Données annuelles indisponibles')
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function text(value, x, y, size, width = 940, align = 'center', color = ink, bold = true) {
    do {
      c.font = (bold ? '700 ' : '400 ') + size-- + 'px Arial, sans-serif'
    } while (c.measureText(value).width > width && size > 22)
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(value, x, y)
  }
  rect(0, 0, 1080, 1350, ivory)
  rect(0, 0, 1080, 274, ink)
  text('FRANCE     /     ' + d.period, 540, 58, 36, 940, 'center', gold)
  text(d.title, 540, 139, 74, 970, 'center', ivory)
  text(d.subtitle, 540, 218, 43, 940, 'center', ivory, false)
  if (d.mode === 'prix') {
    const min = Math.min(0, ...d.rows.map((r) => r.value))
    const max = Math.max(0, ...d.rows.map((r) => r.value))
    const scale = 940 / (max - min || 1)
    const zero = 70 - min * scale
    d.rows.forEach(({ label, value }, i) => {
      const y = 332 + 111 * i
      text(label, 70, y, 40, 712, 'left')
      text(pct(value), 1010, y, 43, 212, 'right')
      rect(70, y + 34, 940, 23, '#efe8d9')
      rect(zero, y + 34, value * scale, 23, i === 0 ? bronze : ink)
      rect(zero - 1, y + 30, 2, 31, ink)
    })
  } else if (d.mode === 'epargne') {
    const values = d.rows.map((r) => r.value)
    const low = Math.min(...values),
      high = Math.max(...values)
    const span = high - low || 1
    text('Pouvoir d’achat en euros de ' + d.a, 540, 351, 43)
    text(euro(values[0]), 70, 451, 51, 445, 'left')
    text(euro(values.at(-1)), 1010, 451, 51, 445, 'right', bronze)
    const axis = high !== low && high - low >= 0.05 && high < 1e6
    const left = axis ? 265 : 90
    for (let i = 0; i < 5; i++) {
      rect(left, 540 + i * 103, 990 - left, 2, rule)
      if (axis && i % 2 === 0)
        text(euro(high - (span * i) / 4), 227, 540 + i * 103, 33, 190, 'right', ink, false)
    }
    const points = values.map((v, i) => [
      left + ((990 - left) * i) / (values.length - 1),
      high === low ? 746 : 952 - (412 * (v - low)) / span,
    ])
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.lineJoin = 'round'
    c.lineWidth = 9
    c.strokeStyle = ink
    c.stroke()
    points.forEach(([x, y], i) => {
      const edge = i === 0 || i === points.length - 1
      c.beginPath()
      c.arc(x, y, edge ? 18 : 8, 0, Math.PI * 2)
      c.fillStyle = edge ? bronze : ink
      c.fill()
      if (edge || (x - left > 115 && x < 875 && points.length < 32 && d.rows[i].label % 5 === 0))
        text(String(d.rows[i].label), x, 1021, 38)
    })
  } else {
    const height = Math.min(116, 692 / d.table.length)
    const top = 724 - (height * d.table.length) / 2
    text(d.columns[0], 102, top - 48, 37, 426, 'left', bronze)
    text(d.columns[1], 978, top - 48, 37, 426, 'right', bronze)
    d.table.forEach(([l, r, selected], i) => {
      const y = top + i * height
      if (selected) rect(64, y, 952, height, ink)
      else rect(64, y, 952, 2, rule)
      text(l, 102, y + height / 2, 50, 427, 'left', selected ? ivory : ink, false)
      text(r, 978, y + height / 2, 53, 446, 'right', selected ? gold : ink)
    })
  }
  rect(0, 1100, 1080, 98, gold)
  text(d.note, 540, 1152, 46)
  text('Source INSEE · IPC', 540, 1241, 34, 940, 'center', ink, false)
  text('Épargnant Libre', 540, 1302, 44)
  return canvas
}

export async function downloadPurchasingPowerImage(item) {
  if (item.monthly) return (await import('./monthlyPowerImage.js')).downloadPurchasingPowerImage(item)
  const canvas = await renderPurchasingPowerImage(item)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Export PNG impossible')
  downloadPublicationBlob(blob, `pouvoir-achat-${item.mode}-${item.startYear}-${item.endYear}.png`)
}

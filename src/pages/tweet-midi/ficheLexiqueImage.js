import { titles as LEXIQUE_VISUALS } from './data/ficheLexiqueCatalogue.js'
import { drawScene } from './lexiqueArt.js'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'

export { LEXIQUE_VISUALS }
export function getLexiqueVisual(item) {
  const id = typeof item === 'string' ? item : item?.termeId
  if (!Object.hasOwn(LEXIQUE_VISUALS, id)) throw new Error('Notion sans illustration')
  return { id, title: LEXIQUE_VISUALS[id] }
}

function heading(c, title) {
  c.font = 'bold 92px Arial, sans-serif'
  if (c.measureText(title).width < 930) return [title]
  const words = title.split(' ')
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
  const width = (lines) => Math.max(...lines.map((line) => c.measureText(line).width))
  return splits.sort((a, b) => width(a) - width(b))[0] ?? [title]
}

export async function renderFicheLexiqueImage(item) {
  const { id, title } = getLexiqueVisual(item)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  c.fillStyle = '#0b2033'
  c.fillRect(0, 0, 1080, 1350)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff0d0'
  const lines = heading(c, title)
  for (let size = lines.length === 1 ? 124 : 96; size > 0; size -= 2) {
    c.font = 'bold ' + size + 'px Arial, sans-serif'
    if (lines.every((line) => c.measureText(line).width <= 950)) {
      lines.forEach((line, i) => c.fillText(line, 540, 182 + (i - (lines.length - 1) / 2) * size * 1.08))
      break
    }
  }
  c.save()
  c.translate(60, 315)
  c.scale(1.2, 1.2)
  drawScene(c, id)
  c.restore()
  c.font = 'bold 56px Georgia, serif'
  c.fillStyle = '#f6c466'
  c.fillText('Épargnant Libre', 540, 1224)
  return canvas
}
export async function downloadFicheLexiqueImage(item) {
  const visual = getLexiqueVisual(item),
    canvas = await renderFicheLexiqueImage(item)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Export PNG impossible')
  downloadPublicationBlob(blob, `lexique-${visual.id}.png`)
}

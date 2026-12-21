import { ready } from './status.js'
import { zipStore, dataURLBytes } from '../../lib/zip-store.js'

export function prefix(date, slot, i) {
  const slug = slot.title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '')
  return [date, '0' + (i + 1), slot.time.replaceAll(' ', ''), slug].join('-')
}

export function exportDay(date, slots, cards) {
  const files = []
  const omitted = []
  const encoder = new TextEncoder()
  cards.forEach((card, i) => {
    const name = prefix(date, slots[i], i)
    if (!ready(card)) {
      omitted.push(slots[i].time + ' · ' + slots[i].title)
      return
    }
    files.push({ name: name + '-01.txt', bytes: encoder.encode(card.text) })
    card.images?.forEach((image, j) =>
      files.push({ name: name + '-' + String(j + 1).padStart(2, '0') + '.png', bytes: dataURLBytes(image) }),
    )
  })
  if (!files.length) throw Error('Aucun tweet renseigné.')
  if (omitted.length && !confirm('Créneaux omis\n' + omitted.join('\n') + '\nTélécharger les autres créneaux ?'))
    return
  const link = document.createElement('a')
  link.download = date + '-ma-journee.zip'
  link.href = URL.createObjectURL(zipStore(files))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 120000)
}

export async function localImage(file) {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d').drawImage(image, 0, 0)
    const url = canvas.toDataURL()
    if (!url.startsWith('data:image/png;')) throw Error()
    return url
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

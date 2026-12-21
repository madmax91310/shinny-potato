import { ideas } from './data.js'
import { compose } from './lib.js'
import { draw, loadFonts } from './image.js'

export async function draft({ pick }) {
  const scene = compose(pick([...ideas].sort((a, b) => Number(b.id === 'passif') - Number(a.id === 'passif'))), {})
  await loadFonts()
  return { text: scene.tweet, images: [draw(scene)] }
}

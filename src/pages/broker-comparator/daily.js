import { brokerDuel } from './duelText.js'
import { DUELS } from './data.js'
import { drawBrokerVersus } from './versus-image.js'

export async function draft({ pick }) {
  const { a, b } = pick([
    { a: 'tr', b: 'bourso' },
    ...DUELS.filter((d) => !d.done && !(d.a === 'tr' && d.b === 'bourso')),
  ])
  const { text, blocks } = brokerDuel([a, b])
  if (blocks.length) throw Error(blocks.join(' '))
  const canvas = document.createElement('canvas')
  await drawBrokerVersus(canvas, a, b)
  return { text, images: [canvas] }
}

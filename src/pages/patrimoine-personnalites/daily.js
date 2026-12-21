import { read } from './rotation.js'
import { rotation } from './data.js'
import { angles, prepare } from './lib.js'
import { render } from './image.js'

export async function draft({ pick }) {
  const past = read()
  const entry = pick(rotation.filter((d) => !past.includes(prepare(d, angles(d)[0])?.key)))
  if (!entry) throw Error('Aucun angle inédit.')
  const model = prepare(entry, angles(entry)[0])
  if (!model?.key) throw Error('Déclaration à vérifier.')
  return { text: model.tweet, images: [await render(model)] }
}

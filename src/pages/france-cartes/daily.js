import { generate, sources, suggestions, weekOf } from './lib.js'
import { refresh, late } from './cache.js'
import { defaults } from './extra.js'
import { read, preference } from './rotation.js'
import { draw } from './image.js'

export async function draft({ index }) {
  const now = Date.now()
  const datasets = location.hostname === 'madmax91310.github.io' ? await refresh(now) : sources
  const rotation = preference(':rotation')
  const renewal = rotation?.week === weekOf(now) && Number.isSafeInteger(rotation.index) ? rotation.index : 0
  const ideas = suggestions(read() ?? {}, now, renewal + Math.floor(index / 2), datasets, preference(':angles'))
  const { id, angle, department } = (index && ideas.length && ideas[(index - 1) % ideas.length]) || {
    id: 'appartement',
    angle: 'classement',
    department: '75',
  }
  const model = generate(id, 200000, now, angle, department, datasets, defaults)
  if (model.error) throw Error(model.error)
  return {
    expires: model.expires,
    text: model.tweet,
    images: [draw(model, 'Atlas')],
    note: model.warning || (late(model.sourceKey, model.checked, now) ? 'Actualisation à vérifier.' : ''),
  }
}

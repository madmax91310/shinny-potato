import { readPreference } from '../../lib/publication-preferences.js'
import { initial, historyValid, suggestion } from './defaults.js'
import { compare } from './model.js'
import { draw } from './poster.js'

export async function draft({ previous }) {
  const history = readPreference('france-hier-history', [], historyValid)
  const state = previous ? suggestion(previous, previous.mode, history) : initial
  if (!state) throw Error('Aucune comparaison disponible.')
  const result = compare(state)
  return {
    choice: { mode: state.mode, key: result.key },
    text: result.text,
    images: [await draw(document.createElement('canvas'), result)],
  }
}

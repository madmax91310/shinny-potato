import { ASSETS } from './data.js'
import catalog from './catalog.json' with { type: 'json' }
import { references } from './engine.js'

export function confirmLines(lines) {
  return lines.map(line => ({...line, isin:line.isin || references[line.asset]?.isin || ''}))
}
export function newLine(asset, weight = 0) {
  return {asset, label: catalog[asset]?.name || ASSETS[asset][1], emoji: ASSETS[asset][0], isin: references[asset]?.isin || '', weight, amount: 0}
}

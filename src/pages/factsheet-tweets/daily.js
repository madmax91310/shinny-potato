import { SHEETS } from './data.js'
import { buildFactsheetTweet } from './lib.js'
import { getIndexConcentration } from '../../data/index-company-compositions.js'
import { renderFactsheetImage } from './canvasImage.js'
import { factsheetInCurrency, factsheetInVariant } from './performanceCurrency.js'

export async function draft({ pick }) {
  const base = pick(SHEETS.filter((s) => !s.compositionOnly))
  const sheet = factsheetInCurrency(factsheetInVariant(base, 'native'), 'native')
  return {
    text: buildFactsheetTweet(sheet, getIndexConcentration(base.id)),
    images: [await renderFactsheetImage(sheet)],
  }
}

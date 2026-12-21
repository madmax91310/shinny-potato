import { INITIAL_STATE } from './defaults.js'
import { ensureCalculatorAsset } from '../../data/calculator-history.js'
import { derive, buildTweetText } from './lib.js'
import { renderInvestmentImage } from './imageExport.js'

export async function draft({ pick }) {
  const state = { ...INITIAL_STATE, startYear: pick([INITIAL_STATE.startYear, 2019, 2021, 2022, 2023]) }
  await ensureCalculatorAsset(state.assetId)
  const data = derive(state)
  return { text: buildTweetText(state, data), images: [await renderInvestmentImage(state, data)] }
}

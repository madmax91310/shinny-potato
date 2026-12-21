import { generatePortfolio, renderTweetText } from './engine.js'
import { renderPortfolioImage } from './canvasImage.js'

export function draft({ previous }) {
  const current = generatePortfolio(previous ? [previous] : [], 'auto', 'auto')
  return { choice: current, text: renderTweetText(current), images: [renderPortfolioImage(current)] }
}

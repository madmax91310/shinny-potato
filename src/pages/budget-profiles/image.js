import { budgetImageModel } from './visual/model.js'
import { drawBudget } from './visual/draw.js'
import { loadBudgetFonts } from './visual/fonts.js'

export async function renderBudgetImages(profile, deferPages = false) {
  // Technical rollback for review only. No user preference or storage change.
  if (import.meta.env.VITE_BUDGET_IMAGE === 'legacy') {
    const { renderSocialBudgetImage } = await import('./socialImage.js')
    return [await renderSocialBudgetImage(profile)]
  }
  const model = budgetImageModel(profile)
  await loadBudgetFonts()
  return drawBudget(model, deferPages)
}

export async function renderBudgetImage(profile) {
  const pages = await renderBudgetImages(profile)
  if (pages.length !== 1) throw new Error('Ce budget comporte plusieurs pages. Utilise le ZIP.')
  return pages[0]
}

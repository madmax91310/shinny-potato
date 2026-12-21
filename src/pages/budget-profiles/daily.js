import { BUDGET_PROFILES } from './data.js'
import { analyzeBudget, buildBudgetText, compareBudgetRecency } from './lib.js'
import { renderBudgetImages } from './image.js'

export async function draft({ pick }) {
  const profile = pick([...BUDGET_PROFILES].sort(compareBudgetRecency))
  const { errors } = analyzeBudget(profile)
  if (errors.length) throw Error(errors.join(' '))
  const pages = await renderBudgetImages(profile, true)
  return {
    text: buildBudgetText(profile),
    images: pages.map((page) => (typeof page === 'function' ? page() : page).toDataURL()),
  }
}

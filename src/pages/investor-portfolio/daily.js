import { session } from './d4/session.js'
import { INVESTORS, buildTweet, loadPortfolio } from './data.js'
import { publicationIssue } from './eligibility.js'
import { editorialCopy } from './editorial.js'

export async function draft({ pick }) {
  const slug = pick(['tepper', ...INVESTORS.map(([id]) => id).filter((id) => id !== 'tepper')])
  const portfolio = await loadPortfolio(slug, new AbortController().signal)
  const issue = publicationIssue(portfolio)
  if (issue) throw Error(issue)
  if (editorialCopy(portfolio).status === 'review') throw Error('Texte investisseur à revoir.')
  return { text: buildTweet(portfolio), images: [await session(portfolio, false, false).image()] }
}

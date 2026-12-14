// The picker and PNG use the original label. Only Performance depuis shortens
// the subject in text. Keep the checks for all other routes unchanged.
import { MARKET_ASSETS, getAnnualReturnStartYears } from '../src/pages/tweet-midi/data/performanceHistory.js'
import { performanceSubjects } from '../src/pages/tweet-midi/performanceFormat.js'

const eligible = MARKET_ASSETS.filter(asset => getAnnualReturnStartYears(asset.id).length)
const subject = performanceSubjects(eligible)
export const performanceSubjectFor = id => subject(eligible.find(asset => asset.id === id))

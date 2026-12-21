import { exposureRecords } from './records.js'
import { ALL_PROFILES } from './data.js'
import { filterProfiles, profileSelection } from './management.js'
import { buildTweetText, pickUnseenProfile } from './lib.js'
import { prepareProfile, analyzeProfile, profilePositionLimit } from './engine.js'
import { renderImageSeries } from './image-series.js'

export async function draft({ previous }) {
  const pool = filterProfiles(ALL_PROFILES, { selection: profileSelection(ALL_PROFILES[0]) })
  const profile = prepareProfile(previous ? pickUnseenProfile(pool, previous, new Set()) : ALL_PROFILES[0])
  await Promise.all(profile.lines.map((line) => exposureRecords.load(line.asset)))
  const { errors } = analyzeProfile(profile)
  if (errors.length) throw Error(errors.join(' '))
  const images = await renderImageSeries(profile, 'all', profilePositionLimit(profile), async ({ canvas }) =>
    canvas.toDataURL(),
  )
  return { choice: profile.id, text: buildTweetText(profile), images }
}

import assert from 'node:assert/strict'
import levels from '../src/data/anniversary-levels.json' with {type:'json'}
import {resolveAnniversaryLevel} from '../src/data/anniversary-levels.js'

// Availability is a runtime contract. Keep testing the actual bytes after expiry.
export function checkDatedLevel(id, now = new Date()) {
  const row = levels[id], start = Date.parse(row.asOf)
  assert.equal(row.maxAgeDays, 7)
  assert(start <= +now, id + ': future level')
  const end = start + 7 * 86400000
  const read = t => resolveAnniversaryLevel(id, '', new Date(t))
  assert.equal(read(start).value, row.value)
  assert.equal(read(end).value, row.value)
  assert.equal(read(end + 1), null)
  assert.deepEqual(read(now), +now <= end ? read(start) : null)
  if (+now > end) console.warn(id + ': automatic anniversary suspended since ' + new Date(end).toISOString())
  return read(start)
}

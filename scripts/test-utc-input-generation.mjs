import assert from 'node:assert/strict'
import { generateSameDay } from './utc-input-generation.mjs'
import { fieldState } from './report-asset-fields.mjs'
const battery = {checkedAt:'2026-12-06',asOf:'2026-12-03'}
const state = day => fieldState(battery,day,{checkDays:7,dataDays:65})
const days = ['2026-12-13T23:59:59Z','2026-12-14T00:00:04Z']
assert.deepEqual(days.map(state),['current','check-overdue'])
const dates = [...days,days[1],days[1]], warnings = [], generations = []
generateSameDay(() => generations.push(generations.length ? [state(days[1]),state(days[1])] : days.map(state)),
  () => new Date(dates.shift()), msg => warnings.push(msg))
assert.equal(warnings.length,1)
assert.deepEqual(generations,[['current','check-overdue'],['check-overdue','check-overdue']])
const rollover = ['2026-12-31','2027-01-01','2027-01-01','2027-01-02']
assert.throws(()=>generateSameDay(()=>{},()=>new Date(rollover.shift()),()=>{}),/Unstable UTC/)
assert.throws(()=>generateSameDay(()=>{throw Error('issuer failure')}),/issuer failure/)

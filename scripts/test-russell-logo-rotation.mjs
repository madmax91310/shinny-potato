import assert from 'node:assert/strict'
import {checkFactsheetLogos} from './check-factsheet-logos.mjs'
import {sortedRows} from '../src/pages/factsheet-tweets/editorial.js'

// Amundi LU1681038672, INDEX_TOP10 on 2026-12-17, Actions 50850031437.
const holdings = [
  ['ALKERMES PLC', 0.416863], // IE00B56GVS15
  ['TG THERAPEUTICS INC', 0.343738],
  ['PROTAGONIST THERAPEUTICS INC', 0.339004], // US74366E1029
  ['KRYSTAL BIOTECH INC', 0.336311],
]
const check = rows => checkFactsheetLogos([{id:'russell-2000', holdings:rows}])
assert.equal(check(holdings), 4)
assert.deepEqual(sortedRows([...holdings].reverse()), holdings)
assert.equal(check(holdings.map(([name],i)=>[name,holdings[3-i][1]])),4)
assert.throws(()=>check([['UNKNOWN', 0.5], ...holdings]), /identité inconnue/)

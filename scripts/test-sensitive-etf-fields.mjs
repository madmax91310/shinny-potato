import assert from 'node:assert/strict'
import {getInstrumentPeaStatus, affirmInstrumentPea} from '../src/data/instruments.js'
import {AUTOMATED_ETF, refreshFundDetails} from '../src/data/automated-etf.js'
import {ETF_PUBLICATION_DATA} from '../src/data/etf-publication-data.js'
import {publication, policy} from '../src/pages/tweet-midi/formats/comparatif/model.js'
import status from '../src/data/instrument-metadata-status.json' with {type:'json'}

const dividend = 'IE00B0M62S72'
if (status[dividend].fields.pea.category === 'source-conflict') {
  assert.equal(getInstrumentPeaStatus(dividend), null)
  for (const value of [true, false]) assert.throws(() => affirmInstrumentPea(dividend, value, 'PEA'))
  const result = publication({subject:'euro-dividend-methods'})
  assert(!result.error)
  assert.equal(result.funds.find(f => f.isin === dividend).pea, null)
  assert.match(policy(result.funds, {peaOnly:true}), /non confirmée/)
  assert.doesNotMatch(result.text.split(dividend).at(-1).split('\n\n')[0], /PEA/)
}

const qyld = 'IE00BM8R0J59'
const record = AUTOMATED_ETF[qyld]
if (record.fieldQualification?.holdings?.status === 'source-conflict') {
  assert(!ETF_PUBLICATION_DATA[qyld].holdings)
  const details = refreshFundDetails(qyld, {holdings:[['AAPL', 8.7]], holdingsAsOf:'2026-12-11'})
  assert.deepEqual(details.holdings, [])
  assert.equal(details.holdingsAsOf, '2026-12-11')
  assert(record.aum)
}

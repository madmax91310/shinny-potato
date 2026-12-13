import POLICY from '../../data/freshness-policy.json' with {type:'json'}
import {currentEvidence} from '../../data/evidence-freshness.js'

const day = 86400000
function expiry(proof, field, now) {
  if (!proof) return Infinity
  if (!currentEvidence(proof.checkedAt, proof.asOf, field, now)) return 0
  const {checkDays, dataDays} = POLICY.fields[field]
  return Math.min(Date.parse(proof.checkedAt) + (checkDays+1)*day,
                  Date.parse(proof.asOf) + (dataDays+1)*day)
}

// AUM is optional. A dated, completed calendar remains historical even if
// verification is overdue. Do not treat it as a new verified performance.
export function sheetClock(etf, annual, now = new Date()) {
  const aum = expiry(etf.aumProof, 'etf.default', now)
  const calendar = expiry(annual?.checkedAt && annual?.calendarYears ? annual : null, 'etf.performance', now)
  return {
    aumExpired: aum === 0, historical: calendar === 0,
    validUntil: Math.min(aum || Infinity, calendar || Infinity) - 1
  }
}

import {currentEvidence} from '../../data/evidence-freshness.js'

// Source drawer only. The comparison result, text and canvas use returns.
export function currentAum(value, now = new Date()) {
  return ['fund','share-class'].includes(value?.scope) && /^[A-Z]{3}$/.test(value?.currency) && Number.isFinite(value?.amount) && value.amount > 0 &&
    currentEvidence(value.checkedAt, value.asOf, 'etf.default', now)
}

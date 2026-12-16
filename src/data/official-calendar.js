import { currentEvidence } from './evidence-freshness.js'

// This registry has one collector and one exact EUR gross document.
export function coversOfficialPeriod(record, years, now = new Date()) {
  if (record?.sourceUrl !== 'https://www.msci.com/documents/10199/255599/msci-world-index-eur-gross.pdf'
    || record.variant !== 'GRTR' || record.currency !== 'EUR' || !/^[a-f0-9]{64}$/.test(record.sha256)
    || !currentEvidence(record.checkedAt ?? record.asOf, record.asOf, 'index.returns', now)) return false
  return years.length > 0 && years.every(year => year < now.getUTCFullYear()
    && record.asOf >= `${year}-12-31` && Number.isFinite(record.annualReturns?.[year]) && record.annualReturns[year] > -100)
}

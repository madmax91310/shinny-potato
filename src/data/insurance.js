import observations from './automated-insurance.json' with { type: 'json' }
import { subscriptionClosure } from './insurance-subscriptions.js'
// Preserve the archived evidence, but never publish a successor's terms under the old name.
export const ARCHIVED_INSURANCE = observations.records.filter(row => row.availability?.status === 'superseded')
export const CURRENT_INSURANCE_RECORDS = observations.records.filter(row => row.availability?.status !== 'superseded')
export const INSURANCE = CURRENT_INSURANCE_RECORDS.filter(row => !subscriptionClosure(row))
export const CLOSED_INSURANCE = CURRENT_INSURANCE_RECORDS.filter(subscriptionClosure)

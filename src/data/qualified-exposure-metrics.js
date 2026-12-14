import base from './qualified-exposure-etfs.json' with {type:'json'};
import expansion from './non-bond-qualified-records.json' with {type:'json'};
// Retain the dated observation for audit, but never offer it as a current yield.
export const UNAVAILABLE_YIELDS = Object.values({...base,...expansion})
  .filter(record => record.yieldToWorstUnavailable).map(record => record.isin)
export const QUALIFIED_METRICS = Object.fromEntries(Object.values({...base,...expansion}).map(r=>[r.isin,r.metrics ?? {}]));

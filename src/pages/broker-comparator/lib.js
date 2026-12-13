import { brokerDuel } from './duelText.js'
import { BROKER_TARIFFS } from '../../data/broker-tariffs.js'

export function buildBrokerTweet(brokers, observations, today) {
  return brokerDuel(brokers.map(b => b?.id), observations, today).text
}

// The card shows the dates of the tariff observations it is built from, never the day it is generated:
// latest control date and latest official grid date among the selected brokers.
export function tariffDates(ids, observations = BROKER_TARIFFS) {
  const rows = ids.map(id => observations[id]).filter(Boolean);
  const latest = key => rows.map(row => row[key]).filter(Boolean).sort().at(-1) ?? null;
  return { checkedAt: latest('checkedAt'), asOf: latest('asOf') };
}

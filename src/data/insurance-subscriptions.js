import closures from './insurance-subscriptions.json' with { type: 'json' }

// A later refresh of prices or terms cannot establish that subscriptions reopened.
export const subscriptionClosure = record => closures[record.id]
export function requireOpenSubscription(record) {
  const notice = subscriptionClosure(record)
  if (notice) throw new Error(notice.statement)
}

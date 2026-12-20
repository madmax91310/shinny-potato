import closures from './insurance-subscriptions.json' with { type: 'json' }

// A later refresh of prices or terms cannot establish that subscriptions reopened.
const normalize = name => name?.trim().replace(/\s+/g, ' ').toLowerCase()
export function subscriptionClosure(record) {
  if (Object.hasOwn(closures, record.id)) return closures[record.id]
  // Older drafts may only carry the distributor's exact title or contract URL.
  const source = record.sourceUrl?.split(/[?#]/)[0].replace(/\/$/, '')
  return Object.values(closures).find(notice =>
    normalize(record.name) === normalize(notice.name) || source === notice.sourceUrl.replace(/\/$/, '')
  )
}
export function requireOpenSubscription(record) {
  const notice = subscriptionClosure(record)
  if (notice) throw new Error(notice.statement)
}

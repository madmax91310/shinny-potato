// No "live" mode in this release. A setting, token or dispatch cannot opt into writes.
export function radarAccess(readMode = () => 'off') {
  let mode = 'off'
  try {
    const requested = readMode()
    if (['simulation', 'replay', 'migration'].includes(requested)) mode = requested
  } catch {
    // Includes unreadable configuration.
  }
  return Object.freeze({mode, offline: mode !== 'off', publish: false, deliver: false})
}

// Deliberately separate from notifications.json. No token, HTTP client or browser API.
const mocks = new WeakSet()
export function fakeTransport({strict = true} = {}) {
  const attempts = []
  const mock = {
    attempts,
    send(key) {
      attempts.push(key)
      if (strict) throw Error('Unexpected Radar delivery attempt')
      return {simulated: true, key}
    }
  }
  mocks.add(mock)
  return Object.freeze(mock)
}

// A future dispatcher must persist a reservation atomically BEFORE sending.
// An interrupted reservation stays closed until reconciliation.
export function reserveDelivery(receipts, decision) {
  const key = decision.deliveryKey
  if (!key || decision.silent !== false || decision.category !== 'candidate' || decision.delivery !== 'eligible' || Object.hasOwn(receipts, key)) return null
  return {...receipts, [key]: {status: 'reserved', version: decision.version}}
}

export function simulateDelivery(decisions, receipts = {}, transport = fakeTransport()) {
  if (!mocks.has(transport)) throw Error("Only in-memory transports are allowed")
  const simulated = new Set()
  for (const decision of decisions) {
    const key = decision.deliveryKey
    if (decision.silent !== false || decision.category !== 'candidate' || decision.delivery !== 'eligible' || !key || simulated.has(key) || Object.hasOwn(receipts, key)) continue
    simulated.add(key)
    transport.send(key)
  }
  return [...simulated]
}

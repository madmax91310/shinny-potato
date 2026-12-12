import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {notifyRadar} from './lib/radar-notifications.mjs'
import {fakeTransport, radarAccess, reserveDelivery, simulateDelivery} from './lib/radar-access.mjs'

const deny = fakeTransport()
const ledger = Object.freeze({acknowledged: Object.freeze([])})
for (const value of [undefined, null, {}, 'active', 'true', 'simulation', 'replay', 'migration', 'first', 'resume']) {
  const access = radarAccess(() => value)
  assert.equal(access.publish, false)
  assert.equal(access.deliver, false)
  const result = await notifyRadar({mode:value, api:deny.send, maintain:true, ledger})
  assert.equal(result.sent, 0)
}
assert.equal(radarAccess(() => { throw Error('unreadable') }).deliver, false)
assert.deepEqual(deny.attempts, [])

// Even a manual dispatch carrying a token must stop before any API or filesystem work.
const child = spawnSync(process.execPath, ['--input-type=module','-e', `
  globalThis.fetch = () => {process.exit(51)}
  globalThis.Notification = class {constructor() {process.exit(52)}}
  await import('./scripts/publish-editorial-radar.mjs')
`], {encoding:'utf8', env:{RADAR_MODE:'active', GITHUB_EVENT_NAME:'workflow_dispatch',
  GH_TOKEN:'dummy', GITHUB_REPOSITORY:'example/test', RUNNER_TEMP:'/dev/null'}})
assert.equal(child.status, 0, child.stderr)
assert.match(child.stdout, /Radar arrêté/)

const candidate = {category:'candidate',silent:false,delivery:'eligible',deliveryKey:'a',version:'1'}
const receipts = Object.freeze({})
assert.throws(() => simulateDelivery([candidate], receipts, deny), /Unexpected/)
assert.deepEqual(deny.attempts, ['a'])
const mock = fakeTransport({strict:false})
assert.deepEqual(simulateDelivery([candidate,candidate],receipts,mock),['a'])
assert.deepEqual(receipts,{})
assert.equal(reserveDelivery(receipts,{...candidate,silent:true}),null)
assert.deepEqual(simulateDelivery([{...candidate,category:'technical'}]),[])
const reserved = reserveDelivery(receipts,candidate)
assert.equal(reserveDelivery(reserved,candidate),null)
assert.deepEqual(simulateDelivery([candidate],reserved,mock),[])
assert.deepEqual(mock.attempts,['a'])
console.log('Radar stopped before any transport or remote publication.')

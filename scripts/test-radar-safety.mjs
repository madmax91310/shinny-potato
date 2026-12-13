import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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

// No ambient credentials, including git credentials. Trap before module evaluation,
// including subprocess-based gh/git, raw sockets and writes. A caught error is not enough.
const workflow = readFileSync(new URL('../.github/workflows/update-editorial-radar.yml', import.meta.url), 'utf8')
assert.doesNotMatch(workflow, /:\s*write\s*$|^  schedule:|github\.token|secrets\./m)
assert.match(workflow, /inputs\.collect == true && false$/m)
assert.equal(workflow.split('  update:\n')[0].match(/run: node scripts\/test-editorial-radar\.mjs/g)?.length, 1)
assert.doesNotMatch(workflow, /run: node scripts\/test-radar-(lot1|safety)\.mjs/)
const trap = `
  import {syncBuiltinESMExports,createRequire} from 'node:module'
  const require=createRequire(import.meta.url)
  const stop = () => process.exit(51)
  globalThis.fetch = stop
  globalThis.Notification = class {constructor() {stop()} static requestPermission=stop}
  for (const [module,methods] of Object.entries({
    http:['get','request'], https:['get','request'], tls:['connect'], http2:['connect'],
    net:['connect','createConnection'], dns:['lookup','resolve'], dgram:['createSocket'],
    child_process:['spawn','spawnSync','execFile','execFileSync','exec','execSync','fork'],
    fs:['writeFile','writeFileSync','appendFile','appendFileSync','createWriteStream','mkdir','mkdirSync','rename','renameSync'],
    'fs/promises':['writeFile','appendFile','mkdir','rename','open']
  })) for(const method of methods) require('node:'+module)[method]=stop
  require('node:net').Socket.prototype.connect=stop
  syncBuiltinESMExports()
`
for (const [event,mode] of [['workflow_dispatch','active'],['workflow_run','resume'],['schedule','replay'],
                            ['push','migration'],['workflow_dispatch','simulation'],['pull_request','']]) {
  const child = spawnSync(process.execPath, ['--input-type=module','-e',
    trap + "await import('./scripts/publish-editorial-radar.mjs')"],
    {encoding:'utf8', timeout:15000, env:{RADAR_MODE:mode, GITHUB_EVENT_NAME:event,
      GITHUB_RUN_ATTEMPT:'2', INPUT_COLLECT:'true', GH_TOKEN:'dummy', GITHUB_REPOSITORY:'example/test', RUNNER_TEMP:'/dev/null'}})
  assert.equal(child.status, 0, child.stderr)
  assert.match(child.stdout, /Radar arrêté/)
}
for (const attempt of ["fetch('https://invalid.invalid')", "require('node:child_process').execFile('git')",
                       "new Notification()", "require('node:fs/promises').writeFile('/dev/null','')"]) {
  const probe = spawnSync(process.execPath, ['--input-type=module','-e',trap+attempt], {env:{}})
  assert.equal(probe.status,51)
}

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

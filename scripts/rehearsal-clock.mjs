// Test process preload only. Never imported by the application or Vite config.
import { readFileSync, existsSync } from 'node:fs'
if (existsSync('.git')) throw Error('Use an isolated rehearsal copy')
const { synthetic, reference } = JSON.parse(readFileSync('.refresh-rehearsal.json'))
if (!synthetic || !Number.isFinite(Date.parse(reference))) throw Error('Invalid rehearsal clock')
process.env.REHEARSAL_UTC = reference
const RealDate = Date
const now = () => RealDate.parse(reference)
globalThis.Date = new Proxy(RealDate, {
  construct: (target, args) => new target(...(args.length ? args : [reference])),
  apply: () => new RealDate(reference).toString(),
  get: (target, key) => key === 'now' ? now : target[key],
})

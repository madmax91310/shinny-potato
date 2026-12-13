import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Check the bytes Vite will actually publish, before an upload can succeed.
const manifest = JSON.parse(readFileSync('dist/data/publication-manifest.json'))
const entries = Object.entries(manifest.files).filter(([path]) => path.startsWith('public/data/'))
assert(entries.length > 0, 'The publication manifest must certify public data files')
for (const [path, expected] of entries) {
  const body = readFileSync(`dist/${path.slice('public/'.length)}`)
  const actual = createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
  assert.equal(actual, expected, `Built public bytes differ from the publication manifest: ${path}`)
}
console.log(`Publication manifest matches all ${entries.length} built public data files.`)

// A legacy artifact has no evidence of runtime suspension. Bind this capability
// to the actual compiled code and observations, also in a mixed code/data lane.
import {readdirSync, writeFileSync} from 'node:fs'
import {checkDatedLevel} from './check-dated-level.mjs'
import equities from '../src/data/global-equities.json' with {type:'json'}
for (const id of [...equities.map(r=>r.id),'etfLU1737652823Nav','etfCH0454664001Nav','nasdaq100']) checkDatedLevel(id)
const scripts = readdirSync('dist/assets',{recursive:true}).filter(p=>p.endsWith('.js')).map(p=>'assets/'+p)
assert(scripts.length)
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const files = Object.fromEntries(['index.html',...scripts].sort().map(p=>[p,hash('dist/'+p)]))
writeFileSync('dist/anniversary-clock.json',JSON.stringify({version:1,files,levels:hash('src/data/anniversary-levels.json')}))

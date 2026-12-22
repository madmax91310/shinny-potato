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
// A closed calendar is historical. Never let a retired live route silently
// acquire the right to publish merely because an old return is still available.
import { ASSETS as performances } from '../src/pages/tweet-midi/data/performanceHistory.js'
import { ASSETS as portfolios } from '../src/data/portfolio-assets.js'
import { CATALOG as duels } from '../src/data/duel-assets.js'
import { ANNUAL_ASSETS } from '../src/pages/performance-rankings/data.js'
import records from '../src/data/automated-etf.json' with {type:'json'}
const isin = 'IE00BZ048462', annualId = 'annual-' + isin
const source = records[isin].performance
const sheets = readdirSync('dist/data/etf-sheets').filter(name=>name.endsWith('.json'))
  .map(name=>'data/etf-sheets/'+name)
  .map(path=>({path,...JSON.parse(readFileSync('dist/'+path))}))
  .filter(row=>row.etf.isin===isin)
assert.equal(sheets.length, 1)
const {path,publication} = sheets[0]
const history = publication.performance
for (const key of ['basis','currency','method','years','yearEvidence','sourceUrl','checkedAt','asOf'])
  assert.deepEqual(history[key],source[key],key)
assert.deepEqual(ANNUAL_ASSETS[annualId].years, source.years)
assert(!history.observations?.length)
assert.deepEqual(history.values, history.calendarYears.map(year=>source.years[year] ?? null))
const historicalOnly = !performances[annualId] &&
  !portfolios.some(a=>a.isin===isin && a.annualManual) &&
  !duels.some(a=>a.isin===isin && a.basis==='fund-nav')
const annual = {isin, historicalOnly, path, digest:hash('dist/'+path), registry:hash('src/data/automated-etf.json')}
writeFileSync('dist/anniversary-clock.json',JSON.stringify({version:1,files,annual,levels:hash('src/data/anniversary-levels.json')}))

const { SHEETS } = await import('../src/data/index-factsheets.js')
const { checkFactsheetLogos } = await import('./check-factsheet-logos.mjs')
console.log(checkFactsheetLogos(SHEETS, 'dist'), 'logos de positions vérifiés dans le build')

await import('./test-russell-logo-rotation.mjs')

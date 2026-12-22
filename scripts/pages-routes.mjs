import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DAILY, REDIRECTS, TWEET_MIDI } from '../src/routes.js'
import { TOOLS } from '../src/tools.js'

const root = process.argv[3] ?? 'dist'
assert(['--write', '--check'].includes(process.argv[2]))
const write = process.argv[2] === '--write'
const html = readFileSync(join(root, 'index.html'))
assert(html.includes('type="module"'), 'Missing Vite entry point')
const paths = [
  ...TOOLS.map(({ to }) => {
    assert(to.startsWith('/'), to)
    return to.slice(1)
  }),
  DAILY,
  TWEET_MIDI,
  ...Object.keys(REDIRECTS).map(path => path.replace(/\/\*$/, '')),
  // Concrete historical link under the retired portfolio wildcard.
  'portefeuilles-ia/competition',
]

assert.equal(new Set(paths).size, paths.length, 'Duplicate Pages route')
for (const path of paths) {
  assert(!path.startsWith('shinny-potato/'), 'Unexpected Pages base: ' + path)
  let directory = root
  for (const segment of path.split('/')) {
    assert(/^[a-z0-9_-]+$/.test(segment), 'Invalid Pages route: ' + path)
    directory = join(directory, segment)
    const stat = lstatSync(directory, { throwIfNoEntry: false })
    if (write && !stat) mkdirSync(directory)
    else assert(stat?.isDirectory(), 'Missing or conflicting directory: ' + directory)
  }
  const file = join(directory, 'index.html')
  if (write) writeFileSync(file, html, { flag: 'wx' })
  else {
    assert(lstatSync(file).isFile(), file)
    assert(readFileSync(file).equals(html), 'Stale Pages entry: ' + file)
  }
}
console.log('Pages routes including home:', paths.length + 1)

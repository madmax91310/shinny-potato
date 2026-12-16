// Check the serialized Vite modules too: Node and the browser load different code.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { years, rows, START_YEAR } from './world-expectations.mjs'

const dir = new URL('../dist/assets/', import.meta.url)
async function chunk(kind) {
  const files = readdirSync(dir).filter(name=>name.startsWith('selected-annual-'+kind+'-') && name.endsWith('.js'))
  assert.equal(files.length,1)
  const module = await import(new URL(files[0],dir))
  assert.equal(Object.keys(module).length,1)
  return Object.values(module)[0]
}
const bounds = await chunk('bounds')
const returns = (await chunk('returns')).msciWorld
assert.equal(bounds.latestYear,new Date().getUTCFullYear())
assert.deepEqual(bounds.years.msciWorld.filter(y=>y>=START_YEAR),years)
assert.deepEqual(Object.keys(returns).map(Number).filter(y=>y>=START_YEAR),years)
years.forEach((y,i)=>{
  const row=returns[y]
  assert.equal(row.year,y)
  assert.equal(row.startDate,`${y-1}-12`)
  assert.equal(row.endDate,`${y}-12`)
  assert(Math.abs(row.pct-rows.USD[i])<1e-10)
})
console.log('Vite annual bounds and USD returns match the independent evidence')

#!/usr/bin/env node
// Refresh rehearsal: simulates future routine collections in a throwaway checkout,
// so that a check frozen on today's data is caught before the real data arrives.
// Appends synthetic month-end closes (+0.5 %/month) to every automated monthly series,
// with their proof rows and collection date, and the matching ECB monthly rates
// unless the scenario simulates an ECB outage. Never run it on a branch you commit.
//
// Usage: node scripts/simulate-refresh.mjs --scenario next-month|ecb-outage|year-rollover [--repo <dir>]
//        node scripts/simulate-refresh.mjs --until YYYY-MM [--fx] [--repo <dir>]
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const nextMonth = ym => { let [y, m] = ym.split('-').map(Number); m++; if (m > 12) { m = 1; y++ } return `${y}-${String(m).padStart(2, '0')}` }
export const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}` }

function lastWeekday(ym) {
  const day = new Date(monthEnd(ym))
  while ([0,6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate()-1)
  return day.toISOString().slice(0,10)
}

export function scenarioTarget(scenario, latest) {
  if (scenario === 'next-month') return { until: nextMonth(latest), fx: true }
  if (scenario === 'ecb-outage') return { until: nextMonth(latest), fx: false }
  const year = Number(latest.slice(0, 4)) - Number(latest.endsWith('-01'))
  if (scenario === 'year-rollover') return { until: `${year}-12`, fx: true }
  if (['future-data','delayed-world','catch-up'].includes(scenario)) return { until: `${year+1}-01`, fx: true }
  throw new Error(`Unknown scenario: ${scenario}`)
}

export function simulate(repo, until, withFx, scenario = 'custom') {
  const file = rel => path.join(repo, rel)
  const read = rel => JSON.parse(readFileSync(file(rel), 'utf8'))
  const write = (rel, data) => writeFileSync(file(rel), JSON.stringify(data, null, 2) + '\n')
  const checkedAt = `${nextMonth(until)}-03`
  for (let dir = realpathSync(repo); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (existsSync(path.join(dir,'.git'))) throw Error('Use a disposable copy outside Git')
  }
  const year = Number(until.slice(0,4)) - Number(until.endsWith('-01'))
  const baseline = existsSync(file('.refresh-rehearsal.json')) ? read('.refresh-rehearsal.json').baseline :
    Object.values(read('src/data/automated-monthly.json')).map(r=>r.checkedAt).filter(Boolean).sort().at(-1)
  const reference = scenario === 'future-data' ? `${year}-12-31T23:59:59Z`
    : ['next-month','ecb-outage'].includes(scenario) ? `${baseline}T12:00:00Z` : `${checkedAt}T12:00:00Z`
  const marker = { synthetic:true, scenario, until, checkedAt, reference, baseline }
  write('.refresh-rehearsal.json', marker)
  // The two fixed NAV currency controls are rechecked, never extended.
  // Leave all other calendars untouched so expiry still exercises refusals.
  const fundsFile = 'src/data/automated-etf.json'
  if (scenario !== 'custom') {
    const funds = read(fundsFile)
    marker.syntheticRechecks = ['LU2196470426','GB00B15KXQ89']
    for (const isin of marker.syntheticRechecks) {
      funds[isin].performance.checkedAt = reference.slice(0,10)
    }
    write(fundsFile, funds)
  }
  const families = [
    ['src/data/automated-monthly.json','scripts/source-snapshots/monthly-automated.json'],
    ['src/data/automated-etf-monthly.json','scripts/source-snapshots/monthly-automated.json'],
    ['src/data/non-bond-monthly-records.json','scripts/source-snapshots/non-bond-monthly-active.json'],
    ['src/data/ranking-histories.json','scripts/source-snapshots/ranking-histories.json'],
    ['src/data/bitcoin-yahoo-monthly.json',null],
    ['src/data/worldbank-gold-monthly.json',null],
  ]
  let added=0
  const coverage={}
  for(const [source,proofFile] of families) {
    const data=read(source),single=Array.isArray(data.points),records=single?{single:data}:data
    const evidence=proofFile?read(proofFile):{}
    let count=0
    for(const [id,record] of Object.entries(records)) {
      if(!record.points?.length)continue
      if (scenario === 'delayed-world' && id === 'msciWorld') {
        record.points = record.points.filter(([month])=>month < `${year}-12`)
        record.periodEnd = record.points.at(-1)[0]
        const proof = evidence[id]
        proof.proofRows = proof.proofRows.filter(row=>row.date.slice(0,7)<=record.periodEnd)
        proof.periodEnd = record.periodEnd
        continue
      }
      const proof=evidence[id],proofRows=proof?.proofRows??proof?.rows
      if(proofFile&&!proofRows?.length)throw new Error(`Rehearsal proof missing: ${source}:${id}`)
      const digits=record.precision??2
      let [ym,value]=record.points.at(-1)
      let raw=record.anniversaryPoints?.at(-1)?.[1]
      while(ym<until) {
        ym=nextMonth(ym);value*=1.005
        const price=Math.round(value*10**digits)/10**digits
        record.points.push([ym,price])
        if(Number.isFinite(raw)) {raw*=1.005;record.anniversaryPoints.push([ym,Math.round(raw*10**digits)/10**digits])}
        if(proof) {
          const template=proofRows.at(-1),row={...template,date:lastWeekday(ym),value:price}
          for(const key of ['close','monthlyClose','monthlyValue'])if(key in template)row[key]=template[key]*1.005
          proofRows.push(row)
        }
        added++
      }
      record.periodEnd=ym;record.checkedAt=checkedAt
      if(proof) {proof.periodEnd=ym;proof.checkedAt=checkedAt}
      count++
    }
    coverage[source]=count
    write(source,data)
    if(proofFile)write(proofFile,evidence)
  }
  write('.refresh-rehearsal.json',{...marker,coverage})
  let fxAdded = 0
  if (withFx) {
    const fx = read('src/data/monthly-fx.json')
    let last = Object.keys(fx.months).sort().at(-1)
    while (last < until) {
      const previous = fx.months[last]
      last = nextMonth(last)
      fx.months[last] = { ...previous, asOf: lastWeekday(last), rates: { ...previous.rates, USD: previous.rates.USD * 1.01 } }
      fxAdded++
    }
    fx.checkedAt = checkedAt
    write('src/data/monthly-fx.json', fx)
  }
  return { added, fxAdded, checkedAt, coverage }
}

export function latestMonth(repo) {
  const records = JSON.parse(readFileSync(path.join(repo, 'src/data/automated-monthly.json'), 'utf8'))
  return Object.values(records).map(r => r.points?.at(-1)?.[0]).filter(Boolean).sort().at(-1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
  const repo = option('--repo') ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const scenario = option('--scenario')
  const target = scenario ? scenarioTarget(scenario, latestMonth(repo)) : { until: option('--until'), fx: args.includes('--fx') }
  if (!/^\d{4}-\d{2}$/.test(target.until ?? '')) throw new Error('Missing --scenario or --until YYYY-MM')
  const result = simulate(repo, target.until, target.fx, scenario)
  console.log('SYNTHETIC — never publish. UTC:', JSON.parse(readFileSync(path.join(repo,'.refresh-rehearsal.json'))).reference)
  console.log(`${scenario ?? 'custom'}: ${result.added} monthly closes and ${result.fxAdded} ECB months added up to ${target.until} (collected ${result.checkedAt}).`)
}

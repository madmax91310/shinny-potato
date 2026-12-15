import {activeIds,rotation} from './guidePlan.js'
import { matchesReference } from './versions.js'
import { contentValidity } from './validity.js'
import { isInCooldown } from './lib.js'

export {activeIds, thursday} from './guidePlan.js'
const day = 86400000
const iso = time => new Date(time).toISOString().slice(0,10)
const date = value => /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && iso(Date.parse(value)) === value

export async function readChecks() {
  const response = await fetch(import.meta.env.BASE_URL+'data/etf-guide-review.json', {
    cache:'no-store', signal:AbortSignal.timeout(8000),
  })
  if (!response.ok) throw Error('Contrôles inaccessibles')
  return response.json()
}

export async function attachCheck(tweet, report, today) {
  if (!activeIds.includes(tweet.id)) return tweet
  const stop = reason => ({...tweet, guideCheck:{blocked:true, reason}})
  const row = report?.guides?.[tweet.id.slice(10)]
  if (row?.blocked) return stop(row.reason)
  if (!date(report?.run) || report.run > today || !date(row?.checkedAt) || row.checkedAt > report.run ||
      !date(row.expires) || row.expires > iso(Date.parse(row.checkedAt)+30*day) || !Array.isArray(row.sources) ||
      !await matchesReference(tweet.text, row.hash)) return stop('Version ou contrôle à vérifier')
  if (tweet.id === 'etf-guide:replication' && !['40','41','61'].every(k => row.sources.includes(k))) return stop('Justificatifs PEA absents')
  if (row.sources.includes('20') &&
      !['60','62'].every(k=>row.sources.includes(k))) return stop('Contrôles réglementaires absents')
  const sources = row.sources.map(key => report.proofs?.[key])
  if (sources.some((s,i) => !s || !date(s.checkedAt) || s.checkedAt < row.checkedAt || s.checkedAt > report.run ||
      (['40','41'].includes(row.sources[i]) && (s.isin !== 'IE0002XZSHO1' || !s.pea || s.terPct !== row.terPct ||
        !date(s.asOf) || s.asOf > s.checkedAt || row.expires > iso(Date.parse(s.asOf)+30*day))) ||
      !/^[a-f0-9]{64}$/.test(s.sha256) || report.issues?.[row.sources[i]]?.issue === 'revue') ||
      tweet.sources.some(s => !sources.some(p => p.url === s.url))) return stop('Preuve du guide incomplète')
  return {...tweet, guideCheck:row, sources:tweet.sources.map(s=>({...s,checkedAt:row.checkedAt}))}
}

export async function checkedBank(rows, today, previous) {
  try {
    const report = await readChecks()
    if (previous?.report?.run > report.run) throw Error('Rapport antérieur')
    return {report, rows:await Promise.all(rows.map(t=>attachCheck(t,report,today)))}
  } catch {
    return {report:previous?.report, rows:previous?.rows ?? rows.map(t=>activeIds.includes(t.id)
      ? {...t,guideCheck:{blocked:true,reason:'Contrôle indisponible'}} : t), offline:true}
  }
}

export function selection(rows, dates, drafts, when) {
  const index = new Map(rows.map(t=>[t.id,t]))
  const pick = rotation(when,(id,cycle) => {
    const used = dates[id] >= cycle || isInCooldown(dates[id],when)
    const t = index.get(id)
    return t?.guideCheck && !used && t.category === 'Guide ETF' && !t.recovered &&
      (drafts[id]?.text === undefined || drafts[id].text === t.text) && contentValidity(t,drafts[id],when).ready
  },dates)
  return {...pick,title:index.get(pick.selected)?.title}
}

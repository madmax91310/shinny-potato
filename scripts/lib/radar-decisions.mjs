import {createHash} from 'node:crypto'
import {classifySignal,semanticValue} from '../../src/lib/radar-output.js'

export const RULES = 'radar-lot1.2'
const hash = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32)
const instant = date => Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null
const dateKey = date => /^\d{4}-\d\d-\d\d$/.test(date) ? date : instant(date)
const day = 86400000

export function compareDates(a,b) {
  const x = Date.parse(a), y = Date.parse(b)
  if (Number.isFinite(x) && Number.isFinite(y)) return x-y
  return a < b ? -1 : a > b ? 1 : 0
}

export function documentKey(url) {
  try {
    const u = new URL(url)
    u.hash = ''
    for (const k of [...u.searchParams.keys()]) if (/^(utm_.+|fbclid|gclid|ref)$/i.test(k)) u.searchParams.delete(k)
    u.searchParams.sort()
    return u.href.replace(/\/$/,'')
  } catch { return url ?? null }
}

export function sourceOf(row) {
  if (row.sourceId) return row.sourceId
  try { return new URL(row.sourceUrl).hostname } catch { return null }
}

export function collectionProblem(row) {
  if (!row) return 'missing'
  if (row.incident) return row.incident
  if (row.httpStatus >= 400) return 'http-' + row.httpStatus
  if (row.complete === false || row.readable === false || row.extraction?.status === 'partial') return 'incomplete'
  if (row.value == null || typeof row.value === 'string' && !row.value.trim() ||
      typeof row.value === 'object' && !Object.keys(row.value).length) return 'empty'
  return null
}

// Scope a baseline to one producer, actor and schema, not the entire family.
// The last complete catalogue is optional: partial lists never prove a removal.
export function beginCollection(state, previous, rows, errors, now, {resume, migration, completeSources = []}) {
  const prior = previous?.radarJournal
  if (prior && prior.schema !== 1) throw Error('Unsupported Radar journal. Preserve the previous state.')
  const journal = state.radarJournal ??= {schema:1, sources:{}, topics:{}}
  const silent = new Map(), catalogues = new Map(), failed = new Set()
  const at = now.toISOString()
  const interrupted = previous && (+now - Date.parse(previous.lastCheckedAt) > 2*day)
  for (const error of errors) {
    if (error.sourceId) failed.add(error.sourceId)
  }
  // Retire pending versions on resume without inventing a delivery receipt.
  for (const event of state.events) {
    const record = event.radarDecision
    if (!record || record.silent) continue
    if (migration || resume || interrupted || failed.has(record.sourceId)) {
      record.silent = true
      record.exclusion = migration ? 'migration' : 'recovery'
      record.delivery = 'blocked'
    }
  }
  for (const entry of Object.values(journal.sources)) {
    if (failed.has(entry.id)) entry.interrupted = true
  }
  for (const row of rows) {
    const id = sourceOf(row)
    const key = hash(id,row.actorId ?? row.fact?.actor ?? row.family)
    const old = prior?.sources[key]
    const schema = hash(row.parserVersion,row.schemaVersion)
    const product = hash(row.entity,row.scope)
    const source = journal.sources[key] ??= {id,firstSeenAt:at}
    let reason
    if (migration || previous && !prior) reason = 'migration'
    else if (resume || interrupted || old?.interrupted || failed.has(id)) reason = 'recovery'
    else if (row.parserMigration || old && old.schema !== schema) reason = 'parser-baseline'
    else if (!old && !(row.changeEvidence?.beforeCheckedAt && Date.parse(row.changeEvidence.beforeCheckedAt) < Date.parse(row.checkedAt))) reason = 'source-baseline'
    else if (old?.catalogue && !old.catalogue[product] && !row.announcementEvidence && !row.fact?.operationId) reason = 'catalogue-baseline'
    if (reason) silent.set(row,reason)
    if (failed.has(id)) continue
    Object.assign(source,{schema,lastVerifiedAt:at,interrupted:false})
    if (completeSources.includes(id)) {
      if (!catalogues.has(key)) catalogues.set(key,{})
      catalogues.get(key)[product] = true
    }
  }
  for (const [key,catalogue] of catalogues) journal.sources[key].catalogue = catalogue
  return silent
}

// The fact contract is optional. Different languages and publishers can describe
// one operation only when the entity, product, audience and action are established.
function identity(e) {
  const f = e.fact
  const document = documentKey(e.publicationId || e.sourceUrl)
  const structured = f?.actor && f.product && f.action && f.territory
  const publication = e.field === 'announcement' || e.publicationId
  const topic = structured
    ? ['fact',f.actor,f.territory,f.product,f.audience ?? null,f.action,f.operationId ?? null]
    : publication
      ? ['publication',e.family,e.dossierKey ?? e.eventKey ?? document,e.referencePeriod ?? null]
      : ['measure',e.family,e.entity,e.scope,e.field,e.unit]
  const subjectId = hash(topic)
  const stage = f?.stage ?? e.announcementEvidence?.stage ?? null
  const eventId = hash(subjectId,stage)
  // Publisher wording is not a version. Never infer a translation from a title.
  const value = structured ? f.value : publication && !e.changeEvidence && !e.correctionOf
    ? e.products?.map(p => p.isin).filter(Boolean).sort() ?? null : e.after
  const effect = dateKey(e.effectiveAt)
  const version = hash(eventId,e.field === 'filing' ? e.period : null,semanticValue(value),effect,f?.revision ?? null,
    f?.denied === true,f?.frenchImpact === true,Boolean(e.correctionOf))
  const valueKey = value == null ? null : hash(semanticValue(value))
  return {subjectId,eventId,version,stage,effect,valueKey}
}

export function decide(topics, event, now, baseline = null) {
  const at = now.toISOString()
  const {subjectId,eventId,version:signature,stage,effect,valueKey} = identity(event)
  const sourceId = sourceOf(event)
  const document = documentKey(event.sourceUrl)
  const observationId = hash(sourceId,document,event.entity,event.field,event.scope)
  let {category,reason} = classifySignal(event)
  // Re-evaluate the held transition even when the observed value no longer moves.
  const known = topics[subjectId]
  const pending = known?.pending
  const previous = known?.versions[known.current]
  if (reason === 'same-content' && pending?.signature === signature && (event.confirmedAt || event.evidenceLevel === 'official')) {
    category = 'candidate'
    reason = pending.reason
  }
  if (reason === 'same-content' && previous?.signature === signature && previous.category === 'candidate' &&
      !previous.official && event.evidenceLevel === 'official') {
    category = 'candidate'
    reason = previous.reason
  }
  const original = dateKey(event.originalPublishedAt || event.publishedAt)
  // A failure is not a new version, and cannot consume the next valid proof.
  if (category === 'incident') return {rules:RULES,signalId:event.id,sourceId,observationId,eventId,subjectId,
    category,reason,exclusion:reason,duplicate:'not-applicable',lastVerifiedAt:at,silent:true,delivery:'blocked'}
  const topic = topics[subjectId] ??= {firstSeenAt:at,originalPublishedAt:original,versions:{},proofs:[]}
  if (original && (!topic.originalPublishedAt || Date.parse(original)<Date.parse(topic.originalPublishedAt))) topic.originalPublishedAt = original
  // The signature describes content. An occurrence needs independent chronology.
  // Never use checkedAt or period as proof (period can be a collection date).
  const current = previous
  const sameContent = current && (current.signature ?? topic.current) === signature
  const official = event.evidenceLevel === 'official' && /^https:\/\//.test(document)
  const publishedAt = dateKey(event.correctionPublishedAt || event.publishedAt)
  const confirmedAt = dateKey(event.confirmedAt) ?? (official ? publishedAt : null)
  const previousDate = current?.confirmedAt ?? current?.publishedAt ?? current?.firstSeenAt
  const later = Date.parse(confirmedAt) > Date.parse(previousDate) && Date.parse(confirmedAt) <= +now
  const newerEffect = current?.effect && Date.parse(effect) > Date.parse(current.effect)
  const archived = baseline || event.backfill || event.migratedEditorial || event.parserMigration
  const eligible = category === 'candidate' && !archived
  const proofUpgrade = eligible && sameContent && official && !current.official &&
    confirmedAt && Date.parse(confirmedAt) >= Date.parse(previousDate) && Date.parse(confirmedAt) <= +now
  if (!current && event.before != null) topic.initialValue = hash(semanticValue(event.before))
  const priorValue = current && !event.fact?.denied && !event.correctionOf && current.eventId === eventId && valueKey && valueKey !== current.valueKey &&
    (topic.initialValue === valueKey || Object.values(topic.versions).some(v=>v.valueKey === valueKey))
  const oldSignature = !sameContent && (topic.versions[signature] ||
    Object.values(topic.versions).some(v=>v.signature === signature))
  const returning = category === 'candidate' && (priorValue || oldSignature)
  const stale = current && Date.parse(publishedAt) < Date.parse(current.publishedAt)
  const restored = returning && eligible && !stale && (later || official && newerEffect && Date.parse(confirmedAt) <= +now && Date.parse(confirmedAt) >= Date.parse(previousDate))
  const hold = returning && !restored
  let version = sameContent ? topic.current : signature
  if (proofUpgrade || restored) version = hash(signature,topic.current,confirmedAt,effect)
  if (hold) topic.pending = {signature,reason}
  else if (category === 'candidate' && !sameContent) delete topic.pending
  const existing = topic.versions[version]
  const substantive = !existing && Boolean(current) && !hold
  const duplicate = hold ? 'older-version' : existing ? (version === topic.current ? 'duplicate' : 'older-version') : 'distinct'
  const proof = {sourceId,document,version,signalId:event.id,observedAt:at,publishedAt,confirmedAt,
    effectiveAt:effect,stage,evidenceLevel:event.evidenceLevel ?? null,
    hash:event.documentHash ?? event.evidence?.sourceHash ?? event.sourceHash ?? null}
  const newProof = !topic.proofs.some(p => p.sourceId===sourceId && p.document===document && p.version===version && p.hash===proof.hash && p.confirmedAt===confirmedAt && p.evidenceLevel===proof.evidenceLevel)
  if (newProof) topic.proofs.push(proof)
  topic.lastVerifiedAt = at
  topic.latestSourceId = sourceId
  if (!existing && !hold) {
    topic.versions[version] = {firstSeenAt:at,signalId:event.id,eventId,category,reason,signature,valueKey,official,confirmedAt,publishedAt,effect}
    topic.current = version
    if (substantive || event.before != null) topic.changedAt = at
  }
  const published = (proofUpgrade || restored ? confirmedAt : null) ?? (substantive ? publishedAt : original)
  const age = +now - Date.parse(published)
  const exclusion = category !== 'candidate' ? reason
    : duplicate !== 'distinct' ? duplicate
    : baseline || (event.migratedEditorial || event.parserMigration ? 'migration'
      : event.backfill ? 'backfill'
      : age > 7*day ? 'old-publication'
      : age < 0 ? 'future-publication'
      : null)
  return {
    rules:RULES,signalId:event.id,sourceId,observationId,eventId,subjectId,version,stage,
    transition:hold ? 'verify-return' : proofUpgrade ? 'official-confirmation' : restored ? 'confirmed-return'
      : duplicate !== 'distinct' ? duplicate : event.fact?.denied ? 'denial' : event.correctionOf ? 'correction'
      : substantive ? 'revision' : 'initial',
    confirmedAt, publishedAt, newProof,
    type:event.fact?.action ?? event.field,category,reason,exclusion,duplicate,
    before:event.before ?? null,after:event.after ?? null,originalPublishedAt:topic.originalPublishedAt,
    effectiveAt:effect,firstSeenAt:topic.firstSeenAt,lastVerifiedAt:at,changedAt:topic.changedAt ?? null,
    financialUrgency:event.fact?.financialUrgency ?? null,editorialUrgency:event.fact?.editorialUrgency ?? null,
    silent:Boolean(exclusion),delivery:exclusion ? 'blocked' : 'awaiting-qualification',
    deliveryKey:hash(subjectId,version)
  }
}

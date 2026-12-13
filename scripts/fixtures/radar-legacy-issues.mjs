// Historical protocol exercised exclusively against the existing in-memory test doubles.
import {createHash} from 'node:crypto'
import {groupSignals, editorialAssessment, publicationKey} from '../../src/lib/radar-editorial.js'
import {parisClock} from '../lib/radar-schedule.mjs'
import {historicalPlan as planNotifications, historicalPending as pendingNotifications, historicalRecent as recentSignals, trackerBody, correctReplicationNotification,
  TRACKER_MARKER, isBotIssue, signals, batches} from '../lib/radar-notifications.mjs'

export async function notifyRadar({ events, archiveEvents = events, ledger, api, repo, assignee = 'madmax91310', evidenceRevision = 'radar-data', now = new Date(), maintain = false, mode = 'all' }) {
  if (!/^(?:[a-f0-9]{40}|radar-data)$/.test(evidenceRevision)) throw new Error('Révision de preuve invalide.')
  mode=mode==='all'?'digest':mode
  const allEvents = events
  const plan = planNotifications(events, ledger, now, mode)
  if (plan) events = plan.events
  const pending = pendingNotifications(events, ledger)
  if (!pending.length && !maintain) return { ledger, issues: [], sent: 0, recovered: 0 }
  const receipts = new Set()
  const pendingIds = new Set(pending.map(event => event.id))
  const unassignedReceipts = new Set()
  const legacy = []
  let tracker = null
  for (let page = 1; ; page++) {
    const issues = await api(`issues?state=all&creator=github-actions%5Bbot%5D&per_page=100&page=${page}`)
    for (const issue of issues) {
      if (!isBotIssue(issue)) continue
      const body = issue.body ?? ''
      if (body.includes(TRACKER_MARKER)) { if (!tracker || issue.number > tracker.number) tracker = issue; continue }
      let receipt = false
      for (const match of body.matchAll(/<!-- editorial-radar-event:([a-f0-9]{24}) -->/g)) {
        receipt = true
        receipts.add(match[1])
        if (pendingIds.has(match[1]) && !issue.assignees?.some(user => user.login.toLowerCase() === assignee.toLowerCase())) unassignedReceipts.add(issue.number)
      }
      if (receipt && issue.state === 'open') legacy.push(issue)
    }
    if (issues.length < 100) break
  }
  if (tracker) {
    if (!tracker.assignees?.some(user => user.login.toLowerCase() === assignee.toLowerCase())) unassignedReceipts.add(tracker.number)
    for (const match of (tracker.body ?? '').split('<!-- Accusés de notification -->')[1]?.matchAll(/<!-- editorial-radar-event:([a-f0-9]{24}) -->/g) ?? []) receipts.add(match[1])
    for (let page = 1; ; page++) {
      const comments = await api(`issues/${tracker.number}/comments?per_page=100&page=${page}`)
      for (const comment of comments) {
        if (comment.user?.login !== 'github-actions[bot]') continue
        const corrected = correctReplicationNotification(comment.body ?? '', archiveEvents)
        if (corrected !== (comment.body ?? '')) await api(`issues/comments/${comment.id}`, 'PATCH', { body: corrected })
        for (const match of (comment.body ?? '').matchAll(/<!-- editorial-radar-event:([a-f0-9]{24}) -->/g)) receipts.add(match[1])
      }
      if (comments.length < 100) break
    }
  }
  const unsent = pending.filter(event => !receipts.has(event.id))
  const recent = recentSignals(mode === 'all' ? events : allEvents.filter(event => { const a = editorialAssessment(event,+now); return a.reliability.usable && a.state === 'ready' }), now)
  // Render every body before any side effect to reject invalid content early.
  const header = `@${assignee}, ${mode === 'major' ? 'événement majeur' : mode === 'digest' ? 'récap quotidien des meilleurs nouveaux sujets' : 'de nouveaux signaux sourcés ont été validés par le radar éditorial'}.\n`
  const comments = batches(unsent, repo, evidenceRevision, header, now)
  const acknowledged = [...new Set([...ledger.acknowledged, ...pending.map(event => event.id)])]
  const body = trackerBody({ recent, receipts: new Set([...receipts, ...ledger.acknowledged]), repo, revision: evidenceRevision, now })
  const state = recent.length ? 'open' : 'closed'
  const title = recent.length ? `Radar éditorial : ${signals(recent.length)} récent${recent.length > 1 ? 's' : ''} à traiter` : 'Radar éditorial : aucun signal récent'
  const issues = []
  if (!tracker && !recent.length && !unsent.length) return { ledger, issues, sent: 0, recovered: pending.length }
  if (comments.length || unassignedReceipts.size || !tracker) {
    const repository = await api('')
    if (!repository.has_issues) throw new Error('Les issues GitHub doivent être activées pour notifier le radar.')
    await api(`assignees/${assignee}`)
    // GET /assignees/{login} returns 204. api must accept empty responses.
  }
  for (const number of unassignedReceipts) {
    const issue = await api(`issues/${number}/assignees`, 'POST', { assignees: [assignee] })
    if (!issue.assignees?.some(user => user.login.toLowerCase() === assignee.toLowerCase())) throw new Error(`Attribution de l’issue #${number} refusée.`)
  }
  if (!tracker) {
    tracker = await api('issues', 'POST', { title, body, assignees: [assignee] })
    if (!tracker.assignees?.some(user => user.login.toLowerCase() === assignee.toLowerCase())) throw new Error(`Issue #${tracker.number} créée sans attribution à ${assignee}.`)
  } else if (tracker.body !== body || tracker.title !== title || tracker.state !== state) {
    await api(`issues/${tracker.number}`, 'PATCH', { title, body, state })
  }
  issues.push(tracker.html_url)
  for (const batch of comments) {
    const digest = createHash('sha256').update(batch.events.map(event => event.id).sort().join(':')).digest('hex').slice(0, 12)
    await api(`issues/${tracker.number}/comments`, 'POST', { body: `${batch.body}\n<!-- radar-batch:${digest} -->\n` })
  }
  // Only successful comments/legacy receipts acknowledge delivery. A crash here
  // is recovered from the bot comments before the next POST.
  const deliveredBody = trackerBody({ recent, receipts: new Set([...receipts, ...acknowledged]), repo, revision: evidenceRevision, now })
  if (deliveredBody !== body) await api(`issues/${tracker.number}`, 'PATCH', { body: deliveredBody })
  // Earlier one-issue-per-batch notifications stay readable as receipts; once
  // their signals are acknowledged they are closed in favour of the tracked issue.
  for (const issue of legacy) {
    await api(`issues/${issue.number}/comments`, 'POST', { body: `Signaux regroupés dans l’issue suivie #${tracker.number} ; cette issue est fermée automatiquement.` })
    await api(`issues/${issue.number}`, 'PATCH', { state: 'closed' })
  }
  return { ledger: { ...ledger, acknowledged, ...(mode !== 'all' ? { acknowledgedPublications: [...new Set([...(ledger.acknowledgedPublications ?? []), ...pending.map(publicationKey)])] } : {}), ...(mode === 'major' && unsent.length ? { majorDay: parisClock(now).date, majorGroups: (ledger.majorDay === parisClock(now).date ? ledger.majorGroups ?? 0 : 0)+groupSignals(unsent,+now).length } : {}), ...(mode === 'digest' ? { lastDigest: parisClock(now).date } : {}), delivery: { checkedAt: now.toISOString(), mode, sent: unsent.length, pending: plan?.pending ?? 0 } }, issues, sent: unsent.length, recovered: pending.length - unsent.length, closedLegacy: legacy.length }
}

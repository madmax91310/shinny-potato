"""Bounded fresh-master dispatches; never replay an obsolete workflow snapshot."""
from automation_status_storage import encode_status, scope_key, restore_results
from automation_status_git import write_status
import copy
import datetime as dt
import base64
import json
import re
from pathlib import Path

UTC = dt.timezone.utc
DELAYS = (900, 3600, 14400)
WINDOW = 86400
MAX_DISPATCHES = 2
# Only unattended, input-free collectors. Never onboarding, rehearsals or deployment.
EXCLUDED = {'onboard-assets.yml', 'rehearse-refresh.yml', 'deploy-pages.yml'}
TRANSIENT = re.compile(r'timed?\s*out|timeout|temporar|connection|incomplete.?read|remote.*changed|HTTP(?: Error)?[ :]+(?:408|429|500|502|503|504)\b', re.I)
REVIEW = re.compile(r'conflict|contradic|mismatch|do not reconcile|qualification|wrong.*identity|Suspicious|differs|clause officielle', re.I)


def stamp(value):
    try:
        parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
        return parsed.astimezone(UTC) if parsed.tzinfo else None
    except (AttributeError, TypeError, ValueError):
        return None


def transient_failures(row):
    # The monitor retains unresolved incidents from earlier runs. A new success
    # must not spend the retry budget again on one of those historical errors.
    for key, failure in row.get('dataFailures', {}).items():
        if failure.get('runUrl') and row.get('runUrl') and failure['runUrl'] != row['runUrl']:
            continue
        cause = str(failure.get('cause', ''))
        if TRANSIENT.search(cause) and not REVIEW.search(cause):
            yield key


def exposure_scope(row):
    config = json.loads(Path(__file__).with_name('exposure-etf-expansion.json').read_text())
    known = {item['isin'] for item in config['instruments']}
    ids = set()
    for key in transient_failures(row):
        match = re.fullmatch(r'etf-exposure-expansion-([A-Z]{2}[A-Z0-9]{9}[0-9])', key)
        if not match or match[1] not in known:
            return None
        ids.add(match[1])
    if ids:
        return {'inputs': {'isins': ','.join(sorted(ids))}, 'count': len(ids)}


def recovery_reason(row, config, now):
    if config.get('automatic') is False:
        return None
    completed = stamp(row.get('completedAt'))
    if completed and completed > now:
        return None
    failures = row.get('failures', [])
    # A refused recording includes the concurrent-master guard and push transport.
    # A new dispatch re-collects AND revalidates; it does not rebase old output.
    if row.get('recordingStatus') == 'failure' and any(f.get('step') == 'Commit validated observations' for f in failures):
        return 'recording-failed'
    if any(True for _ in transient_failures(row)):
        return 'transient-source'
    if row.get('status') == 'failure' and any(TRANSIENT.search(str(f)) and not REVIEW.search(str(f)) for f in failures):
        return 'transient-run'
    if completed and (now - completed).total_seconds() > config['maxAgeHours'] * 3600:
        return 'silent-collector'
    # No automatic first-ever runs: on-demand/inactive configuration stays explicit.
    return None


def monthly_recording_scope(state, row, reason):
    """Reuse an explicit parent selection, never reconstruct it from successes.

    This only supplies acquisition inputs to a NEW run on master. It neither
    qualifies the old report nor changes any financial/publication guard.
    Unknown historical scopes keep the existing ordinary recovery behaviour.
    """
    if reason != 'recording-failed' or state.get('reportScopeSchemaVersion', 1) != 1:
        return None
    scopes = {}
    history = row.get('reportEvidenceHistory', [])
    registry = state.get('reportScopes', {})
    if not isinstance(history, list) or not isinstance(registry, dict):
        return None
    for raw in history:
        if (not isinstance(raw, dict) or raw.get('file') != 'monthly-observation.json'
                or raw.get('schema') != 'series' or raw.get('scopeExplicit') is not True
                or raw.get('runId') != row.get('runId')
                or raw.get('attempt', 1) != row.get('attempt', 1)
                or not re.fullmatch(r'[a-f0-9]{64}', str(raw.get('sha256', '')))):
            continue
        try:
            entry = restore_results(raw)
        except (ValueError, TypeError):
            continue
        todo = [entry]
        while todo:
            proof = todo.pop()
            if isinstance(proof, list):
                todo.extend(proof)
                continue
            if not isinstance(proof, dict):
                continue
            todo.extend(v for v in proof.values() if isinstance(v, (dict, list)))
            if (proof.get('file') != raw['file'] or proof.get('sha256') != raw['sha256']
                    or proof.get('scopeExplicit') is not True):
                continue
            scope = proof.get('scope')
            ref = proof.get('scopeRef')
            if ref:
                if not isinstance(ref, str):
                    return None
                scope = registry.get(ref)
                if not isinstance(scope, dict) or scope_key(scope) != ref:
                    return None
            if not isinstance(scope, dict):
                continue
            ids, requested = scope.get('expectedIds'), scope.get('requestedIds')
            if (not isinstance(ids, list) or not isinstance(requested, list)
                    or any(not isinstance(v, str) or not re.fullmatch(r'[A-Za-z0-9_.:-]+', v) for v in ids + requested)
                    or len(set(ids)) != len(ids) or len(set(requested)) != len(requested)
                    or not set(requested) <= set(ids) or len(','.join(requested)) > 50000):
                return None
            if requested:
                inputs = {'series': ','.join(requested)}
            elif scope.get('selection') == 'failed-or-missing':
                # A deliberately empty retry selection must not become a full
                # universe run. Re-evaluate current needs on fresh master.
                inputs = {'retry_failed': True}
            else:
                return None  # No inferred justification for an empty old scope.
            scopes[(scope_key(scope), raw['sha256'])] = {'inputs': inputs,
                                       'file': raw['file'], 'reportSha256': raw['sha256'],
                                       'scopeSha256': scope_key(scope), 'expectedIdsCount': len(ids),
                                       'requestedIdsCount': len(requested),
                                       'sourceRunId': raw['runId'], 'sourceAttempt': raw.get('attempt', 1),
                                       'oldReportQualificationUnchanged': True}
    return next(iter(scopes.values())) if len(scopes) == 1 else None


def plan_recovery(state, registry, now, active_runs):
    """Reserve before POST so crashes cannot dispatch twice on the next monitor tick.

    Rolling per-workflow budget survives changing incidents and run IDs. A running
    collector or a newer run not yet observed by monitoring prevents duplication.
    """
    ledger = copy.deepcopy(state.get('recovery', {}))
    plans = []
    for workflow, config in registry.items():
        if workflow in EXCLUDED or config.get('publishes') is False:
            continue
        row = state.get('workflows', {}).get(workflow, {})
        reason = recovery_reason(row, config, now)
        previous = ledger.get(workflow, {})
        # A clock ahead of this monitor must not erase a durable reservation and
        # permit a duplicate dispatch. Keep it until its own rolling window ends.
        attempts = [a for a in previous.get('attempts', []) if (at := stamp(a.get('at'))) and (now-at).total_seconds() < WINDOW]
        entry = {**previous, 'attempts': attempts, 'reason': reason,
                 'lastSuccessAt': row.get('lastCollectionSuccessAt'), 'observedRunId': row.get('runId')}
        entry.pop('dispatchScope', None)
        ledger[workflow] = entry
        if not reason:
            entry.update(status='idle', nextAttemptAt=None)
            continue
        # A metadata dispatch repeats the entire catalogue. One fresh collection
        # per rolling day suffices. A new run id must not restart that budget.
        if workflow == 'update-instrument-metadata.yml':
            if reason == 'silent-collector' and row.get('dataFailures') and not list(transient_failures(row)):
                entry.update(status='review-required', nextAttemptAt=None)
                continue
            if attempts:
                eligible = stamp(attempts[-1]['at']) + dt.timedelta(seconds=WINDOW)
                entry.update(status='budget-exhausted', nextAttemptAt=eligible.isoformat())
                continue
        if len(attempts) >= len(DELAYS):
            eligible = stamp(attempts[0]['at']) + dt.timedelta(seconds=WINDOW)
            entry.update(status='budget-exhausted', nextAttemptAt=eligible.isoformat())
            continue
        # First wait is measured from actual failure completion, later waits from
        # the latest dispatch. Silent collectors get one opportunity immediately.
        baseline = stamp(attempts[-1]['at']) if attempts else stamp(row.get('completedAt'))
        eligible = baseline + dt.timedelta(seconds=DELAYS[len(attempts)]) if baseline else now
        if reason == 'silent-collector' and not attempts:
            eligible = now
        entry['nextAttemptAt'] = eligible.isoformat()
        runs = active_runs.get(workflow, [])
        observed=(row.get('runId',0),row.get('attempt',1))
        if any(r.get('status') != 'completed' or ((r.get('id',0),r.get('run_attempt',1)) > observed and r.get('conclusion')not in ('cancelled','skipped','neutral')) for r in runs):
            entry['status'] = 'awaiting-current-run'
            continue
        if now < eligible or len(plans) >= MAX_DISPATCHES:
            entry['status'] = 'waiting'
            continue
        attempt = {'at': now.isoformat(), 'reason': reason, 'sourceRunId': row.get('runId'), 'status': 'reserved', 'ref': 'master'}
        scope = monthly_recording_scope(state, row, reason) if workflow == 'update-market-monthly.yml' else None
        if workflow == 'update-exposure-expansion.yml' and reason == 'transient-source':
            scope = exposure_scope(row)
            if not scope:
                entry.update(status='scope-unverified', nextAttemptAt=None)
                continue
        if scope:
            attempt['inputs'] = scope['inputs']
            entry['dispatchScope'] = {k: v for k, v in scope.items() if k != 'inputs'}
        entry['attempts'].append(attempt)
        entry.update(status='reserved', nextAttemptAt=(now + dt.timedelta(seconds=DELAYS[min(len(attempts), 2)])).isoformat())
        plans.append(workflow)
    return ledger, plans


def dispatch_recovery(api, ledger, plans):
    """An uncertain POST is not immediately retried; its reservation is durable."""
    for workflow in plans:
        entry = ledger[workflow]
        try:
            payload = {'ref': 'master'}
            if 'inputs' in entry['attempts'][-1]:
                payload['inputs'] = entry['attempts'][-1]['inputs']
            api(f'/actions/workflows/{workflow}/dispatches', 'POST', payload)
            status, error = 'dispatched', None
        except Exception as exception:
            status, error = 'dispatch-failed', f'{type(exception).__name__}: {exception}'[:300]
        entry['status'] = status
        entry['attempts'][-1].update(status=status, error=error)


def persist_and_dispatch(api, path, payload, state, plans, compressed=False, encode=None):
    """The conditional status write is the transaction boundary before dispatch."""
    saved = write_status(api, path, payload)
    if plans:
        dispatch_recovery(api, state['recovery'], plans)
        encoded = encode(state) if encode is not None else {'content': encode_status(state, compressed=compressed)}
        payload = {**payload, 'sha': saved['content']['sha'], **encoded}
        if 'expectedHead' in payload:
            payload['expectedHead'] = saved['commit']['sha']
        write_status(api, path, payload)

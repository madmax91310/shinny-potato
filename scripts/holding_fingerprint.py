"""Small verifiable economic receipts. Raw source SHA stays independent."""
import hashlib
import json


def canonical(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def economic_sha(isin, book):
    # No rounding, aggregation, dropping duplicates or reweighting. Include
    # every published row field, even for an unidentified position.
    fields = ('asOf','basis','scope','subjectIsin','method','currency','weightBasis',
              'complete','sourcePartial','equitySleeveWeightPct','excludedWeightPctByType',
              'unvaluedPositions','unidentifiedSecurityCount','unidentifiedWeightPct')
    payload = {key:book[key] for key in fields if key in book}
    payload.update(version=1,isin=isin,rows=sorted(canonical(r) for r in book['rows']))
    return hashlib.sha256(canonical(payload).encode()).hexdigest()

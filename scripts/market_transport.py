"""Public access routes for one exact Yahoo chart; financial validation stays with the consumer."""
import http.client
from email.utils import parsedate_to_datetime
from threading import Lock
import time
import urllib.error
from urllib.parse import urlsplit, urlunsplit


_lock = Lock()
_resume_at = 0.0


def _request(url, fetch):
    global _resume_at
    with _lock:
        if time.monotonic() < _resume_at:
            raise urllib.error.HTTPError(url, 429, 'Chart collection deferred after provider throttle', {}, None)
    try:
        return fetch(url), url
    except urllib.error.HTTPError as error:
        if error.code == 429 or (error.code in (408, 500, 502, 503, 504)
                                 and (error.headers or {}).get('Retry-After')):
            value = (error.headers or {}).get('Retry-After', '')
            try:
                delay = int(value) if value.isascii() and value.isdigit() else parsedate_to_datetime(value).timestamp() - time.time()
            except (TypeError, ValueError, OverflowError, OSError):
                delay = 60
            with _lock:
                _resume_at = max(_resume_at, time.monotonic() + max(60, delay))
        raise


def chart_response(url, fetch):
    parsed = urlsplit(url)
    if (parsed.scheme != 'https' or parsed.netloc != 'query2.finance.yahoo.com'
            or not parsed.path.startswith('/v8/finance/chart/') or parsed.fragment):
        raise ValueError('Unregistered market access route')
    try:
        return _request(url, fetch)
    except urllib.error.HTTPError as error:
        # Never switch hosts to bypass an explicit provider deferral.
        if (error.headers or {}).get('Retry-After'):
            raise
        if error.code not in (403, 408, 500, 502, 503, 504): raise
    except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.IncompleteRead):
        pass
    # Both official hosts serve the same chart request. Identity, daily/monthly
    # reconciliation, adjustment, currency and calendar checks are never bypassed.
    alternative = urlunsplit(parsed._replace(netloc='query1.finance.yahoo.com'))
    return _request(alternative, fetch)

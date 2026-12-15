import unittest
from unittest.mock import patch
import urllib.error
from issuer_documents import download


class Response:
    def __init__(self, body=b'official CSV'):
        self.body = body
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return False
    def read(self, limit):
        return self.body


class DownloadRecoveryTests(unittest.TestCase):
    def test_slow_source_recovers_with_bounded_attempts_and_timeout(self):
        with patch('issuer_documents.urllib.request.build_opener') as make, patch('issuer_documents.time.sleep') as sleep:
            make.return_value.open.side_effect = [TimeoutError('read timed out'), TimeoutError('read timed out'), Response()]
            result = download('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXTAUS', timeout=60, max_attempts=4)
            self.assertEqual(result, b'official CSV')
            self.assertEqual([c.kwargs['timeout'] for c in make.return_value.open.call_args_list], [60]*3)
            self.assertEqual(sleep.call_count, 2)
            for i, call in enumerate(sleep.call_args_list):
                self.assertTrue(2**i <= call.args[0] <= 2**i + 0.5)

    def test_exhaustion_and_permanent_access_errors_are_not_silenced(self):
        for failure, attempts in [(TimeoutError('timeout'), 4), (urllib.error.HTTPError('https://example.org', 403, 'Forbidden', None, None), 1)]:
            with patch('issuer_documents.urllib.request.build_opener') as make, patch('issuer_documents.time.sleep'):
                make.return_value.open.side_effect = failure
                with self.assertRaises(type(failure)):
                    download('https://example.org', timeout=60, max_attempts=4)
                self.assertEqual(make.return_value.open.call_count, attempts)

    def test_public_metadata_is_opt_in_and_never_exports_cookies(self):
        response=Response(b'xlsx');response.geturl=lambda:'https://www.hanaroetf.com/file'
        response.headers={'Content-Disposition':'attachment;filename=dated.xlsx','Set-Cookie':'private','Authorization':'private'}
        with patch('issuer_documents.urllib.request.build_opener') as make:
            make.return_value.open.return_value=response
            self.assertEqual(download('https://www.hanaroetf.com/file'),b'xlsx')
            body,metadata=download('https://www.hanaroetf.com/file',return_metadata=True)
        self.assertEqual(body,b'xlsx')
        self.assertEqual(metadata,{'url':'https://www.hanaroetf.com/file','headers':{'Content-Disposition':'attachment;filename=dated.xlsx'}})

    def test_download_policy_cannot_create_unbounded_retries(self):
        for settings in [{'max_attempts': 6}, {'max_attempts': True}, {'timeout': 1000}]:
            with self.assertRaises(ValueError):
                download('https://example.org', **settings)


if __name__ == '__main__':
    unittest.main()

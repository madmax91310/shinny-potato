import urllib.error
import unittest
from market_transport import chart_response
from refresh_monthly_history import collect_yahoo
from test_monthly_automation import CONFIG, NOW, chart

URL = 'https://query2.finance.yahoo.com/v8/finance/chart/TEST?interval=1d'


class MarketTransport(unittest.TestCase):
    def test_throttle_covers_both_hosts_and_never_renews_a_skipped_price(self):
        from unittest.mock import patch
        from data_automation import get_json
        calls = []
        def limited(request, timeout):
            calls.append(request.full_url)
            raise urllib.error.HTTPError(URL, 429, 'limited', {'Retry-After':'120'}, None)
        with patch('market_transport._resume_at', 0), patch('market_transport.time.monotonic') as clock:
            for stamp in (10, 30, 129):
                clock.return_value = stamp
                with self.assertRaises(urllib.error.HTTPError) as err:
                    chart_response(URL, lambda url:get_json(url, opener=limited))
                self.assertEqual(err.exception.code, 429)
            self.assertEqual(calls, [URL])
            clock.return_value = 130
            self.assertEqual(chart_response(URL, lambda url: 'ok'), ('ok', URL))

    def test_service_deferral_prevents_immediate_host_switch(self):
        from unittest.mock import Mock, patch
        response = urllib.error.HTTPError(URL, 503, 'busy', {'Retry-After':'120'}, None)
        fetch = Mock(side_effect=response)
        with patch('market_transport._resume_at', 0), patch('market_transport.time.monotonic') as clock:
            clock.return_value = 10
            with self.assertRaises(urllib.error.HTTPError) as original:
                chart_response(URL, fetch)
            self.assertIs(original.exception, response)
            clock.return_value = 129
            with self.assertRaises(urllib.error.HTTPError):
                chart_response(URL, fetch)
            fetch.assert_called_once_with(URL)
            clock.return_value = 130
            self.assertEqual(chart_response(URL, lambda url: 'ok'), ('ok', URL))

    def test_fallback_keeps_request_and_financial_checks(self):
        calls = []
        def fetch(url):
            calls.append(url)
            if 'query2.' in url: raise urllib.error.HTTPError(url, 403, 'denied', None, None)
            return chart('1mo' if 'interval=1mo' in url else '1d')
        result = collect_yahoo(CONFIG, NOW, fetch)
        self.assertEqual(result['points'], [['2026-01', 10]])
        self.assertEqual(len(calls), 4)
        self.assertTrue(all('query1.finance.yahoo.com' in url for url in result['sourceUrls']))
        def wrong(url):
            value = fetch(url)
            value['chart']['result'][0]['meta']['currency'] = 'EUR'
            return value
        with self.assertRaisesRegex(ValueError, 'identity/currency'): collect_yahoo(CONFIG, NOW, wrong)

    def test_financial_error_and_permanent_not_found_do_not_switch_source(self):
        for failure in [ValueError('wrong share'), urllib.error.HTTPError(URL,404,'missing',None,None)]:
            calls = []
            def fetch(url): calls.append(url); raise failure
            with self.assertRaises(type(failure)): chart_response(URL, fetch)
            self.assertEqual(calls, [URL])

    def test_exhaustion_remains_a_failure_and_other_hosts_are_rejected(self):
        calls = []
        def fetch(url): calls.append(url); raise TimeoutError('offline')
        with self.assertRaises(TimeoutError): chart_response(URL, fetch)
        self.assertEqual(len(calls), 2)
        for url in [URL.replace('query2.finance.yahoo.com','example.org'), URL+'#fragment']:
            with self.assertRaises(ValueError): chart_response(url, fetch)


if __name__ == '__main__': unittest.main()

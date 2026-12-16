import datetime as dt
import unittest
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo
from refresh_anniversary_levels import collect_one, configurations, refresh, UTC

NY = ZoneInfo('America/New_York')
CONFIG = next(c for c in configurations() if c['id'] == 'silver')


def chart(dates, **changes):
    meta = dict(symbol='SI=F', currency='USD', exchangeName='CMX', instrumentType='FUTURE',
                exchangeTimezoneName='America/New_York', dataGranularity='1d')
    return {'chart': {'error': None, 'result': [{'meta': {**meta, **changes},
        'timestamp': [int(d.timestamp()) for d in dates],
        'indicators': {'quote': [{'close': [30 + i for i in range(len(dates))]}]}}]}}


class SilverTests(unittest.TestCase):
    def test_request_excludes_current_new_york_day_even_after_utc_midnight(self):
        for instant in ['2026-12-16T03:09:06Z', '2026-12-16T05:00:00Z',
                        '2026-03-09T03:30:00Z', '2026-11-02T04:30:00Z', '2026-12-26T14:00:00Z']:
            now = dt.datetime.fromisoformat(instant)
            midnight = now.astimezone(NY).replace(hour=0, minute=0, second=0, microsecond=0)
            last = midnight - dt.timedelta(days=1)
            while last.weekday() >= 5 or (last.month, last.day) == (12, 25):
                last -= dt.timedelta(days=1)
            def fetch(url):
                params = parse_qs(urlsplit(url).query)
                self.assertEqual(int(params['period2'][0]), midnight.timestamp()-1)
                self.assertEqual(int(params['period1'][0]), (midnight-dt.timedelta(days=15)).timestamp())
                return chart([last])
            self.assertEqual(collect_one(CONFIG, now, fetch)['asOf'], last.date().isoformat())

    def test_conflicts_identity_expiry_and_recovery(self):
        now = dt.datetime(2026, 12, 16, 3, 9, tzinfo=UTC)
        last = dt.datetime(2026, 12, 14, tzinfo=NY)
        def run(old, body):
            return refresh(old, now, lambda c,t:collect_one(c, t, lambda _:body), selected=[CONFIG])
        old, success = run({}, chart([last]))
        self.assertFalse(success['errors'])
        for bad in [None, {}, chart([]), chart([last], exchangeName='NYQ'),
                    chart([last], instrumentType='EQUITY'), chart([last], currency='EUR'),
                    chart([last], symbol='GC=F'), chart([last], exchangeTimezoneName='UTC'),
                    chart([last, last+dt.timedelta(days=1)]), chart([last-dt.timedelta(days=9)]),
                    chart([last, last+dt.timedelta(hours=1)])]:
            kept, report = run(old, bad)
            self.assertTrue(report['errors'], bad)
            self.assertEqual(kept, old)
        recovered, report = run(old, chart([last]))
        self.assertEqual(recovered, old)
        self.assertEqual(report['outcomes'][0]['status'], 'unchanged-verified')
        self.assertEqual(len(report['successes']), 1)

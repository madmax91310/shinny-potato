"""Reconcile a closed BTC-USD series with the local source snapshot, offline."""
import datetime as dt
import math
import urllib.parse
from update_bitcoin_monthly import parse_chart, month_shift, UTC

SERIES = 'src/data/bitcoin-yahoo-monthly.json'
SNAPSHOT = 'scripts/source-snapshots/bitcoin-automated.json'


def verify_closed_history(series, proof, now):
    if (series != {k: v for k,v in proof.items() if k not in ('rawResponse','lastDailyCloses')}
            or series['symbol'] != 'BTC-USD' or series['currency'] != 'USD'
            or series['provider'] != 'Yahoo Finance'
            or series['method'] != 'Yahoo monthly close verified against UTC final daily close; complete months only'):
        raise ValueError('Bitcoin series and source evidence disagree')
    checked = dt.date.fromisoformat(series['checkedAt'])
    end = dt.datetime(checked.year, checked.month, 1, tzinfo=UTC)
    first = dt.datetime(2015, 1, 1, tzinfo=UTC)
    urls = ['https://query2.finance.yahoo.com/v8/finance/chart/BTC-USD?' +
            urllib.parse.urlencode(dict(period1=int(first.timestamp()),period2=int(end.timestamp()),interval=i))
            for i in ('1mo','1d')]
    if (checked > now.astimezone(UTC).date() or series['sourceUrls'] != urls
            or series['periodStart'] != '2015-01'
            or series['periodEnd'] != month_shift(end,-1).strftime('%Y-%m')):
        raise ValueError('Bitcoin identity or month mismatch')
    monthly = parse_chart(proof['rawResponse']['1mo'], '1mo', end)
    if not monthly or len(monthly) != len(series['points']) or len(monthly) != len(proof['lastDailyCloses']):
        raise ValueError('Incomplete Bitcoin evidence')
    expected = first
    for (stamp,price),point,daily in zip(monthly, series['points'], proof['lastDailyCloses']):
        following = month_shift(expected,1)
        if (stamp != expected or not math.isfinite(price) or price <= 0
                or type(daily['price']) not in (int,float) or not math.isfinite(daily['price'])
                or daily['date'] != (following - dt.timedelta(days=1)).date().isoformat()
                or abs(price-daily['price']) > .001
                or point != [stamp.strftime('%Y-%m'), math.floor(price*100+.5)/100]):
            raise ValueError('Invalid dated Bitcoin close')
        expected = following
    if expected != end:
        raise ValueError('Truncated Bitcoin history')
    # A clock change never turns an archived series into a current observation.
    return end == dt.datetime(now.year,now.month,1,tzinfo=UTC)

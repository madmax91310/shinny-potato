"""One bounded recovery per explicitly published date. Never write a DCA book."""
import datetime as dt
import json
import sys
import urllib.request
from collect_dca_complete_holdings import collect_blackrock_complete, ROOT, UTC
from data_automation import get_text


def recover(plan, now, fetch=get_text):
    sources = json.loads((ROOT / 'scripts/dca-complete-holdings-sources.json').read_text())
    cache, results = {}, {}
    def once(url, types, limit):
        if url not in cache:
            if len(cache) >= 12:
                raise ValueError('Index recovery request budget exhausted')
            cache[url] = fetch(url, types, limit)
            print('Index recovery', url, len(cache[url].encode()), 'bytes', file=sys.stderr)
        return cache[url]

    for item in plan:
        isin = item['isin']
        source = sources[isin]
        if not source['url'].startswith('https://www.blackrock.com/'):
            raise ValueError('Unsupported recovery source')
        result = results[isin] = {}
        for date in item['dates']:
            try:
                book, _ = collect_blackrock_complete({**source, **item}, now, once, snapshot=date)
                if book['asOf'] != date:
                    raise ValueError('Unexpected recovery date')
                book['checkedAt'] = now.isoformat()
                result[date] = book
                if book.get('compositionFacts') or date == item['external']:
                    break
            except Exception as error:
                result['error'] = str(error)[:500]
                print(isin, date, result['error'], file=sys.stderr)
                break
    return results


def single_request(url, types, limit):
    def opener(request, timeout):
        return urllib.request.urlopen(request, timeout=10)
    def stop(_):
        raise ValueError('Transient issuer failure, retry deferred to next run')
    return get_text(url, types, limit, opener=opener, sleep=stop)


if __name__ == '__main__':
    json.dump(recover(json.load(sys.stdin), dt.datetime.now(UTC), single_request), sys.stdout, allow_nan=False)

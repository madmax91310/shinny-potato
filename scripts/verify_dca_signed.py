"""Reproduce the net-to-positive reconciliation against official dated positions."""
import datetime as dt
import hashlib
import json
import pathlib
from urllib.parse import parse_qsl, urlencode, urlsplit

from collect_dws_etf import parse_holdings
from collect_etf_pilot import allocation
from data_automation import get_text

root = pathlib.Path(__file__).resolve().parents[1]



def fetch(url, cache):
    if url not in cache:
        cache[url] = get_text(url, ('application/json',), 20_000_000)
    return json.loads(cache[url])


def weights(rows):
    return [(x['name'], x['weightPct']) for x in rows]


def verify(funds, now, *, documents=None):
    cache, proofs = dict(documents or {}), {}
    for isin, fund in funds.items():
        for field in ('countries', 'sectors'):
            observation = fund.get(field, {})
            rows = observation.get('rows', [])
            if not any(row['weightPct'] < 0 for row in rows):
                continue
            url = observation.get('sourceUrl') or fund['sourceUrl']
            route = urlsplit(url)
            if fund['provider'] == 'DWS':
                if url != f'https://etf.dws.com/api/pdp/en-gb/etf/{isin}/holdings':
                    raise ValueError('Wrong DWS share')
                if documents is not None and url not in cache:
                    raise ValueError("Missing original DWS document")
                body = fetch(url, cache)
                parsed = parse_holdings(body, fund, now, url)[field]
                if parsed['sha256'] != observation['sha256']:
                    raise ValueError('DWS source changed, refresh the native table first')
                positions = [(p['column_5']['value'], p['column_1']['sortValue']) for p in body['tables'][0]['values']]
            elif (fund['provider'] == 'iShares' and field == 'sectors'
                  and observation.get('sourceComponent') == 'exposureBreakdowns.sector'
                  and route.hostname == 'www.blackrock.com' and route.scheme == 'https'):
                body = fetch(url, cache)
                query = dict(parse_qsl(route.query))
                query.update(component='holdings.all', asOfDate=observation['asOf'].replace('-', ''))
                url = route._replace(query=urlencode(query)).geturl()
                book = fetch(url, cache)
                if any(str(x['productId']) != str(fund['productId']) or x['currencyCode'] != fund['currency'] for x in (book, body)):
                    raise ValueError('Product or currency mismatch')
                sector = body['componentsByNameMap']['exposureBreakdowns']['containersByNameMap']['sector']
                held = book['componentsByNameMap']['holdings']['containersByNameMap']['all']
                parsed = allocation(sector, now, held, signed_asset_class='Equity')
                data = held['dataPointsByNameMap']
                positions = list(zip(data['assetClass']['value'], data['holdingPercent']['value'], strict=True))
            else:
                continue
            if any(value < 0 and kind != 'Cash' for kind, value in positions):
                raise ValueError('Signed non-cash position')
            if parsed['asOf'] != observation['asOf'] or weights(parsed['rows']) != weights(rows):
                raise ValueError('Dated issuer rows differ from catalog')
            proofs.setdefault(isin, {})[field] = dict(asOf=parsed['asOf'], sourceUrl=url,
                sha256=hashlib.sha256(cache[url].encode()).hexdigest(),
                rows=[[x.get('label', x['name']), x['weightPct']] for x in rows],
                negativeCash=[value for kind, value in positions if value < 0])
    return proofs


if __name__ == '__main__':
    funds = json.loads((root / 'src/data/automated-etf.json').read_text())
    print(json.dumps(verify(funds, dt.datetime.now(dt.timezone.utc)), indent=2, ensure_ascii=False))

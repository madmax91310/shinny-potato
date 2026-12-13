"""Current CoinShares factsheets and UBS issuer factsheets on Swiss Fund Data."""
import calendar
import datetime as dt
import re
import urllib.error
from issuer_documents import download, pdf_text, document_date, proof, validated_rows, bounded_return
from data_automation import reject, number, ResponseFormatError


def coinshares_widget_facts(share, now):
    """Qualified fee fallback from the same official widgets used by the page."""
    import json
    from collect_coinshares_aum import widget_url
    isin = share['isin']
    url = widget_url(share, 'ISIN_KEYSTATS_' + isin)
    payload = json.loads(download(url, max_bytes=6_000_000))
    widgets = [w for w in payload if w.get('key') == 'ISIN_KEYSTATS_' + isin]
    if len(widgets) != 1: reject('Missing or ambiguous CoinShares fee widget')
    def fields(key):
        sections = [s for s in widgets[0]['sections'] if s.get('key') == isin + key]
        if len(sections) != 1: reject('Missing or ambiguous CoinShares fee section')
        rows = sections[0]['meta']
        if len({r['key'] for r in rows}) != len(rows): reject('Duplicate CoinShares fee field')
        return {r['key']: r['value'] for r in rows}
    identity, overview = fields('_NAN'), fields('_OVERVIEW')
    if identity['iSIN'] != isin or share['currency'] != 'USD' or share.get('aumCurrency') != 'USD':
        reject('Wrong CoinShares fee identity/currency')
    stamp = document_date(overview['rateDate'], now, max_age=10)
    fee = overview['managementFee']
    if not re.fullmatch(r'(?:Reduced to )?\d+(?:\.\d+)?%', fee): reject('Invalid CoinShares fee format')
    ter = number(float(fee.removeprefix('Reduced to ').rstrip('%')), positive=False)
    if ter > 5: reject('Invalid CoinShares fee')
    return {**share, 'sourceUrl': url, 'productId': isin,
            'characteristics': {'terPct': ter, 'asOf': stamp, 'sourceUrl': url,
                                'sha256': proof(json.dumps(payload, sort_keys=True).encode())},
            'unavailable': ['exposures: single crypto asset, no equity countries/sectors']}


def match(pattern,text):
    values=re.findall(pattern,text,re.M)
    if not values or len(set(values))!=1:reject('Missing or ambiguous issuer field: '+pattern)
    return values[0]


class StaleCoinSharesFactsheet(ValueError):
    """Exact-share PDF is identified but too old; it cannot supply a value."""


def coinshares(text,share,now,digest):
    if match(r'ISIN\s+([A-Z0-9]{12})',text)!=share['isin'] or match(r'Base Currency\s+([A-Z]{3})',text)!=share['currency']:
        reject('Wrong CoinShares exact share/currency')
    raw_stamp=match(r'Factsheet Data as of (\d+ [A-Za-z]+ 20\d{2})',text)
    observed=dt.datetime.strptime(raw_stamp,'%d %B %Y').date()
    if (now.date()-observed).days>75:
        raise StaleCoinSharesFactsheet('Exact-share CoinShares factsheet is stale: '+observed.isoformat())
    stamp=document_date(raw_stamp,now)
    ter=float(match(r'Management Fee\s+(?:Reduced to )?([\d.]+)% p\.a\.',text))
    if not 0<=ter<=5:reject('Invalid CoinShares fee')
    return {**share,'productId':share['isin'],'characteristics':{'terPct':ter,'asOf':stamp,'sourceUrl':share['sourceUrl'],'sha256':digest},
            'unavailable':['aum: not published in this factsheet','performance: calendar table is crypto price performance, excludes product fees','exposures: single crypto asset, no equity countries/sectors']}


def ubs(text,share,now,digest,performance_text=None):
    if match(r'ISIN\s+([A-Z0-9]{12})',text)!=share['isin'] or match(r'Currency of fund / share\s+([A-Z]{3}/[A-Z]{3})',text)!=share['currency']+'/'+share['currency']:
        reject('Wrong UBS exact share/currency')
    if share['sourceUrl'] == UBS_DIRECT:
        if ('UBS Core MSCI World UCITS ETF USD acc' not in ' '.join(text.split())
                or match(r'^ *Index name +(.+?) *$', text) != 'MSCI World Total Return Net'):
            reject('Wrong UBS share or net benchmark')
    month,year=match(r'Data as at end-([A-Za-z]+) (20\d{2})',text)
    month=dt.datetime.strptime(month,'%B').month;year=int(year)
    stamp=document_date(dt.date(year,month,calendar.monthrange(year,month)[1]).isoformat(),now)
    ter=float(match(r'TER \(flat fee\)\s+([\d.]+)%',text))
    if not 0<=ter<=5:reject('Invalid UBS expenses')
    amount=number(float(match(r'Total fund assets \('+share['currency']+r' m\)[ \t]+((?:\d{1,3}(?: \d{3})+|\d+)\.\d{2})(?=\s{2,}|$)',text).replace(' ',''))*1e6)
    if amount<=0:reject('Invalid UBS assets')
    result={**share,'productId':share['isin'],'characteristics':{'terPct':ter,'asOf':stamp,'sourceUrl':share['sourceUrl'],'sha256':digest},
            'aum':{'amount':amount,'currency':share['currency'],'scope':'fund','asOf':stamp,'sourceUrl':share['sourceUrl'],'sha256':digest},
            'unavailable':[]}
    # The published window is shorter than six years. Collect its exact fund
    # calendars, excluding the adjacent benchmark and the YTD/rolling columns.
    # UBS positions its YTD label between calendar headers in the PDF's visual
    # layout. Read this table in content order; retain layout for exposures.
    if (performance_text or text).count('Performance in % (net of fees)') != 1:
        reject('Missing or ambiguous UBS performance table')
    block = (performance_text or text).split('Performance in % (net of fees)', 1)[1].split('Index3', 1)[0]
    columns = match(r'in %\s+((?:20\d{2}\s+)+)', block).split()
    values = match(r'Fund \('+share['currency']+r'\)\s+([-\d. ]+)\n', block).split()
    if (columns != [str(y) for y in range(int(columns[0]), now.year + 1)] or any(int(y)>now.year for y in columns) or len(values) != len(columns)+3
            or int(columns[-1]) != now.year or 'YTD2' not in block or 'Ø p.a.' not in block):
        reject('Invalid UBS calendar/YTD/rolling table layout')
    history = {y: bounded_return(float(v)) for y,v in zip(columns,values) if int(y)<now.year}
    if not history:reject('Missing UBS completed calendar years')
    result['performance'] = {'currency':share['currency'],'basis':'fund',
        'method':'calendar-year exact share NAV total return, net of fees','asOf':stamp,
        'sourceUrl':share['sourceUrl'],'sha256':digest,'years':history}
    # Exposure tables are explicitly the index, not the fund portfolio.
    if text.count('Index 10 largest equity positions') != 1 or text.count('Index Market exposure (%)') != 1:
        reject('Missing or ambiguous UBS index tables')
    block=text.split('Index Market exposure (%)',1)[1].split('Index 10 largest equity positions',1)[0]
    countries=[];sectors=[]
    for line in block.splitlines():
        cells=re.split(r' {2,}',line.strip())
        if len(cells)>=2 and re.fullmatch(r'\d+\.\d+',cells[1]):countries.append({'name':cells[0],'weightPct':float(cells[1])})
        if len(cells)>=4 and re.fullmatch(r'\d+\.\d+',cells[3]):sectors.append({'name':cells[2],'weightPct':float(cells[3])})
        elif len(cells)==2 and (cells[0] in ('Real Estate','Utilities') or
                                (cells[0]=='Others' and line.index('Others') >= 100
                                 and sectors and sectors[-1]['name']=='Real Estate')):
            countries.pop();sectors.append({'name':cells[0],'weightPct':float(cells[1])})
    holdings=[]
    block=text.split('Index 10 largest equity positions',1)[1].split('Benefits',1)[0]
    for line in block.splitlines():
        cells=re.split(r' {2,}',line.strip())
        for offset in (0,2):
            if len(cells)>offset+1 and re.fullmatch(r'\d+\.\d+',cells[offset+1]):
                holdings.append({'name':cells[offset],'weightPct':float(cells[offset+1])})
    if len(holdings)!=10:reject('UBS top-ten index holdings incomplete')
    for field,rows in [('countries',countries),('sectors',sectors),('holdings',holdings)]:
        result[field]={'rows':validated_rows(rows,field!='holdings'),'asOf':stamp,'basis':'index','sourceUrl':share['sourceUrl'],'sha256':digest}
    return result


def ubs_urls(now):
    # A scheduled attempt discovers the most recent published month; no fixed PDF date.
    year,month=now.year,now.month
    for _ in range(3):
        month-=1
        if month==0:year-=1;month=12
        stamp=f'{year}{month:02d}{calendar.monthrange(year,month)[1]}'
        yield f'https://swissfunddata.ch/sfdpub/docs/fsm-8522_03_03-{stamp}-en.pdf'


UBS_DIRECT = 'https://www.ubs.com/2/e/files/RET/FS_RET_IE00BD4TXV59_CH_EN.pdf'


def ubs_routes(now):
    for url in ubs_urls(now):
        yield (url, url.replace('https://swissfunddata.ch/', 'https://www.swissfunddata.ch/'))
    # The publisher's rolling URL has no vintage. Date it only from the PDF.
    yield (UBS_DIRECT,)


def ubs_headers(url):
    options = dict(headers={'User-Agent':'Mozilla/5.0', 'Accept':'application/pdf'})
    if url == UBS_DIRECT:
        options['url_validator'] = lambda target: target == UBS_DIRECT
    return options


def collect_one(share,now):
    if share['parser']=='coinshares-document':
        try:
            body=download(share['sourceUrl'])
            result=coinshares(pdf_text(body),share,now,proof(body))
        except (urllib.error.URLError, TimeoutError, ResponseFormatError, StaleCoinSharesFactsheet) as error:
            # An identified but stale PDF supplies no value. The independent
            # exact-share API must pass its own identity/date/field controls.
            # Invalid identities, future dates and malformed PDFs still fail closed.
            result=coinshares_widget_facts(share,now)
            result['sourceAttempts']=[{'url':share['sourceUrl'],'reason':str(error)},
                                      {'url':result['sourceUrl'],'status':'validated'}]
        from collect_coinshares_aum import collect as collect_aum
        try:
            result['aum']=collect_aum(share,now)
            result['unavailable']=[item for item in result['unavailable'] if not item.startswith('aum:')]
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError) as error:
            result.setdefault('collectionErrors', []).append({'field':'aum','url':share['aumPageUrl'],'reason':str(error)})
        from collect_product_calendars import collect_coinshares_calendar
        try:
            result['performance'] = collect_coinshares_calendar(share, now)
            result['unavailable'] = [item for item in result['unavailable'] if not item.startswith('performance:')]
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError) as error:
            result.setdefault('collectionErrors', []).append({'field':'performance','url':share['aumPageUrl'],'reason':str(error)})
        return result
    errors = []
    for routes in ubs_routes(now):
        # Both official hostnames serve the same monthly exact-share PDF.
        # A host-specific transport outage must not hide the current publication.
        for candidate in routes:
            try:
                body = download(candidate, **ubs_headers(candidate))
            except (urllib.error.URLError, TimeoutError) as e:
                errors.append(f'{candidate}: {e}')
                continue
            except ValueError as e:
                if 'Dokument nicht gefunden | Swiss Fund Data' in str(e):
                    errors.append(f'{candidate}: document not published')
                    continue
                raise
            if not body.startswith(b'%PDF-'):
                errors.append(f'{candidate}: non-PDF response')
                continue
            # Bad identity, currency or stale documents fail closed.
            return ubs(pdf_text(body), {**share,'sourceUrl':candidate}, now, proof(body), performance_text=pdf_text(body, raw=True))
    reject('No current UBS exact-share factsheet published: ' + ' ; '.join(errors))

"""Exact-share public issuer factsheets; publish only explicitly labelled fields."""
import re
import datetime as dt
import urllib.error
import urllib.request
import http.cookiejar
from urllib.parse import urlparse
from html.parser import HTMLParser
from data_automation import number, reject, ResponseFormatError
from issuer_documents import download, pdf_text, document_date, proof, bounded_return, validated_rows


def match(pattern,text):
    results=re.findall(pattern,text,re.M)
    if not results or len(set(results))!=1:reject('Missing or ambiguous issuer field: '+pattern)
    return results[0]


def parse(text,share,now):
    isin=share['isin'];kind=share['documentType']
    if isin not in text:reject('Exact ISIN absent from issuer document')
    result={**share,'productId':isin,'unavailable':[]}
    if kind=='wisdomtree':
        stamp=document_date(match(r'Document Date:\s*(\d{2}/\d{2}/\d{4})',text),now)
        if match(r'Base Currency\s+([A-Z]{3})\s*$',text)!=share['currency'] or match(r'ISIN\s+([A-Z0-9]{12})\s*$',text)!=isin:reject('Wrong WisdomTree exact share/currency')
        ter=float(match(r'Management Fee\s+([\d.]+)%',text))
        section=match(r'(Calendar Year Performance \(Net of fees\)[\s\S]*?)Rolling 12-month',text)
        years=re.findall(r'\b(20\d{2})\b',section.split(share['name'])[0])
        row=match(re.escape(share['name'])+r'\s+((?:-?[\d.]+%\s*)+)',section)
        values=re.findall(r'(-?[\d.]+)%',row)
        if len(years)!=len(values) or len(set(years))!=len(years) or any(int(y)>=now.year for y in years):reject('WisdomTree calendar columns invalid')
        result['performance']={'currency':share['currency'],'basis':'fund','method':'calendar-year exact ETP NAV total return, net of fees','years':{y:bounded_return(float(v)) for y,v in zip(years,values)}}
        result['unavailable'].append('aum: not published in this factsheet')
    elif kind=='hsbc':
        stamp=document_date(match(r'Monthly report (\d+ [A-Za-z]+ 20\d{2})',text),now)
        if match(r'Share class base currency\s+([A-Z]{3})',text)!=share['currency'] or match(r'ISIN\s+([A-Z0-9]{12})',text)!=isin:reject('Wrong HSBC exact share/currency')
        ter=float(match(r'Ongoing charge figure[^\d\n]*([\d.]+)%',text))
        amount=float(match(r'Fund size\s+EUR ([\d,]+)',text).replace(',',''))
        result['aum']={'amount':number(amount),'currency':'EUR','scope':'fund','asOf':stamp}
        for field,start,end in [('sectors','Sector allocation','Past performance'),('countries','Geographical allocation','Top 10')]:
            sections=re.findall(re.escape(start)+r'[^\n]*\n([\s\S]*?)'+re.escape(end),text)
            if len(sections)!=1:result['unavailable'].append(field+': no unique complete table');continue
            rows=[{'name':n.strip(),'weightPct':float(w)} for n,w in re.findall(r'^\s*([A-Za-z &]+?)\s+([\d.]+)\s*$',sections[0],re.M)]
            result[field]={'rows':validated_rows(rows),'asOf':stamp,'basis':'fund'}
        try:
            block = match(r'Top 10 holdings\s+Location\s+Sector\s+Weight \(%\)\s*\n([\s\S]*?)Top 10 holdings exclude', text)
            rows = []
            for line in block.splitlines():
                cells = re.split(r' {2,}', line.strip())
                if len(cells) != 4 or not re.fullmatch(r'\d+(?:\.\d+)?', cells[-1]):
                    reject('Malformed HSBC top-ten fund table')
                rows.append({'name': cells[0], 'weightPct': float(cells[-1])})
            if len(rows) != 10:
                reject('Incomplete HSBC top-ten fund table')
            result['holdings'] = {'rows': validated_rows(rows, complete=False), 'asOf': stamp, 'basis': 'fund',
                'method': 'Published fund top ten; cash, cash equivalents and money-market funds excluded'}
        except (ValueError, TypeError) as error:
            result.setdefault('collectionErrors', []).append({'field': 'holdings', 'reason': str(error)})
        result['unavailable'].append('performance: factsheet contains rolling returns, not calendar-year returns')
    elif kind=='lg':
        stamp=document_date(match(r'(\d+ [A-Za-z]+ 20\d{2}) Fact Sheet',text),now)
        if 'USD Accumulating ETF Class' not in text or match(r'Base currency\s+([A-Z]{3})',text)!=share['currency']:reject('Wrong L&G share currency/convention')
        ter=float(match(r'Ongoing charge\s+([\d.]+)%',text))
        amount=float(match(r'Fund size\s+\$([\d,.]+)m',text).replace(',',''))*1e6
        result['aum']={'amount':number(amount),'currency':'USD','scope':'fund','asOf':stamp}
        result['unavailable'].append('performance: rolling periods are not calendar years; index tables require separate scoped extraction')
    elif kind=='21shares':
        day,month,year=match(r'Factsheet as of (\d+)[^\n]*\n\s*([A-Za-z]+),\s+(20\d{2})',text)
        stamp=document_date(f'{day} {month} {year}',now)
        if match(r'ISIN\s+([A-Z0-9]{12})',text)!=isin:reject('Wrong 21Shares exact share')
        ter=float(match(r'Fee\s+([\d.]+)%',text));amount=float(match(r'AUM\s+\$([\d,.]+)',text).replace(',',''))
        result['aum']={'amount':number(amount),'currency':'USD','scope':'share-class','asOf':stamp}
        result['unavailable'].append('performance: no complete calendar-year table in factsheet')
    else:reject('Unknown document layout')
    if not 0<=ter<=5:reject('Invalid issuer expenses')
    result['characteristics']={'terPct':ter}
    return result


def collect_pdf_fields(share,now):
    body=download(share['sourceUrl']);result=parse(pdf_text(body),share,now)
    result['sha256']=proof(body)
    for field in ['aum','performance','sectors','countries','holdings']:
        if field in result:result[field].update(sourceUrl=share['sourceUrl'],sha256=proof(body))
    if share.get('calendarUrl'):
        from collect_product_calendars import hsbc_calendar
        try:
            result['performance'] = hsbc_calendar(download(share['calendarUrl']), share, now)
            result['unavailable'] = [s for s in result['unavailable'] if not s.startswith('performance:')]
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError) as error:
            result.setdefault('collectionErrors', []).append({'field':'performance','url':share['calendarUrl'],'reason':str(error)})
    return result


def collect_one(share,now):
    if share.get('preferProductApi') is True:
        if share.get('documentType')!='21shares':reject('Unexpected product API document type')
        from collect_product_calendars import collect_abtc_product_fields
        return collect_abtc_product_fields(share,now)
    if not share.get('calendarApiBase'):
        return collect_pdf_fields(share,now)
    # The calendar API and factsheet are independent official publications.
    # A failed document must not prevent a validated calendar from refreshing.
    try:
        result=collect_pdf_fields(share,now)
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError, OSError) as error:
        result={**share,'productId':share['isin'],'exposureOnly':True,'unavailable':[],
                'collectionErrors':[{'field':'document','url':share['sourceUrl'],'reason':str(error)}]}
    if share.get('calendarApiBase'):
        from collect_product_calendars import collect_abtc_calendar
        try:
            result['performance'] = collect_abtc_calendar(share, now)
            result['unavailable'] = [s for s in result['unavailable'] if not s.startswith('performance:')]
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError, OSError) as error:
            result.setdefault('collectionErrors', []).append({'field':'performance','url':getattr(error,'url',share['calendarApiBase']),'reason':str(error)})
    return result


class Text(HTMLParser):
    def __init__(self):super().__init__();self.parts=[]
    def handle_data(self,value):
        if value.strip():self.parts.append(value.strip())


def structured_swap_facts(text, share, now):
    """Same issuer page, new component. Never import collateral as exposure."""
    from collect_etf_pilot import Components, source_date
    contracts = {
        'IE0002XZSHO1': ('335178', 'MSCI World Index'),
        'IE000DQLYVB9': ('342916', 'S&P 500 Net TR Index (EUR)'),
    }
    parser = Components()
    parser.feed(text)
    component = parser.components.get('keyFundFacts')
    if not component or share['isin'] not in contracts:
        reject('Wrong legacy iShares product')
    product, index = contracts[share['isin']]
    context = component['context']
    facts = component['containersByNameMap']['default']['dataPointsByNameMap']
    expected = {'isin': share['isin'], 'seriesBaseCurrencyCode': 'EUR', 'indexSeriesName': index,
                'productStructure': 'Synthetic', 'fundMethodologyTypeCode': 'Swap',
                'assetClass': 'Equity', 'useOfProfitsCode': 'Accumulating'}
    if (str(share['productId']) != product or str(context['productId']) != product
            or share['currency'] != 'EUR' or context['currencyCode'] != 'EUR'
            or any(facts.get(key, {}).get('value') != value for key, value in expected.items())):
        reject('Wrong structured iShares swap share or mandate')
    aum = facts['totalNetAssets']  # totalNetAssetsFundLevel is a different scope.
    if (aum.get('prefix') or '').strip() != 'EUR':
        reject('Wrong structured iShares share AUM currency')
    ter = number(facts['emeaMgt']['value'], positive=False)
    if not 0 <= ter <= 5:
        reject('Invalid structured iShares TER')
    return {**share, 'characteristics': {'terPct': ter},
            'aum': {'amount': number(aum['value']), 'currency': 'EUR', 'scope': 'share-class',
                    'asOf': source_date(aum['asOfDate'], now)},
            'unavailable': ['performance: separate factsheet required',
                            'exposures: swap basket is not the tracked-index composition']}


def parse_legacy(text,share,now):
    if ('walrus-render-on-client' in text and 'product-data-item' not in text
            and not re.search(r'\bvar\s+portfolioId\b', text)):
        return structured_swap_facts(text, share, now)
    if f'var portfolioId = "{share["productId"]}";' not in text:reject('Wrong legacy iShares product')
    fields={}
    for key,body in re.findall(r'<div class="product-data-item col-([\w-]+)[^"]*">([\s\S]*?)(?=<div class="product-data-item|<script|<div class="product-data-list|</section>)',text):
        if key in fields:reject('Duplicate legacy iShares field')
        p=Text();p.feed(body);fields[key]=p.parts
    if fields['isin'][-1]!=share['isin'] or fields['seriesBaseCurrencyCode'][-1]!=share['currency']:reject('Wrong legacy iShares share/currency')
    aum=fields['totalNetAssets'];date=match(r'(?:au|as of) (\d{2}/[A-Za-zéû.]+/20\d{2})',' '.join(aum))
    day,month,year=date.split('/');names={'janv.':1,'févr.':2,'mars':3,'avr.':4,'mai':5,'juin':6,'juil.':7,'août':8,'sept.':9,'oct.':10,'nov.':11,'déc.':12}
    names.update({name.lower():i for i,name in enumerate(['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],1)})
    stamp=document_date(dt.date(int(year),names[month.lower()],int(day)).isoformat(),now)
    amount=aum[-1].split(' ',1)
    if amount[0]!=share['currency']:reject('Wrong legacy iShares AUM currency')
    value=float(re.sub(r'[\s’]','',amount[1]).replace(',','.'));ter=float(fields['emeaMgt'][-1].replace('%','').replace(',','.'))
    if not 0<=ter<=5:reject('Invalid legacy iShares TER')
    return {**share,'characteristics':{'terPct':ter},'aum':{'amount':number(value),'currency':share['currency'],'scope':'share-class','asOf':stamp},
        'unavailable':['performance: new share lacks full 2020–2025 calendar history','exposures: swap basket is not the tracked-index composition']}


def collect_legacy(share,now,fetch=None):
    from data_automation import get_text
    if fetch is None:
        # The public legacy pages reject the generic collector agent on hosted
        # runners. Keep regional cookies and send normal HTML request headers.
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        def open_page(request, **kwargs):
            request.add_header('User-Agent', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36')
            request.add_header('Accept-Language', 'en-GB,en;q=0.9,fr;q=0.8')
            return opener.open(request, **kwargs)
        def fetch(url, content_types, max_bytes):
            return get_text(url, content_types, max_bytes, opener=open_page)
    urls = [share['sourceUrl'], *share.get('fallbackUrls', [])]
    attempts = []
    # Only transport failures qualify for an alternate official page. A response
    # with the wrong ISIN, currency or stale date must still fail validation.
    for position, url in enumerate(urls):
        parsed = urlparse(url)
        if (parsed.scheme != 'https' or parsed.hostname not in ('www.ishares.com', 'www.blackrock.com')
                or f'/products/{share["productId"]}/' not in parsed.path):
            reject('Unexpected legacy iShares official source')
        try:
            text = fetch(url, ('text/html',), 6_000_000)
        except (urllib.error.URLError, TimeoutError, ResponseFormatError) as error:
            attempts.append({'url': url, 'reason': str(error)})
            if position == len(urls) - 1:
                if not share.get('factsheetUrl'):
                    raise
                break
            continue
        result = parse_legacy(text, share, now)
        if attempts: result['sourceAttempts'] = [*attempts, {'url': url, 'status': 'validated'}]
        result['sourceUrl'] = url
        result['aum'].update(sourceUrl=url, sha256=proof(text.encode()))
        result['characteristics'].update(asOf=now.date().isoformat(), sourceUrl=url, sha256=proof(text.encode()))
        if not share.get('factsheetUrl'):
            return result
        # Calendar returns are only published in the monthly factsheet. Keep
        # the independent live fields when that document is temporarily down.
        try:
            document = collect_legacy_document(share, now)
            if document.get('characteristics', {}).get('index'):
                result['characteristics'].update(index=document['characteristics']['index'], distribution=document['characteristics']['distribution'], detailsSource={'url':document['characteristics']['sourceUrl'],'checkedAt':now.date().isoformat()})
            if 'performance' in document:
                result['performance'] = document['performance']
            for field in ('countries', 'sectors', 'holdings'):
                if field in document:
                    result[field] = document[field]
            if document.get('collectionErrors'):
                result.setdefault('collectionErrors', []).extend(document['collectionErrors'])
            result['unavailable'] = document['unavailable']
        except Exception as error:
            result['collectionErrors'] = [{'field': 'performance', 'reason': str(error)}]
        return result
    result = collect_legacy_document(share, now)
    result['sourceAttempts'] = [*attempts, {'url': share['factsheetUrl'], 'status': 'validated'}]
    return result


def collect_legacy_document(share, now):
    url = share['factsheetUrl']
    parsed = urlparse(url)
    if (parsed.scheme != 'https' or parsed.hostname != 'www.blackrock.com'
            or not parsed.path.startswith('/fr/particuliers/literature/fact-sheet/')
            or not parsed.path.endswith('.pdf')):
        reject('Unexpected iShares factsheet source')
    body = download(url)
    result = parse_legacy_factsheet(pdf_text(body), pdf_text(body, crop=(380,215)), share, now)
    result['sourceUrl'] = url
    for field in ('aum', 'characteristics', 'performance'):
        if field not in result:
            continue
        result[field].update(sourceUrl=url, sha256=proof(body))
    if share.get('collectTrackedExposure'):
        from collect_tracked_exposure import collect_one as tracked_exposure
        try:
            benchmark = match(r'Indice de référence\s*:\s*([^\n]+)', pdf_text(body)).strip()
            result.update(tracked_exposure(share, now, benchmark))
            result['unavailable'] = [s for s in result['unavailable'] if not s.startswith('exposures:')]
        except (ValueError, KeyError, TypeError, urllib.error.URLError, TimeoutError) as error:
            result.setdefault('collectionErrors', []).append({'field': 'exposures', 'reason': str(error)})
    return result


def parse_legacy_factsheet(text, facts, share, now):
    if (match(r'ISIN\s*:\s*([A-Z0-9]{12})', facts) != share['isin']
            or match(r"Devise de la Classe d'Actions\s*:\s*([A-Z]{3})", facts) != share['currency']
            or match(r'Utilisation des gains\s*:\s*(\w+)', facts) != 'Capitalisation'):
        reject('Wrong iShares factsheet share/currency/distribution')
    months={'janv.':1,'févr.':2,'mars':3,'avr.':4,'mai':5,'juin':6,'juil.':7,'août':8,'sept.':9,'oct.':10,'nov.':11,'déc.':12}
    def date(value):
        day,month,year=value.split('-')
        return document_date(dt.date(int(year),months[month],int(day)).isoformat(),now)
    stamp=date(match(r"l'actif net au (\d{2}-[a-zéû.]+-20\d{2})",text))
    facts_stamp=date(match(r'sont en date du (\d{2}-[a-zéû.]+-20\d{2})',text))
    ter=float(match(r'Ratio des charges totales\s*:\s*([\d,]+)%',facts).replace(',','.'))
    if not 0<=ter<=5:reject('Invalid iShares factsheet TER')
    amount,currency=match(r'Actif net de la Catégorie d[’\x27]actions \(M\)\s*:\s*([\d.,]+)\s*([A-Z]{3})',facts)
    if currency!=share['currency']:reject('Wrong iShares factsheet AUM currency')
    result = {**share,'characteristics':{'terPct':ter,'asOf':facts_stamp,**({'index':match(r'Indice de référence\s*:\s*([^\n]+)',facts).strip()} if 'Indice de référence' in facts else {}),'distribution':'Capitalisation'},
            'aum':{'amount':number(float(amount.replace('.','').replace(',','.'))*1e6),'currency':currency,'scope':'share-class','asOf':stamp},
            'unavailable':['performance: no complete 2020–2025 share history','exposures: swap basket is not the tracked-index composition','aum: monthly factsheet; newer active observations are preserved']}
    if "PERFORMANCE DE L'ANNÉE CIVILE" in text:
        block = text.split("PERFORMANCE DE L'ANNÉE CIVILE", 1)[1].split('CROISSANCE DE', 1)[0]
        columns = re.findall(r'^[ \t]*(20\d{2}(?:[ \t]+20\d{2})*)[ \t]*$', block, re.M)
        rows = re.findall(r'^\s*Classe d[’\x27]Actions\s+((?:-?\d+(?:,\d+)?|-)(?:\s+(?:-?\d+(?:,\d+)?|-))*)\s*$', block, re.M)
        if len(columns) != 1 or len(rows) != 1:
            reject('Missing or ambiguous iShares share calendar table')
        years, values = columns[0].split(), rows[0].split()
        if len(years) != len(values) or len(set(years)) != len(years) or any(int(y) >= now.year for y in years):
            reject('Invalid iShares completed calendar columns')
        launch = re.findall(r"Date de lancement de la Catégorie d[’\x27]Actions\s*:\s*(\d{2}-[a-zéû.]+-20\d{2})", facts)
        if len(launch) > 1:
            reject('Ambiguous iShares share launch date')
        inception = None
        if launch:
            day, month, year = launch[0].split('-')
            inception = dt.date(int(year), months[month], int(day))
        history = {y: bounded_return(float(v.replace(',', '.'))) for y, v in zip(years, values)
                   if v != '-' and (inception is None or inception <= dt.date(int(y), 1, 1))}
        result['unavailable'] = [s for s in result['unavailable'] if not s.startswith('performance:')]
        if history:
            result['performance'] = {'currency': share['currency'], 'basis': 'fund',
                'method': 'calendar-year exact share NAV total return, net of fees', 'asOf': stamp, 'years': history}
        else:
            result['unavailable'].append('performance: no completed calendar year published for this share')
    return result

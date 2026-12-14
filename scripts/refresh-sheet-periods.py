"""Relecture locale des rendements glissants émetteur. Aucun envoi vers GitHub."""
import tempfile, zipfile, calendar, datetime as dt, hashlib, html, json, math, os, re, subprocess, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/etf-sheet-periods.json'
MONTHS = ['1 mois','3 mois','1 an']

def check(condition):
    if not condition:
        raise ValueError('Identité, devise, date ou convention non qualifiée')

def french_date(value):
    day,month,year=value.lower().replace('.','').replace('-',' ').split()
    months=['janv','févr','mars','avr','mai','juin','juil','août','sept','oct','nov','déc']
    return dt.date(int(year),months.index(month)+1,int(day))

def dws_url(i,stamp):
    return (f'https://etf.deutsche-am.com/etfdata/export/GBR/ENG/excel/product/composite/{i}/'
            f'{stamp.year-1}-{stamp.month:02}-01/{stamp}?aum=True&estg=False&index=False&interim=False&kstg=False&nav=True&monthlyperformance=False')

def accumulated_nav(i,c,raw,stamp):
    from issuer_nav_history import dws_nav
    nav=dws_nav(raw,i,c,dt.datetime.now(dt.timezone.utc))
    def close(offset):
        yr,m=divmod(stamp.year*12+stamp.month-1-offset,12)
        end=dt.date(yr,m+1,calendar.monthrange(yr,m+1)[1])
        day=max((d for d in nav if d.startswith(str(end)[:7])),default=None)
        if not day:return None
        check((end-dt.date.fromisoformat(day)).days<=4)
        return nav[day]
    last=close(0)
    check(last and max(nav)<=str(stamp))
    return [(last/start-1)*100 if (start:=close(k)) else None for k in [1,3,12]]

def extract(i, provider, currency, raw):
    if provider=='L&G':
        from collect_lg_api import decode
        doc=json.loads(raw)
        meta=doc['metadata']
        matches=[]
        for fund in doc['funds']:
            for share in fund['share_classes']:
                row=decode(meta['share_class_fields'],share['data'])
                if row['shareclassISIN']==i:
                    matches.append((decode(meta['fund_fields'],fund['data']),row))
        check(len(matches)==1)
        fund,row=matches[0]
        check(fund['baseCurrency']==row['shareclassCurrency']==currency=='USD' and row['shortName']=='USD Acc')
        stamp=dt.date.fromisoformat(meta['performance_end_date'])
        vals=[float(row[k]) for k in ('cum1m','cum3m','cum1y')]
    elif provider=='Global X':
        t=raw.decode().replace(r'\"','"')
        ticker=re.search(r'"primaryTicker":"([A-Z0-9]+)","isin":"'+i+'"',t)[1]
        check('gross income reinvested' in t and re.search(currency+r' (?:Accumulating|Distributing)<!-- --> <span [^>]+>\(ISIN: <!-- -->'+i,t))
        key='"ETF_TICKER":"'+ticker+'","PERFORMANCE_HISTORY":'
        check(t.count(key)==1)
        history=json.JSONDecoder().raw_decode(t.split(key)[1])[0]
        stamp=dt.date.fromisoformat(history['month_end_date'])
        data=history['cumulative']['month_end']['fund_nav']
        vals=[data[k]*100 for k in ('ONE_MONTH','THREE_MONTH','ONE_YEAR')]
    elif provider=='iShares' and raw.startswith(b'%PDF'):
        text=subprocess.run(['pdftotext','-layout','-','-'],input=raw,stdout=subprocess.PIPE,check=True).stdout.decode()
        check(i in text and 'revenu brut réinvesti' in text and re.search(r"Devise de la Classe d'Actions\s*:\s*"+currency,text))
        stamp=french_date(re.search(r"actif net au (\d\d-\S+-\d{4})",text)[1])
        table=re.split(r'1 mois\s+3m\s+6 mois\s+DDA\s+1 An',text)[1]
        cells=re.search(r'Classe d’Actions\s+(.+)',table)[1].split()
        vals=[float(cells[n].replace(',','.')) for n in (0,1,4)]
    elif provider == 'iShares':
        doc = json.loads(raw)
        maps = doc['componentsByNameMap']
        check(i in json.dumps(maps['keyFundFacts']))
        q = maps['performance']['containersByNameMap']['returns']['subContainersByNameMap']['cumulative']['dataPointsByNameMap']
        pos = q['returnTypes']['value'].index('navSourced')
        check(q['returnsByCurrency']['value']['navSourced']==currency)
        stamp = dt.datetime.strptime(str(q['asOfDate']['value']),'%Y%m%d').date()
        vals=[]
        for k in ['oneMonth','threeMonth','oneYear']:
            x=q[k]
            if k=='oneYear' and x['value'][pos] is None:
                vals.append(None)
                continue
            check(x['active'] and x['asOfDate'] in (None,q['asOfDate']['value']))
            vals.append(float(x['value'][pos]))
    elif provider=='State Street':
        text=raw.decode()
        check(i in text and currency in text)
        field=text.split('id="data-point-cum-mon" value="')[1].split('"')[0]
        q=json.loads(html.unescape(field))['fund-perf-cum-net-total-mon']
        if q['label']=='Fonds Net':
            stamp=french_date(q['asOfDateSimple'])
        else:
            stamp=dt.datetime.strptime(q['asOfDateSimple'],'%d %b %Y').date()
        vals=[float(q['attrs'][k]['originalValue']) for k in ['mo1','mo3','yr1']]
    elif provider=='DWS':
        doc=json.loads(raw)['pdpResult']['pageSections']
        check(i in str(doc['keyFacts']) and 'last business day of the relevant reporting month' in str(doc))
        tables={x['header']:x['table'] for x in doc['performanceSection']['performanceTables']['tabs']}
        disc=tables['Discrete']
        col=disc['columns'][-1]
        m=dt.datetime.strptime(col['value'].split(' to ')[1],'%b %Y')
        stamp=m.date().replace(day=calendar.monthrange(m.year,m.month)[1])
        def row(t):
            return next(x for x in t['values'] if x['column_0']['value']=='Total return ('+currency+')')
        t=tables['Cumulative']
        c={re.sub('<[^>]+>','',x['value']):x['key'] for x in t['columns']}
        vals=[row(t)[c[k]]['sortValue'] for k in ['1M','3M','1Y']]
        check(row(disc)[col['key']]['sortValue']==vals[-1])
    else:
        text=subprocess.run(['pdftotext','-layout','-','-'],input=raw,stdout=subprocess.PIPE,check=True).stdout.decode()
        check(i in text)
        if provider=='VanEck':
            check(re.search(r'Base Currency\s+'+currency+r'\b',text))
            flat=' '.join(text.split())
            check('with net income reinvested, net of fees' in flat or
                  'performance includes income distributions gross of Dutch withholding tax' in flat)
            table=re.findall(r'Month End as of (\d+ \w+ \d{4})\s+1 MO\*?\s+3 MO\*?\s+YTD\*?\s+1 YR\s+3 YR[^\n]*\n[^\n]*?\bETF\s+([^\n]+)',text)
            check(len(table)==1)
            stamp=dt.datetime.strptime(table[0][0],'%d %b %Y').date()
            cells=table[0][1].split()
            check(len(cells)==8)
            vals=[float(cells[n]) for n in (0,1,3)]
        elif provider=='BNP Paribas':
            check(re.search(r'Fund Factsheet\s+'+currency+r' C, Capitalisation',text))
            check('PERFORMANCE (CUMULATIVE OVER 5 YEARS) ('+currency+') (NET)' in text)
            table=re.findall(r'Cumulative performance at ([\d.]+) \(%\)\s+YTD\s+1 Month\s+3 Months\s+6 Months\s+1 Year\s+2 Years[^\n]*\s+FUND\s+([^\n]+)',text)
            check(len(table)==1)
            stamp=dt.datetime.strptime(table[0][0],'%d.%m.%Y').date()
            cells=table[0][1].split()
            check(len(cells)==9)
            vals=[float(cells[n]) for n in (1,2,4)]
        elif provider=='Amundi':
            check(re.search('Devise de référence de la classe\\s+'+currency+r'\b',text))
            stamp=dt.datetime.strptime(re.search(r'\b\d\d/\d\d/20\d\d\b',text)[0],'%d/%m/%Y').date()
            part=text.split('Performances glissantes')[1].split('Performances calendaires')[0]
            check(re.search(r'1 mois\s+3 mois\s+1 an\s+3 ans\s+5 ans',part))
            cells=re.search(r'^\s*Portefeuille\s+(.+)$',part,re.M)[1].split()
            check(len(cells)==7)
            vals=[float(x.rstrip('%').replace(',','.')) for x in cells[1:4]]
        else:
            check(provider=='Invesco' and currency in text and 'Accumulating' in text)
            m=re.search(r'Cumulative performance as at (\d+ \w+ 20\d\d) \(%\)',text)
            stamp=dt.datetime.strptime(m[1],'%d %B %Y').date()
            section=text[m.end():].split('Calendar year')[0]
            check(re.search(r'1Y\s+3Y\s+5Y',section))
            vals=[None,None,float(re.search(r'\bETF\s+(-?[\d.]+)',section)[1])]
    check(stamp.day==calendar.monthrange(stamp.year,stamp.month)[1])
    check(any(v is not None for v in vals))
    check(all(v is None or math.isfinite(v) and -100<v<1000 for v in vals))
    return stamp,vals

def retain(old,new):
    if not new:return old
    if old:
        check(old['currency']==new['currency'] and old['asOf']<=new['asOf'])
        check(all(x is None or y is not None for x,y in zip(old['values'],new['values'],strict=True)))
    if old and old['asOf']==new['asOf']:
        check(old['currency']==new['currency'] and old['values']==new['values'])
        return old
    return new

def main():
    code="""import {ETFS} from './src/data/etf-cards.js';import {AUTOMATED_ETF as D} from './src/data/automated-etf.js';import {getPresentationCopy as copy} from './src/pages/etf-sheets/editorial.js'; console.log(JSON.stringify(ETFS.map(e=>[e.isin,D[e.isin]?.provider,copy(e).shareCurrency,D[e.isin]?.sourceUrl,copy(e).distribution])))"""
    items=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=ROOT))
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    if '--tracked' in sys.argv:
        items=[row for row in items if row[0] in old]
    today=dt.datetime.now(dt.timezone.utc).date()
    def one(args):
        i,p,c,u,*other=args
        if p not in ['Amundi','iShares','DWS','State Street','Invesco','Global X','VanEck','BNP Paribas','L&G']:return
        try:
            if p=='Amundi':
                prefix='https://www.amundietf.fr/pdfDocuments/monthly-factsheet/'+i+'/FRA/FRA/'
                u=old.get(i,{}).get('source',prefix+'RETAIL/ETF')
                check(u in [prefix+'RETAIL/ETF',prefix+'INSTITUTIONNEL/ETF'])
            nav=p=='DWS' and other==['Capitalisant'] and old.get(i,{}).get('source')!='DWS'
            if nav:
                stamp=today.replace(day=1)-dt.timedelta(days=1)
                u=dws_url(i,stamp)
            if '--cache' in sys.argv:
                path=Path(sys.argv[sys.argv.index('--cache')+1])/i
                if nav:
                    path=path.parent.parent/'nav'/i
                    check(Path(str(path)+'.url').read_text()==u)
                if p=='Amundi':u=Path(str(path)+'.url').read_text()
                raw=path.read_bytes()
                retrieved=dt.datetime.fromtimestamp(path.stat().st_mtime,dt.timezone.utc).date()
            else:
                check(u and u.startswith('https://'))
                raw=subprocess.check_output(['curl','-fsSL','--proto','=https','--retry','1','--retry-max-time','40','--max-time','30',u],stderr=subprocess.DEVNULL)
                retrieved=today
            if nav:
                vals=accumulated_nav(i,c,raw,stamp)
                check(any(v is not None for v in vals) and all(v is None or math.isfinite(v) and -100<v<1000 for v in vals))
            else:
                stamp,vals=extract(i,p,c,raw)
            check(0<=(retrieved-stamp).days<=62 and retrieved<=today)
            return i,retain(old.get(i),dict(currency=c,asOf=str(stamp),values=vals,checkedAt=str(retrieved),sha256=hashlib.sha256(raw).hexdigest(),source=u if p=='Amundi' or nav else p))
        except (zipfile.BadZipFile,ValueError,TypeError,KeyError,IndexError,AttributeError,StopIteration,subprocess.CalledProcessError,OSError) as exc:
            print(i,p,type(exc).__name__,'• source indisponible ou à qualifier, conservation de la preuve existante',file=sys.stderr)
    with ThreadPoolExecutor(5) as pool:
        changes=dict(x for x in pool.map(one,items) if x)
    result={**old,**changes}
    print(len(changes),'lectures recevables,',len(result),'observations conservées')
    if '--apply' in sys.argv and changes and result!=old:
        from sheet_storage import replace_snapshot
        replace_snapshot(OUT,old,result)
    if '--tracked' in sys.argv and set(changes)!=set(old):
        raise SystemExit('Collecte partielle. Vérifier les sources signalées avant réutilisation.')
if __name__=='__main__':main()

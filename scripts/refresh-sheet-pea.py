"""Issuer-only PEA review for the sheet. No inference from product name, broker or domicile."""
import concurrent.futures
import datetime as dt
import hashlib
import html
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'src/data/etf-sheet-pea.json'
API='https://www.amundietf.fr/mapi/ProductAPI/getProductsData'
FIELDS=['ISIN','FUND_PEA','TER','FUND_REPLICATION_METHODOLOGY','DISTRIBUTION_POLICY','BENCHMARK_NAME','CURRENCY','LISTINGS','MAIN_LISTINGS']

def require(ok):
    if not ok:
        raise ValueError('Preuve non qualifiée')

def target(i,p,u,product):
    if p=='Amundi':return API,'extra'
    if p=='iShares' and str(product).isdigit():
        return f'https://www.blackrock.com/fr/particuliers/products/{product}/','fr'
    if p=='DWS':return u.replace('/en-gb/','/fr-fr/'),'fr'
    if p=='Invesco':return f'https://dng-api.invesco.com/cache/v1/accounts/fr_FR/shareclasses/{i}?idType=isin','extra'
    return u,'sources'

def read(i,p,raw):
    effective=None
    if p=='Amundi':
        from collect_instrument_metadata import amundi_product
        value=amundi_product(json.loads(raw),i)['characteristics'].get('FUND_PEA')
        field='FUND_PEA'
    elif p=='DWS':
        from collect_instrument_metadata import parse_json
        value=parse_json(raw,i).get('pea')
        field='Eligible au PEA'
    elif p=='Invesco':
        data=json.loads(raw)
        require(data['aliases']['isin']==i and data['shareClassStatus']=='open')
        status=data.get('peaEligible')
        value=status=='Yes' if status in ('Yes','No') else None
        field='peaEligible'
        # effectiveDate belongs to the whole share record, not necessarily its PEA status.
    elif p=='iShares' and not raw.startswith(b'%PDF'):
        from bs4 import BeautifulSoup
        soup=BeautifulSoup(raw,'html.parser')
        def cell(key):
            rows=soup.select('.col-'+key+' .data')
            require(len(rows)==1)
            return rows[0].get_text(strip=True)
        require(cell('isin')==i)
        status=cell('peaFlag')
        # A dash in the table is not a negative answer. The current share's
        # investment objective can explicitly confirm an existing status.
        evidence="Le fonds a l'intention de conserver en permanence son statut de fonds éligible au Plan d’Épargne en Actions (PEA)."
        if evidence in ' '.join(soup.stripped_strings):
            if status=='Non':
                return {'eligible':None,'reason':'Mentions contradictoires','effectiveDate':None}
            if status=='-':
                return {'eligible':True,'reason':evidence,'effectiveDate':None}
        field='Éligibilité au PEA'
        value=status=='Oui' if status in ('Oui','Non') else None
    else:
        if raw.startswith(b'%PDF'):
            text=subprocess.run(['pdftotext','-layout','-','-'],input=raw,stdout=subprocess.PIPE,check=True).stdout.decode()
        else:
            text=html.unescape(re.sub('<[^>]+>',' ',raw.decode()))
        text=' '.join(text.split())
        require(i in text)
        matches=list(re.finditer(r'\b(?:PEA Eligible|Eligible PEA|PEA berechtigt|Régime fiscal PEA)\s*:?\s*(Yes|No|Oui|Non|Keine|Ja|Nein)\b',text,re.I))
        if not matches:return None
        answers={m[1].lower() in ('yes','oui','ja') for m in matches}
        field=matches[0][0]
        if len(answers)!=1:return {'eligible':None,'reason':'Mentions contradictoires'}
        value=answers.pop()
    if type(value) is not bool:return None
    return {'eligible':value,'reason':field+' · '+('oui' if value else 'non'),'effectiveDate':effective}

def reconcile(old,new):
    if not new:return old
    if old and new['checkedAt']<old['checkedAt']:return old
    if old and old['eligible']!=new['eligible']:
        return {**new,'eligible':None,'reason':'Changement de statut à examiner','previous':old.get('previous',old['sha256'])}
    return new

def main():
    js="""import {ETFS} from './src/data/etf-cards.js';import {AUTOMATED_ETF as D} from './src/data/automated-etf.js';console.log(JSON.stringify(ETFS.map(({isin:i})=>[i,D[i].provider,D[i].sourceUrl,D[i].productId])))"""
    items=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=ROOT))
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    if '--tracked' in sys.argv:items=[x for x in items if x[0] in old]
    today=dt.datetime.now(dt.timezone.utc)
    def one(row):
        i,p,u,product=row
        if p not in ('Amundi','DWS','Invesco','iShares','State Street','BNP Paribas','WisdomTree'):return
        try:
            url,folder=target(i,p,u,product)
            require(url.startswith('https://') and not re.search(r'key=|token=',url,re.I))
            if '--cache' in sys.argv:
                path=Path(sys.argv[sys.argv.index('--cache')+1])/folder/i
                if folder=='fr':require(Path(str(path)+'.url').read_text()==url)
                raw=path.read_bytes()
                day=dt.datetime.fromtimestamp(path.stat().st_mtime,dt.timezone.utc).date()
            else:
                day=today.date()
                if p=='Amundi':
                    from collect_amundi_etf import fetch_api,request_payload
                    payload=request_payload([{'isin':i}],today)
                    payload.update(characteristics=FIELDS,breakDown={'aggregationFields':[]},metrics=[],historics=[])
                    raw=json.dumps(fetch_api(payload)).encode()
                else:
                    raw=subprocess.check_output(['curl','-fsSL','--proto','=https','--max-time','30','--retry','1','--retry-max-time','40',url],stderr=subprocess.DEVNULL)
            require(day<=today.date())
            proof=read(i,p,raw)
            if proof:
                return i,reconcile(old.get(i),dict(**proof,checkedAt=str(day),source=url,sha256=hashlib.sha256(raw).hexdigest()))
        except (ValueError,TypeError,KeyError,AttributeError,IndexError,OSError,subprocess.CalledProcessError) as exc:
            print(i,type(exc).__name__,file=sys.stderr)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        changes=dict(x for x in pool.map(one,items) if x)
    result={**old,**changes}
    if '--apply' in sys.argv and changes and result!=old:
        from sheet_storage import replace_snapshot
        replace_snapshot(OUT,old,result)
    print(len(changes),'déclarations PEA explicites sur',len(items),'parts examinées')
    if set(old)-set(changes) or any(v['eligible'] is None for v in changes.values()):
        raise SystemExit('PEA à revoir : '+', '.join(sorted(set(old)-set(changes) | {k for k,v in changes.items() if v['eligible'] is None})))
if __name__=='__main__':main()

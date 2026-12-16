"""Qualify the exact online Euronext tariff used by each supported broker.
Renewable official brochure URLs; no fund/foreign-market tariff substitutions.
"""
import argparse
import datetime as dt
import hashlib
import json
import pathlib
import re
import urllib.parse
import urllib.error
from threading import Lock
from bs4 import BeautifulSoup
from issuer_documents import download, pdf_text
from collect_regulatory_data import unique
from broker_document_sources import DocumentResolver
from broker_bourso_tariff_rows import discovery as discovery_rows
ROOT = pathlib.Path(__file__).resolve().parents[1]
DEST = ROOT/'src/data/automated-broker-tariffs.json'
SOURCES = {'bourso': 'https://www.boursobank.com/content/brochure_tarifaire/boursorama_bt.pdf',
 'fortuneo':'https://www.fortuneo.fr/datas/files/tarifs_fortuneo.pdf'}
from broker_tariff_extensions import SOURCES as EXTENDED_SOURCES, SUPPLEMENT_SOURCES, parse as parse_extended, parse_supplement, base_supplements
SOURCES.update(EXTENDED_SOURCES)
MONTHS = {'janvier':1,'février':2,'mars':3,'avril':4,'mai':5,'juin':6,'juillet':7,'août':8,'septembre':9,'octobre':10,'novembre':11,'décembre':12}
def parse(name, content, today, previous=None, *, field_errors=None):
 if name in EXTENDED_SOURCES: return parse_extended(name,content,today,previous,field_errors=field_errors)
 # Preserve column alignment. Only the labelled tariff table is eligible.
 if name == 'bourso':
  date = re.search(r'Tarifs applicables au (\d{1,2}) (\w+) (\d{4})',content)
  block = content.split('Courtage Actions Euronext (Paris, Amsterdam, Bruxelles) et Horaires Etendus')
  if len(block)!=2:raise ValueError('Tableau Actions Euronext absent ou ambigu')
  block = block[1].split('Courtage ETF - ETN - ETC')[0]
  values=discovery_rows(block)
  if values is None:
   if not all(label in block for label in ['DÉCOUVERTE','CLASSIC','TRADER','ULTIMATE']):raise ValueError('Colonnes du tableau modifiées')
   amount = unique(r'^\s*([\d,]+)€\s+[\d,]+€\s+[\d,]+€\s+[\d,]+€\s*$', '\n'.join(line for line in block.splitlines() if re.fullmatch(r'\s*[\d,]+€\s+[\d,]+€\s+[\d,]+€\s+[\d,]+€\s*',line)))
   lines=block.splitlines()
   threshold_lines=[line for line in lines if re.match(r'^\s*jusqu’à [\d ]+ €\s+',line)]
   if len(threshold_lines)!=1:raise ValueError('Seuil Découverte ambigu')
   threshold=unique(r'^\s*jusqu’à ([\d ]+) €\s+',threshold_lines[0])
   rate_lines=[line for line in lines if re.match(r'^\s*(?:par ordre\(1\)\s+)?puis [\d,]+% au-delà',line)]
   if len(rate_lines)!=1:raise ValueError('Taux Découverte ambigu')
   rate=unique(r'puis ([\d,]+)% au-delà',rate_lines[0].split('au-delà')[0]+'au-delà')
   values={'minimum':amount,'threshold':threshold,'rate':rate}
  scope='Découverte ; actions Euronext Paris, Amsterdam, Bruxelles ; ordre en ligne'
 else:
  date=re.search(r'CONDITIONS TARIFAIRES AU (\d{1,2}) (\w+) (\d{4})',content,re.I)
  block=content.split('TARIFS DE COURTAGE BOURSE')
  if len(block)!=2:raise ValueError('Tableau courtage absent ou ambigu')
  block=block[1].split('FRAIS DE SERVICE DE RÈGLEMENT DIFFÉRÉ')[0]
  if 'Les anciens tarifs sont toujours applicables aux clients détenteurs' not in content or not all(label in block for label in ['TARIF STARTER','TARIF PROGRESS','TARIF TRADER PRO','EURONEXT','EQUIDUCT','le 1er ordre inférieur ou égal','chaque mois']):raise ValueError('Conditions Starter modifiées')
  threshold=unique(r'à ([\d ]+) € chaque mois',block)
  rate=unique(r'sinon ([\d,]+) % par ordre',block)
  free=unique(r'^\s*([\d,]+)€\s+pour un ordre inférieur', block)
  values={'freeFee':free,'threshold':threshold,'rate':rate}
  scope='Starter ; Euronext Paris, Bruxelles, Amsterdam ou Equiduct ; premier ordre mensuel sous le seuil ; anciens tarifs possibles'
 if not date:raise ValueError('Date tarifaire absente')
 day,month,year=date.groups(); published=dt.date(int(year),MONTHS[month.lower()],int(day)).isoformat()
 if published>today or (previous and published<previous['asOf']):raise ValueError('Date tarifaire future ou antérieure')
 for key,value in values.items():
  if not 0<=value<=(100000 if key=='threshold' else 100):raise ValueError('Tarif invalide')
 return {'values':values,'asOf':published,'checkedAt':today,'sourceUrl':SOURCES[name], 'scope':scope,
  'page': next(i for i,p in enumerate(content.split('\f'),1) if ('Courtage Actions Euronext (Paris, Amsterdam, Bruxelles) et Horaires Etendus' if name == 'bourso' else 'TARIFS DE COURTAGE BOURSE') in p),
  'method':'Tableau de courtage de la brochure officielle ; forfait et marché exacts', 'sha256':hashlib.sha256(content.encode()).hexdigest()}
# Only cache public bytes with an origin validator within the same process/day.
# An error never serves a stale copy. A 304 still goes through every parser.
_public_bytes = {}
_cache_lock = Lock()


def conditional_document(url, validator):
 day=dt.datetime.now(dt.timezone.utc).date()
 with _cache_lock:
  previous=_public_bytes.get(url)
 headers={'Cache-Control':'no-cache'}
 if previous and previous[0]==day:
  headers.update(previous[1])
 try:
  raw,meta=download(url,headers=headers,url_validator=validator,return_metadata=True)
 except urllib.error.HTTPError as error:
  if (error.code!=304 or not previous or previous[0]!=day or error.geturl()!=url
      or (validator and not validator(url))):
   raise
  return previous[2],url
 if isinstance(meta,str):return raw,meta
 actual=meta['url']
 validators={target:meta['headers'][source] for source,target in
             [('ETag','If-None-Match'),('Last-Modified','If-Modified-Since')]
             if meta['headers'].get(source)}
 with _cache_lock:
  _public_bytes.pop(url,None)
  if actual==url and validators and len(raw)<=2_000_000:
   if len(_public_bytes)>=16:_public_bytes.pop(next(iter(_public_bytes)))
   _public_bytes[url]=(day,validators,raw)
 return raw,actual


def fetch_content(url):
 from broker_public_faq import PREFIX, read_answer
 from broker_profile_discovery import POLICIES,allowed
 from broker_profile_tr import HOST as TR_SUPPORT_HOST, article_id, same_article, validate_article
 from broker_document_sources import SourceDocument, XTB_CATALOGUE, xtb_tariff_url
 if url.startswith(PREFIX):
  return SourceDocument(read_answer(url),url)
 owners=[broker for broker in POLICIES if allowed(broker,url)]
 validator=(lambda target:any(allowed(broker,target) for broker in owners)) if owners else None
 if url == XTB_CATALOGUE:
  validator=lambda target:target == XTB_CATALOGUE
 elif xtb_tariff_url(url):
  validator=xtb_tariff_url
 tr_article=urllib.parse.urlparse(url).hostname==TR_SUPPORT_HOST
 if tr_article:
  # An official domain alone cannot establish article, country or fee identity.
  # Keep the registered web_view=true FX source inside the same redirect guard.
  if not article_id(url):raise ValueError('Trade Republic article URL outside evidence scope: '+url)
  validator=lambda target:same_article(url,target)
 if url==SUPPLEMENT_SOURCES['fortuneo_amundi'][2]:
  validator=lambda target:target==SUPPLEMENT_SOURCES['fortuneo_amundi'][2]
 raw,actual_url=conditional_document(url,validator)
 if not raw.strip() or re.search(br'<title[^>]*>[^<]*(?:access denied|forbidden|service unavailable|error (?:4|5)\d\d)',raw[:65536],re.I):
  raise ValueError('Réponse vide ou page d’erreur HTTP 200')
 if tr_article:validate_article(url,actual_url,raw.decode('utf-8'))
 # WordPress download pages expose a rotating, public link to the real PDF.
 if 'groupe.boursedirect.fr/download/' in url and not raw.startswith(b'%PDF'):
  soup=BeautifulSoup(raw.decode('utf-8'),'html.parser')
  links={urllib.parse.urljoin(url,a['href']) for a in soup.find_all('a',href=True)
   if 'wpdmdl=' in a['href'] and '2026_BD_CP_Plan-Investissement.pdf' in a['href']}
  if len(links)!=1:raise ValueError('Lien du communiqué Bourse Direct absent ou ambigu')
  target=links.pop()
  if urllib.parse.urlparse(target).netloc!='groupe.boursedirect.fr':raise ValueError('Hôte du communiqué non officiel')
  raw,actual_url=download(target,return_source=True)
  if not raw.startswith(b'%PDF'):raise ValueError('Communiqué Bourse Direct non PDF')
 # Isolate the English column of the bilingual France contract. This avoids
 # interleaving French clauses when Poppler's line wrapping differs by platform.
 # The normal 2 MB extraction limit still applies.
 if raw.startswith(b'%PDF'):
  if b'%%EOF' not in raw[-1024:]:
   raise ValueError('Document PDF incomplet')
  if url==SUPPLEMENT_SOURCES['tr_pea_transfer'][2]:
   text=pdf_text(raw,crop=(0,300))
  elif 'cr882/' in url and 'CGL_CTO_PDF.pdf' in url:
   text=pdf_text(raw)
   # The current 45-page contract uses a single column (section 6.2).
   # Keep its original pages; the old article 20 contract needs column repair.
   if not ('CONVENTION DE COMPTE-TITRES ORDINAIRE' in text and '6.2 Les règlements en devises étrangères' in text):
    columns=[pdf_text(raw,crop=(x,70,181,666)).split('\f') for x in (17,199,381)]
    if len({len(column) for column in columns})!=1:
     raise ValueError('Pagination incohérente de la convention CTO régionale')
    text='\f'.join('\n'.join(page) for page in zip(*columns))
  else:
   text=pdf_text(raw)
 else:text=raw.decode('utf-8')
 return SourceDocument(text,actual_url)
def collect(baseline,today,fetcher=fetch_content, *, duels=False):
 failures={};validated=[];documents={}
 previous_sources={SOURCES[name]:o['sourceUrl'] for name,o in baseline['brokers'].items() if name in SOURCES and o.get('sourceUrl') and (name!='ibkr' or o['sourceUrl']==SOURCES['ibkr'])}
 from broker_profiles import SOURCES as PROFILE_SOURCES
 for broker in baseline['brokers'].values():
  for profile in broker.get('profile',{}).values():
   for ref in profile.get('refs',[]):
    if ref.get('document') in PROFILE_SOURCES and ref.get('sourceUrl'):
     previous_sources[PROFILE_SOURCES[ref['document']]['url'].split('?')[0]]=ref['sourceUrl']
 resolver=DocumentResolver(fetcher,today,previous_sources)
 def fetch_once(url):
  if url not in documents:
   try:documents[url]=resolver(url)
   except Exception as exc:documents[url]=exc
  if isinstance(documents[url],Exception):raise documents[url]
  return documents[url]
 for name,url in SOURCES.items():
  try:
   field_errors={}
   content=fetch_once(url);observation=parse(name,content,today,baseline['brokers'].get(name),field_errors=field_errors)
   observation['sourceUrl']=content.source_url
   observation['discoveryUrl']=content.discovery_url
   for field in observation.get('fields',{}).values():
    field['sourceUrl']=content.source_url
    field['discoveryUrl']=content.discovery_url
   previous_fields=baseline['brokers'].get(name,{}).get('fields',{})
   observation['fields']={**previous_fields,**observation.get('fields',{})}
   observation['profile']=baseline['brokers'].get(name,{}).get('profile',{})
   for field,reason in field_errors.items():
    failures[name+':fields:'+field]=reason
    if field in observation['fields']:
     observation['fields'][field]={**observation['fields'][field],'suspended':reason}
   if name in ('bourso','fortuneo'):
    try:observation['fields'].update(base_supplements(name,content,observation))
    except Exception as exc:failures[name+':extras']=str(exc)
   for group in ('duel','facts'):
    if group in baseline['brokers'].get(name,{}):
     observation[group]=baseline['brokers'][name][group]
   baseline['brokers'][name]=observation;validated.append(name)
  except Exception as exc:
   selected=getattr(documents.get(url),'source_url',url)
   failures[name]=f'{selected}: {exc}'
 for key,(broker,field,url) in SUPPLEMENT_SOURCES.items():
  try:
   content=fetch_once(url)
   _,_,observation=parse_supplement(key,content,today)
   observation['sourceUrl']=content.source_url
   observation['discoveryUrl']=content.discovery_url
   if broker not in baseline['brokers']:raise ValueError('Barème principal non qualifié')
   previous=baseline['brokers'][broker].get('fields',{}).get(field,{})
   if observation.get('publicationMonth') and previous.get('publicationMonth') and observation['publicationMonth']<previous['publicationMonth']:
    raise ValueError('Régression du mois de publication du contrat')
   baseline['brokers'][broker].setdefault('fields',{})[field]=observation
  except Exception as exc:
   failures[key]=str(exc)
   if field=='offerAmundi' and isinstance(exc,ValueError) and not isinstance(documents.get(url),Exception):
    old=baseline['brokers'].get(broker,{}).get('fields',{}).get(field)
    if old:old['suspended']=str(exc)[:280]
 from broker_profiles import collect_profiles
 profile_failures,profile_count=collect_profiles(baseline,today,fetch_once)
 failures.update(profile_failures)
 baseline['profileCollection']={'checkedAt':today,'validated':profile_count,'failures':profile_failures}
 if duels:
  from broker_tariff_duels import renew
  issues=renew(baseline['brokers'],today,fetch_once,SOURCES,validated)
  from broker_tariff_facts import renew_facts
  issues.update(renew_facts(baseline['brokers'],today,fetch_once,SOURCES,validated))
  from broker_tariff_clauses import renew_clauses
  issues.update(renew_clauses(baseline['brokers'],today,fetch_once,SOURCES,validated))
  baseline['duelFailures']=issues
  grouped={}
  for key,reason in issues.items():
   grouped.setdefault((key.split('.')[0],reason),[]).append(key)
  for (_,reason),keys in grouped.items():
   print(f'::warning title=Comparatif courtiers — {", ".join(keys)}::{reason}')
  for name,broker in baseline['brokers'].items():
   records={'tarif':broker,'pea':broker.get('profile',{}).get('pea',{}),**broker.get('duel',{}),**broker.get('facts',{})}
   if name=='tr':records['directPrice']=broker.get('fields',{}).get('directPrice',{})
   for key,proof in records.items():
    if name+'.'+key in issues:continue
    checked=proof.get('checkedAt')
    if not checked or (dt.date.fromisoformat(today)-dt.date.fromisoformat(checked)).days>=5:
     print(f'::warning title=Comparatif courtiers — {name}.{key}::Dernier contrôle {checked}, limite 7 jours. Vérifier la source et relancer la collecte.')
  renewed={name:sorted(key for key,r in o.get('duel',{}).items() if r['checkedAt']==today
           and name+'.'+key not in issues and '*.'+key not in issues) for name,o in baseline['brokers'].items()}
  print('Duel clauses:',json.dumps(renewed))
 baseline['sourceResolution']={'checkedAt':today,'documents':resolver.report}
 return baseline,failures,validated
def build_report(baseline, failures, validated, today, checked_at, report_stem):
 prefix = report_stem + ':'
 records = baseline['brokers']
 sources = {name: records[name] for name in validated}
 for name in ('bourso', 'fortuneo'):
  if name in validated and name+':extras' not in failures:
   sources[name+':extras'] = records[name]
 for key, (broker, field, _) in SUPPLEMENT_SOURCES.items():
  if key not in failures:
   sources[key] = records[broker]['fields'][field]
 for broker, record in records.items():
  for field, value in record.get('profile', {}).items():
   key = f'{broker}:profile:{field}'
   if value.get('checkedAt') == today and key not in failures:
    sources[key] = value
 successes = []
 for key, value in sorted(sources.items()):
  if key in failures:
   continue
  row = {'id': prefix+key}
  if value.get('sourceUrl'):
   row.update(checkedAt=checked_at.isoformat(), sourceUrl=value['sourceUrl'])
  if value.get('asOf'):
   row['asOf'] = value['asOf']
  successes.append(row)
 return {
  'observations': baseline, 'failures': failures, 'successfulSources': sorted(sources.keys() - failures.keys()),
  'contractResults': {
   'successes': successes,
   'errors': [
    {'id': prefix+key, 'name': records.get(key, {}).get('title', key), 'error': cause}
    for key, cause in failures.items()
   ],
  },
 }


def main():
 parser=argparse.ArgumentParser();parser.add_argument('--apply',action='store_true');parser.add_argument('--output',type=pathlib.Path,required=True);args=parser.parse_args()
 baseline=json.loads(DEST.read_text()) if DEST.exists() else {'schemaVersion':1,'brokers':{}}
 today=dt.datetime.now(dt.timezone.utc).date().isoformat()
 baseline,failures,validated=collect(baseline,today,duels=True)
 report = build_report(baseline, failures, validated, today, dt.datetime.now(dt.timezone.utc), args.output.stem)
 args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 if args.apply:
  tmp=DEST.with_suffix('.tmp');tmp.write_text(json.dumps(baseline,ensure_ascii=False,indent=2)+'\n');tmp.replace(DEST)
 print(json.dumps({'validated':len(validated),'brokers':validated,'retained':len(baseline['brokers'])-len(validated),'failures':failures},ensure_ascii=False));return bool(failures or baseline.get("duelFailures"))
if __name__=='__main__':raise SystemExit(__import__('producer_report_contract').run('collect_broker_tariffs', main))

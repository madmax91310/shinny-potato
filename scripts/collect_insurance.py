"""Collect named life-insurance contracts from public distributor publications."""
from accepted_wording import accepted_title
import argparse
import hashlib
import datetime as dt
import json
import math
import pathlib
import re
from bs4 import BeautifulSoup
from publication_periods import completed_year, annual_status
from collect_scpi import fetch, pdf_text, number, required

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'src/data/automated-insurance.json'
SUBSCRIPTION_CLOSURES = json.loads((ROOT / 'src/data/insurance-subscriptions.json').read_text())
BASE = 'https://www.linxea.com/assurance-vie/'
PRODUCTS = {
    'linxea-zen': {'name': 'Linxea Zen', 'insurer': 'Apicil', 'funds': [('Apicil Euroflex', 'Euroflex', 'fonds-euro/'), ('Apicil Euro Garanti', 'Apicil Euro Garanti', 'fonds-euro/')]},
    'linxea-vie': {'name': 'Linxea Vie', 'insurer': 'Generali', 'funds': [('Netissima', 'Netissima', 'fonds-euro/'), ('Eurossima', 'Eurossima', 'fonds-euro/')]},
    'linxea-spirit-2': {'name': 'Linxea Spirit 2', 'insurer': 'Spirica', 'funds': [
        ('Euro Nouvelle Génération', 'Nouvelle Génération', 'fonds-euro/'),
        ('Euro Objectif Climat', 'Objectif Climat', 'fonds-euro-linxea-spirit-2-euro-objectif-climat/')]},
    'linxea-avenir-2': {'name': 'Linxea Avenir 2', 'insurer': 'Suravenir', 'funds': [
        ('Suravenir Opportunités 2', 'Suravenir Opportunités 2', 'fonds-euro/'),
        ('Suravenir Rendement 2', 'Suravenir Rendement 2', 'fonds-euro/')]},
}

# The successor uses the existing distributor URL but has its own identity.
PRODUCTS['linxea-avenir-2-plus'] = {
    'name': 'Linxea Avenir 2+', 'insurer': 'Suravenir', 'sourceSlug': 'linxea-avenir-2',
    'funds': PRODUCTS['linxea-avenir-2']['funds'],
}
AVENIR_PLUS_FEES = 'https://www.linxea.com/document/contrat-linxea-avenir-2-plus-tableau-des-frais/'
VIE_FUND_PAGE = BASE + 'linxea-vie/supports-disponibles-sur-linxea-vie/fonds-euro/'
VERTESSIMA_NOTICE = 'https://docs.data2report.lu/documents/GeneraliFR/kideu/GEF000000346_fr_FR.pdf'


def contract_url(id_):
    return BASE + PRODUCTS[id_].get('sourceSlug', id_) + '/'


def qualify_avenir_plus(record, notice, url, today):
    text = re.sub(r'\s+', ' ', notice)
    required(r'Les frais du contrat LINXEA AVENIR 2\+ Contrat d.assurance-vie de type multisupport n°2284', text)
    stamp = required(r'Document mis à jour le (\d{2})/(\d{2})/(\d{4})', text)
    date = dt.date(int(stamp[3]), int(stamp[2]), int(stamp[1]))
    if not 0 <= (today - date).days <= 370:
        raise ValueError('Stale or future Avenir 2+ fee notice')
    checks = [
        (r'Montant minimal de versement initial ([\d,.]+) €', record['access']['initial']),
        (r'Support unités de compte ([\d,.]+) % frais maximal', record['fees']['units']),
        (r'Frais sur versement ([\d,.]+) %', record['fees']['subscription']),
        (r"Frais d'arbitrage Proportionnels ou forfaitaires ([\d,.]+) %", record['fees']['arbitrage']),
    ]
    for pattern, expected in checks:
        if abs(number(required(pattern, text)[1]) - expected) > .0001:
            raise ValueError('Avenir 2+ notice and distributor terms disagree')
    record['contractEvidence'] = {'contractNumber': '2284', 'sourceUrl': url,
        'asOf': date.isoformat(), 'checkedAt': today.isoformat(),
        'sha256': hashlib.sha256(notice.encode()).hexdigest()}
    record['fees']['sourceUrls'] = [record['sourceUrl'], url]


def plain(html):
    return re.sub(r'\s+', ' ', BeautifulSoup(html, 'html.parser').get_text(' ', strip=True))



class ContractSuperseded(ValueError):
    def __init__(self, evidence):
        super().__init__('Contract explicitly superseded: ' + evidence['successorName'])
        self.evidence = evidence


def check_contract_identity(soup, id_, today):
    config = PRODUCTS[id_]
    heading = soup.select_one('h1')
    actual = heading.get_text(' ', strip=True) if heading else ''
    if actual == config['name'] or accepted_title(id_, actual):
        return
    # Avenir 2+ is explicitly a successor, NOT a spelling variant of Avenir 2.
    # The previous figures remain archived and are never refreshed from 2+.
    canonical = soup.select_one('link[rel="canonical"]')
    hero = heading.find_parent('section') if heading else None
    if (id_ == 'linxea-avenir-2' and actual == 'Linxea Avenir 2+'
            and canonical and canonical.get('href') == contract_url(id_)
            and hero and 'Successeur de Linxea Avenir 2,' in hero.get_text(' ', strip=True)
            and 'géré par Suravenir' in plain(str(soup))):
        raise ContractSuperseded({'status': 'superseded', 'successorName': actual,
            'checkedAt': today.isoformat(), 'sourceUrl': contract_url(id_),
            'statement': 'Linxea Avenir 2+ — Successeur de Linxea Avenir 2',
            'sha256': hashlib.sha256(str(soup).encode()).hexdigest()})
    # Evidence for the reviewer: what the official page now declares instead of the name.
    hero_text = ' '.join(hero.get_text(' ', strip=True).split())[:160] if hero else ''
    raise ValueError(f"Wrong contract identity | attendu : « {config['name']} » ; titre actuel : « {actual[:80] or 'absent'} »"
                     f" ; canonique : {canonical.get('href') if canonical else 'absente'}"
                     + (f' ; en-tête : « {hero_text} »' if hero_text else ''))


def parse_contract(html, id_, today):
    config = PRODUCTS[id_]
    soup = BeautifulSoup(html, 'html.parser')
    check_contract_identity(soup, id_, today)
    notice = SUBSCRIPTION_CLOSURES.get(id_)
    if notice:
        canonical = soup.select('link[rel="canonical"]')
        heading = soup.select('h1')
        hero = heading[0].find_parent('section') if len(heading) == 1 else None
        if (hero and plain(str(heading[0])) == config['name']
                and len(canonical) == 1 and canonical[0].get('href') == notice['sourceUrl'] == contract_url(id_)
                and notice['statement'] in plain(str(hero)).replace("’", "'")):
            raise ValueError(config['name'] + ' fermé aux nouvelles souscriptions. Conditions historiques conservées.')
        raise ValueError('Avis de souscription absent ou modifié, requalifier avant toute reprise.')
    text = plain(html)
    if not any(config['insurer'].lower() in str(tag).lower() for tag in soup.select('img')):
        raise ValueError('Missing insurer identity')
    # Use only the contract column of the first tariff table, never market averages or simulations.
    table = soup.select_one('table')
    rows = {}
    for tr in table.select('tr'):
        cells = tr.select('td,th')
        if len(cells) >= 2:
            rows[plain(str(cells[0]))] = plain(str(cells[1]))
    def tariff(label):
        values = [v for k, v in rows.items() if re.fullmatch(label, k, re.I)]
        if len(values) != 1:
            raise ValueError('Missing/ambiguous contract tariff: ' + label)
        return number(required(r'^([\d,.]+)\s*%', values[0]).group(1))
    fees = {'subscription': tariff('Versement'), 'arbitrage': tariff('Arbitrage en ligne'),
            'units': tariff('Gestion des unités de compte / an'), 'etfTrade': tariff(r'Transactions ETF(?: / ETC)?\*?')}
    # Parse the explicit eligibility block, not the 20-year illustrative simulation.
    initial = number(required(r'Accessible dès ([\d ]+)€ de versement initial', text).group(1))
    free = number(required(r'Versement libre dès ([\d ]+)€', text).group(1))
    monthly = number(required(r'Versement programmé dès ([\d ]+)€/mois', text).group(1))
    heading = next((h for h in soup.select('h2') if 'supports disponibles' in h.get_text()), None)
    if not heading:
        raise ValueError('Missing support count')
    count = int(required(r'Plus de ([\d ]+) supports disponibles', plain(str(heading))).group(1).replace(' ', ''))
    hero = soup.select_one('h1').find_parent('section').get_text(' ', strip=True)
    required(r'ETF', hero); required(r'Private Equity', hero); required(r'SCPI', hero)
    supports = ['ETF', 'SCPI', 'private equity']
    if re.search(r'\bActions\b', hero):
        supports.append('actions en direct')
    return {'id': id_, 'name': config['name'], 'insurer': config['insurer'], 'distributor': 'Linxea',
            'checkedAt': today.isoformat(), 'sourceUrl': contract_url(id_),
            'fees': {**fees, 'sourceUrl': contract_url(id_), 'scope': 'Gestion libre, opérations en ligne ; hors frais des supports et garanties optionnelles.'},
            'access': {'initial': initial, 'free': free, 'monthly': monthly, 'sourceUrl': contract_url(id_)},
            'supports': {'minimumCount': count, 'categories': supports, 'sourceUrl': contract_url(id_)}, 'euroFunds': []}


def fund_returns(card, today):
    values = {}
    pattern = r'([\d,.]+)\s*%\s*(?:à\s*([\d,.]+)\s*%\s*)?(?:Net\s*(?:\*|\(\d+\))?\s*)?en\s*(\d{4})(?:\s*(selon la part (?:UC|en unités de compte) détenue))?'
    for match in re.finditer(pattern, card, re.I):
        year = int(match[3])
        if year < today.year:
            row = {'year': year, 'return': number(match[1])}
            if match[2]:
                if not match[4]: raise ValueError('Unqualified return range')
                row = {'year': year, 'returnMin': number(match[1]), 'returnMax': number(match[2]), 'condition': match[4]}
            if year in values and values[year] != row: raise ValueError('Conflicting historical rates')
            values[year] = row
    return [values[year] for year in sorted(values)[-3:]]


def parse_fund(html, id_, name, label, url, today, contract_html=None):
    text = plain(html)
    if id_ == 'linxea-avenir-2-plus':
        required(r'Fonctionnement des Fonds euros de Linxea Avenir 2 / Avenir 2\+', text)
    # Restrict return parsing to the named fund card before its risk/method notes.
    card = required(r'LE FONDS EUROS ' + re.escape(label) + r' (.*?)(?:Les rendements passés|Les performances passées|\(1\) Net de frais|\* Taux de)', text).group(1)
    years = fund_returns(card, today)
    year = completed_year([r['year'] for r in years],today)
    max_allocation = number(required(r'Accessible à ([\d,.]+)\s*%', card).group(1)) if 'Accessible à' in card else None
    valid_until = None
    notes = None
    ceiling_evidence = None
    if id_ in ('linxea-zen', 'linxea-vie'):
        body = (text if id_ == 'linxea-vie' and label == 'Netissima' else
                required(r'Fonctionnement des Fonds euros de ' + re.escape(PRODUCTS[id_]['name']) + r'(.*)', text)[1])
        body_label = name if id_ == 'linxea-zen' else label
        body = required(re.escape(body_label) + r' Stratégie d’investissement (.*?)(?:Documents applicables|Besoin de conseils)', body).group(1)
        required(r'Arbitrages', body)
        ceiling = None
        if id_ == 'linxea-zen':
            max_allocation = number(required(r'^([\d,.]+)\s*% en fonds', card).group(1))
            clause = required(r'Ce fonds en euros est accessible sans limite de montant et sans conditions d’unités de compte', body).group(0)
            ceiling_evidence = {'status':'unlimited', 'checkedAt':today.isoformat(),
                'sourceUrl':url, 'statement':clause,
                'scope':'Souscriptions, versements complémentaires et programmés',
                'sha256':hashlib.sha256(html.encode()).hexdigest()}
            if label == 'Euroflex':
                management = number(required(r'([\d,.]+)\s*% de frais de gestion annuel', body).group(1))
                guarantee = number(required(r'Garantie en capital à hauteur de ([\d,.]+)\s*%', body).group(1))
                penalty = number(required(r'([\d,.]+)\s*% de pénalité en cas d’arbitrage', body).group(1))
                required(r'rachat total en cours d’année entraîne la perte de tout droit', body)
                operations = f'Versements et arbitrages sans quota d’unités de compte ; {penalty:g} % de pénalité pour un arbitrage vers Apicil Euro Garanti.'
                notes = 'Un rachat total en cours d’année fait perdre la participation aux bénéfices de fin d’année. Le rendement 2025 inclut le complément versé à tous les clients, distinct des offres sous conditions de versement.'
            else:
                management = number(required(r'([\d,.]+)\s*% par an de frais de gestion', body).group(1))
                required(r'Garantie en capital brute de frais de gestion', body)
                guarantee = 100 - management
                required(r'après le 26/10/2020.*?rachat partiel ou total.*?perte de tout droit', body)
                operations = 'Versements et arbitrages sans quota d’unités de compte.'
                notes = 'Pour les contrats souscrits après le 26/10/2020, un rachat en cours d’année fait perdre la participation aux bénéfices sur la quote-part rachetée.'
        else:
            management = number(required(r'([\d,.]+)\s*% par an de frais de gestion pour les contrats ouverts après 2017', body).group(1))
            max_allocation = number(required(r'Accessible à ([\d,.]+)\s*%', card).group(1)) if label == 'Netissima' else number(required(r'représenter ([\d,.]+)\s*% de vos investissements', body).group(1))
            guarantee = None
            if label == 'Netissima':
                guarantee = number(required(r'capital est garanti à hauteur de ([\d,.]+)\s*%', plain(contract_html or '')).group(1))
                stamp = required(r'sans conditions d’unités de compte jusqu’au (\d{2})/(\d{2})/(\d{4})', body)
                valid_until = '-'.join([stamp[3],stamp[2],stamp[1]])
                if dt.date.fromisoformat(valid_until) < today: raise ValueError('Expired fund access conditions')
                clause = required(r'ce fonds en euros est accessible sans limite de montant et sans conditions d’unités de compte jusqu’au \d{2}/\d{2}/\d{4}', body).group(0)
                ceiling_evidence = {'status':'unlimited', 'checkedAt':today.isoformat(),
                    'sourceUrl':url, 'statement':clause, 'validUntil':valid_until,
                    'scope':'Souscriptions, versements libres et programmés',
                    'sha256':hashlib.sha256(html.encode()).hexdigest()}
                operations = f'Versements sans quota d’unités de compte jusqu’au {stamp[0].split("jusqu’au ")[1]} ; arbitrages éligibles.'
            else:
                opening = number(required(r'entre 0 et ([\d ]+) euros l’année civile de votre souscription', card).group(1))
                following = number(required(r'entre 0 et ([\d ]+) euros par année civile les années suivantes', card).group(1))
                required(r'Assureur communiquera.*?montant maximum', card)
                clause = required(r'Le montant que vous pourrez investir.*?L’Assureur communiquera.*?Eurossima\.', card).group(0)
                ceiling_evidence = {'status':'insurer-defined', 'checkedAt':today.isoformat(),
                    'sourceUrl':url, 'statement':clause,
                    'scope':'Versements initiaux, libres et programmés ; année civile',
                    'openingYearUpperBound':opening, 'followingYearUpperBound':following,
                    'sha256':hashlib.sha256(html.encode()).hexdigest()}
                operations = f'Plafond annuel fixé par l’assureur, au plus {opening:g} € l’année de souscription et {following:g} € les années suivantes ; versements et arbitrages éligibles.'
            required(r'rachat total.*?Taux Minimum Garanti', body)
            notes = 'Nouveaux contrats : frais applicables aux ouvertures après 2017. En cas de rachat total en cours d’année, le taux appliqué est le Taux Minimum Garanti.'
    elif id_ == 'linxea-spirit-2':
        guarantee = number(required(r'garantie (?:nette de frais de gestion |en capital annuelle )de ([\d,.]+)\s*%', text).group(1))
        management = number(required(r'frais de gestion de ([\d,.]+)\s*%', text).group(1))
        if name == 'Euro Objectif Climat':
            required(r'Gestion libre UNIQUEMENT', text)
            ceiling = number(required(r'Plafond d.investissement par contrat\s*:\s*([\d,.]+)M€', text).group(1)) * 1_000_000
            max_allocation = 100
            operations = 'Gestion libre ; versement initial, versements complémentaires et programmés.'
        else:
            required(r'sans conditions d’unités de compte', text)
            ceiling = number(required(r'jusqu’à ([\d,.]+) millions d’euros', text).group(1)) * 1_000_000
            operations = 'Versements et arbitrages ; sans quota d’unités de compte.'
    else:
        body = required(r'Fonctionnement des Fonds euros de Linxea Avenir 2(.*)', text).group(1)
        body = body.split(label, 1)[1]
        if label == 'Suravenir Opportunités 2':
            body = body.split('Suravenir Rendement 2', 1)[0]
        guarantee = number(required(r'Garantie en capital à hauteur de ([\d,.]+)\s*%', body).group(1)) if label == 'Suravenir Opportunités 2' else 100 - number(required(r'([\d,.]+)\s*% par an de frais de gestion', body).group(1))
        management = number(required(r'([\d,.]+)\s*% maximum par an de frais de gestion', body).group(1)) if label == 'Suravenir Opportunités 2' else number(required(r'([\d,.]+)\s*% par an de frais de gestion', body).group(1))
        if label == 'Suravenir Opportunités 2':
            required(r'arbitrage sortant', body)
            operations = 'Versements uniquement à l’entrée ; arbitrages sortants possibles.'
        else:
            quota = number(required(r'minimum de ([\d,.]+)\s*% en unités de compte', body).group(1))
            if quota != 100 - max_allocation: raise ValueError('Conflicting allocation conditions')
            operations = f'Au moins {100-max_allocation:g} % en unités de compte non garanties ; arbitrages possibles.'
        if id_ == 'linxea-avenir-2-plus':
            notes = 'Historique des fonds euros communs à Avenir 2 et Avenir 2+ ; ces rendements ne constituent pas un historique du nouveau contrat.'
        ceiling = None
        condition = r'et sans conditions d’unités de compte' if label == 'Suravenir Opportunités 2' else r'avec un minimum de [\d,.]+ % en unités de compte qui présentent un risque de perte en capital'
        clause = required(r'Ce fonds en euros est accessible sans limite de montant ' + condition, body).group(0)
        ceiling_evidence = {'status':'unlimited', 'checkedAt':today.isoformat(),
            'sourceUrl':url, 'statement':clause,
            'scope':'Souscriptions, versements complémentaires et programmés',
            **({'minimumUnits':quota} if label == 'Suravenir Rendement 2' else {}),
            'sha256':hashlib.sha256(html.encode()).hexdigest()}
    return {'name': name, 'years': years, 'asOf': f'{year}-12-31', 'guarantee': guarantee,
            'managementFeeMax': management, 'maxAllocation': max_allocation, 'ceiling': ceiling,
            **({'ceilingEvidence':ceiling_evidence} if ceiling_evidence else {}),
            'operations': operations, 'notes': notes, 'accessValidUntil': valid_until, 'sourceUrls': [url] + ([BASE+id_+'/'] if id_ == 'linxea-vie' and label == 'Netissima' else []), 'sourceUrl': url}


def parse_vertessima(html, url, notice, today):
    text, document = plain(html), re.sub(r'\s+', ' ', notice)
    stamp = required(r'Option d.investissement sous-jacente Fonds Vertessima Publié le\s*:\s*(\d{2})/(\d{2})/(\d{4})', document)
    doc_date = dt.date(int(stamp[3]), int(stamp[2]), int(stamp[1]))
    required(r'Fonds en euros Objectifs Le fonds en euros Vertessima', document)
    required(r'garantie en capital égale à la somme des montant[s]? nets investis, déduction faite de tous frais afférents au contrat', document)
    required(r'Generali Vie', document)
    if doc_date > today:
        raise ValueError('Future Vertessima KID')
    card = required(r'LE FONDS EUROS Vertessima (.*?)(?=LE FONDS EUROS Netissima)', text)[1]
    years = fund_returns(card.split('(1) Net de frais', 1)[0], today)
    body = required(r'Vertessima Stratégie d’investissement (.*?)Documents applicables', text)[1]
    clause = required(r"ce fonds en euros est accessible sans limite de montant et sans conditions d['’]unités de compte jusqu['’]au (\d{2})/(\d{2})/(\d{4})", body)
    until = dt.date(int(clause[3]), int(clause[2]), int(clause[1]))
    if until < today:
        raise ValueError('Expired Vertessima access conditions')
    management = number(required(r'([\d,.]+)\s*% par an de frais de gestion', body)[1])
    required(r'Arbitrages en sortie uniquement', body)
    required(r'rachat total.*?Taux Minimum Garanti', body)
    return {'name':'Vertessima', 'years':years, 'asOf':f"{years[-1]['year']}-12-31" if years else None,
            'guarantee':None, 'managementFeeMax':management, 'maxAllocation':100, 'ceiling':None,
            'ceilingEvidence':{'status':'unlimited','checkedAt':today.isoformat(), 'sourceUrl':url,
                'statement':clause[0], 'scope':'Souscriptions, versements libres et programmés',
                'validUntil':until.isoformat(), 'sha256':hashlib.sha256(html.encode()).hexdigest()},
            'accessValidUntil':until.isoformat(), 'operations':'Versements libres ou programmés ; arbitrages en sortie uniquement.',
            'sourceUrls':[url,VERTESSIMA_NOTICE], 'sourceUrl':url,
            'fundEvidence':{'documentDate':doc_date.isoformat(), 'sourceUrl':VERTESSIMA_NOTICE,
                            'sha256':hashlib.sha256(notice.encode()).hexdigest()}}


def validate(record, today):
    def finite(value, low, high):
        return isinstance(value, (int,float)) and math.isfinite(value) and low <= value <= high
    if not all(finite(v, 0, 5) for k,v in record['fees'].items() if k in ('subscription','arbitrage','units','etfTrade')):
        raise ValueError('Invalid insurance fee')
    if not all(finite(v, 1, 1_000_000) for k,v in record['access'].items() if k != 'sourceUrl'):
        raise ValueError('Invalid access amount')
    if not finite(record['supports']['minimumCount'], 1, 10000) or not 1 <= len(record['euroFunds']) <= 5 or len({f['name'] for f in record['euroFunds']}) != len(record['euroFunds']):
        raise ValueError('Incomplete contract')
    closure = record.get('eurossimaClosure')
    if closure and (record['id'] != 'linxea-vie' or closure.get('sourceUrl') != VIE_FUND_PAGE
            or not re.fullmatch(r'[a-f0-9]{64}',closure.get('sha256',''))
            or dt.date.fromisoformat(closure.get('checkedAt','')) > today
            or 'Non disponible aux nouvelles souscriptions' not in closure.get('statement','')):
        raise ValueError('Invalid Eurossima closure evidence')
    for fund in record['euroFunds']:
        evidence = fund.get('ceilingEvidence')
        if evidence and (evidence.get('status') not in ('unlimited', 'insurer-defined') or fund.get('ceiling') is not None
                or not evidence.get('statement') or not evidence.get('scope')
                or evidence.get('sourceUrl') not in fund.get('sourceUrls', [])
                or dt.date.fromisoformat(evidence.get('checkedAt', '')) > today
                or not re.fullmatch(r'[a-f0-9]{64}', evidence.get('sha256', ''))):
            raise ValueError('Invalid unlimited ceiling evidence')
        if evidence:
            if evidence.get('validUntil') and (evidence['status'] != 'unlimited' or evidence['validUntil'] != fund.get('accessValidUntil')):
                raise ValueError('Ceiling and access expiry disagree')
            if evidence.get('minimumUnits') is not None and (not finite(evidence['minimumUnits'],0,100) or evidence['minimumUnits'] != 100-fund['maxAllocation']):
                raise ValueError('Ceiling and unit allocation disagree')
            if evidence['status'] == 'insurer-defined' and not all(finite(evidence.get(key),0,1_000_000_000) for key in ('openingYearUpperBound','followingYearUpperBound')):
                raise ValueError('Invalid conditional ceiling bounds')
        years = fund['years']
        publication_pending = (record['id'] == 'linxea-vie' and fund['name'] == 'Vertessima'
                               and fund.get('fundEvidence') and not years and fund['asOf'] is None)
        if publication_pending:
            doc = fund['fundEvidence']
            day = dt.date.fromisoformat(fund.get('firstFundEvidence',doc)['documentDate'])
            if (not day <= today or (today.year > day.year and (today.year != day.year+1 or today.month > 6))
                    or doc.get('sourceUrl') != VERTESSIMA_NOTICE or not re.fullmatch(r'[a-f0-9]{64}', doc.get('sha256',''))
                    or not finite(fund.get('guarantee'),90,100) or not finite(fund.get('managementFeeMax'),0,5)
                    or not finite(fund.get('maxAllocation'),0,100) or not evidence):
                raise ValueError('Missing qualified Vertessima annual publication or fund evidence')
            fund['publication'] = {'latestPublishedYear':None,'expectedYear':day.year,'awaitingPublication':True}
            continue
        year = completed_year([y['year'] for y in years],today)
        if years != sorted(years,key=lambda y:y['year']) or fund['asOf'] != f'{year}-12-31':
            raise ValueError('Annual fund date/columns disagree')
        fund['publication'] = annual_status(year,today)
        if any(not finite(y.get('return', y.get('returnMin')), -10, 15) or ('returnMax' in y and (not finite(y['returnMax'], y['returnMin'], 15) or not y.get('condition'))) for y in years) or (fund['guarantee'] is not None and not finite(fund['guarantee'], 90, 100)) or (fund['maxAllocation'] is not None and not finite(fund['maxAllocation'], 0, 100)) or not finite(fund['managementFeeMax'], 0, 5):
            raise ValueError('Invalid fund data')
        for year in years:
            if year.get('tiers'):
                tiers=year['tiers']
                if any(not finite(r['return'],-10,15) or not r.get('condition') or not r.get('encours') for r in tiers) or min(r['return'] for r in tiers)!=year['returnMin'] or max(r['return'] for r in tiers)!=year['returnMax']:
                    raise ValueError('Unqualified or inconsistent return tiers')
        if dt.date.fromisoformat(fund['asOf']) > today:
            raise ValueError('Future fund year')
    return record


def collect(id_, today):
    contract_html = fetch(contract_url(id_)).decode()
    record = parse_contract(contract_html, id_, today)
    cache = {}
    if id_ == 'linxea-vie':
        url = VIE_FUND_PAGE
        html = cache[url] = fetch(url).decode()
        text = plain(html)
        if 'Le fonds en euros Eurossima Ce fonds en euros historique de Generali Vie' in text:
            statement = required(r'Le fonds en euros Eurossima Ce fonds en euros historique de Generali Vie.{1,500}?\(Non disponible aux nouvelles souscriptions\)', text)[0]
            links = {a['href'] for a in BeautifulSoup(html,'html.parser').select('a[href]')}
            if VERTESSIMA_NOTICE not in links:
                raise ValueError('Missing exact Vertessima notice link')
            record['euroFunds'] = [parse_fund(html,id_,'Netissima','Netissima',url,today,contract_html),
                parse_vertessima(html,url,pdf_text(fetch(VERTESSIMA_NOTICE), layout=False),today)]
            record['eurossimaClosure'] = {'checkedAt':today.isoformat(),'sourceUrl':url,'statement':statement,
                                          'sha256':hashlib.sha256(html.encode()).hexdigest()}
            notice_url = vie_notice_url(contract_html)
            qualify_vie_guarantees(record,pdf_text(fetch(notice_url), layout=False),notice_url)
            return validate(record,today)
    for name,label,suffix in PRODUCTS[id_]['funds']:
        slug = PRODUCTS[id_].get('sourceSlug', id_)
        url = contract_url(id_)+'supports-disponibles-sur-'+slug+'/'+suffix
        if url not in cache:
            cache[url] = fetch(url).decode()
        record['euroFunds'].append(parse_fund(cache[url],id_,name,label,url,today,contract_html))
    if id_ == 'linxea-avenir-2-plus':
        if AVENIR_PLUS_FEES not in contract_html:
            raise ValueError('Missing exact Avenir 2+ fee notice link')
        qualify_avenir_plus(record, pdf_text(fetch(AVENIR_PLUS_FEES), layout=False), AVENIR_PLUS_FEES, today)
    if id_ == 'linxea-vie':
        url = vie_notice_url(contract_html)
        qualify_vie_guarantees(record, pdf_text(fetch(url), layout=False), url)
    return validate(record,today)


def vie_notice_url(html):
    links = {a['href'] for a in BeautifulSoup(html, 'html.parser').select('a[href]')
             if re.fullmatch(r'conditions générales du contrat', a.get_text(' ', strip=True), re.I)}
    if len(links) != 1:
        raise ValueError('Missing/ambiguous Linxea Vie contract notice')
    import urllib.parse
    url = urllib.parse.urljoin(BASE, links.pop())
    if urllib.parse.urlparse(url).scheme != 'https' or urllib.parse.urlparse(url).hostname != 'www.linxea.com':
        raise ValueError('Unexpected Linxea Vie notice host')
    return url


def qualify_vie_guarantees(record, notice, url):
    # Scope the evidence to the essential contract provisions, not the UC or
    # growth-fund guarantees, nor the illustrative redemption tables.
    text = re.sub(r'\s+', ' ', notice.replace('\x07', ''))
    block = required(r'Dispositions essentielles du contrat(.*?)Sommaire', text)[1]
    required(r'Linxea Vie est un contrat.*?Generali Vie', text)
    required(r'Pour la partie des droits exprimés en euros\s*:\s*le contrat comporte une garantie en capital qui est au moins égale aux sommes versées, nettes de frais', block)
    fees = required(r'Frais de gestion sur le\(s\) (?:fonds|support\(s\)) en euros\s*:(.*?)Frais de gestion sur le fonds croissance', block)[1]
    for fund in record['euroFunds']:
        match = required(r'([\d ,]+)\s*% maximum par an de la provision mathématique (?:du contrat|de l[’\']adhésion) libellée en euros sur le fonds en euros ' + re.escape(fund['name']), fees)
        management = number(match[1])
        if abs(management - fund['managementFeeMax']) > .001:
            raise ValueError('Notice and distributor fund fees disagree')
        guarantee = round(100 - management, 4)
        if fund['guarantee'] is not None and abs(fund['guarantee'] - guarantee) > .001:
            raise ValueError('Notice and distributor fund guarantees disagree')
        fund['guarantee'] = guarantee
        fee_label = f'{management:g}'.replace('.', ',')
        fund['guaranteeBasis'] = f'Minimum annuel calculé à partir de la garantie contractuelle brute et de {fee_label} % de frais maximaux ; hors garantie optionnelle décès. Le capital garanti se réduit chaque année des frais.'
        fund['sourceUrls'] = list(dict.fromkeys([*fund['sourceUrls'], url]))


def refresh(previous, adapters, today, clock=None):
    clock = clock or (lambda: dt.datetime.now(dt.timezone.utc))
    records = {r['id']:r for r in previous.get('records',[])}
    observations=[]
    for id_, adapter in adapters.items():
        attempted_at=clock().isoformat()
        try:
            record=adapter(today)
            old=records.get(id_)
            if old:
                before_by_name={f['name']:f for f in old['euroFunds']}
                active_names={f['name'] for f in record['euroFunds']}
                archive=old.get('archivedEuroFunds',[])
                closure=record.get('eurossimaClosure')
                if set(before_by_name) != active_names:
                    if not (id_=='linxea-vie' and set(before_by_name)=={'Netissima','Eurossima'}
                            and active_names=={'Netissima','Vertessima'} and closure
                            and 'Non disponible aux nouvelles souscriptions' in closure.get('statement','')):
                        raise ValueError('Published fund catalogue changed; qualification required')
                    archive=[{**before_by_name['Eurossima'],'lastQualifiedAt':old['checkedAt']}]
                if archive:
                    if not closure:
                        raise ValueError('Eurossima closure evidence disappeared')
                    record['archivedEuroFunds']=archive
                for fund in record['euroFunds']:
                    before = before_by_name.get(fund['name'])
                    if not before:
                        continue
                    if before['asOf'] and (not fund['asOf'] or fund['asOf'] < before['asOf']):
                        raise ValueError('Source year regressed')
                    if fund['name']=='Vertessima' and before.get('fundEvidence'):
                        first = before.get('firstFundEvidence',before['fundEvidence'])
                        if first != fund.get('fundEvidence'):
                            fund['firstFundEvidence'] = first
                    if before.get('ceilingEvidence') and not fund.get('ceilingEvidence') and fund.get('ceiling') is None:
                        raise ValueError('Qualified unlimited ceiling disappeared: ' + fund['name'])
                    for field in ('guarantee', 'maxAllocation', 'ceiling', 'accessValidUntil'):
                        if before.get(field) is not None and fund.get(field) is None:
                            raise ValueError('Qualified fund condition disappeared: ' + fund['name'] + ' / ' + field)
            validated=validate(record,today)
            receipt={'id':id_,'name':record['name'],'status':'success','attemptedAt':attempted_at,
                     'checkedAt':clock().isoformat(),'sourceUrl':validated['sourceUrl']}
            records[id_]=validated
            observations.append(receipt)
        except ContractSuperseded as error:
            if id_ not in records:
                observations.append({'id':id_, 'status':'failure', 'attemptedAt':attempted_at, 'reason':str(error)})
                continue
            records[id_] = {**records[id_], 'availability': error.evidence}
            observations.append({'id':id_, 'name':records[id_]['name'], 'status':'superseded',
                'attemptedAt':attempted_at,'reason':str(error), 'successorName':error.evidence['successorName']})
        except Exception as error:
            observations.append({'id':id_,'name':records.get(id_,{}).get('name',id_),'status':'failure',
                'attemptedAt':attempted_at,'reason':str(error)[:250]})
    return {'records':list(records.values())},observations


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--apply',action='store_true');parser.add_argument('--output',type=pathlib.Path)
    args=parser.parse_args();today=dt.date.today()
    previous=json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {'records':[]}
    from collect_other_insurance import PRODUCTS as OTHER_PRODUCTS, collect as collect_other
    adapters={id_:lambda day,key=id_:collect(key,day) for id_ in PRODUCTS}
    adapters.update({id_:lambda day,key=id_:collect_other(key,day) for id_ in OTHER_PRODUCTS})
    result,observations=refresh(previous,adapters,today)
    if args.apply:OUTPUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    report={'observations':observations}
    if args.output:args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False));return int(any(o['status']=='failure' for o in observations))

if __name__=='__main__':raise SystemExit(__import__('producer_report_contract').run('collect_insurance', main))

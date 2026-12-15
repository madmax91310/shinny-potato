"""Requalify the extra terms used in broker duels, separately from the price grid."""
import hashlib
import re
from dataclasses import dataclass
from urllib.parse import urlsplit
from bs4 import BeautifulSoup

AMF = 'https://www.amf-france.org/fr/le-mediateur/journal-de-bord-du-mediateur/dossiers-du-mois/plafonnement-des-frais-de-transaction-sur-un-pea-le-canal-de-transmission-dun-ordre-ne-suffit-pas'
US = 'https://www.interactivebrokers.ie/en/pricing/commissions-stocks.php?re=amer'
FRACTIONS = 'https://www.interactivebrokers.ie/en/trading/fractional-trading.php'
TR = 'https://assets.traderepublic.com/assets/files/CA_FR-en-fr.pdf'
PEPS = 'https://www.help.saxo/hc/fr-fr/articles/7392487859357-Le-Plan-Epargne-Programm%C3%A9-de-Saxo'

@dataclass(frozen=True)
class Clause:
    broker: str
    key: str
    scope: str
    values: dict
    # Each pair delimits a unique, previously reviewed passage. Include both ends.
    windows: tuple
    url: str = ''

RULES = (
    Clause('bourso','minimum','Découverte · achats actions Euronext hors BoursoMarkets, PEA et CTO',
           dict(pea=100,cto=20),(
        ('CTO (hors boursomarkets) Montant d’ordre minimum à l’achat - Action Euronext','20 € Montant d’ordre minimum à l’achat - Bourses Européennes'),
        ('PEA ; PEA 18-25 ans et PEA-PME (hors boursomarkets) Montant d’ordre minimum à l’achat - Action Euronext','100 € Montant d’ordre minimum à l’achat - Bourses Européennes'))),
    Clause('bourso','us','Découverte · CTO particulier, Bourses américaines',
           dict(fee=6.95,threshold=6000,rate=.12,buyMinimum=20),(
        ('bourses américaines (hors CTO Business)','Taux de change hors zone Euro'),
        ('Montant d’ordre minimum à l’achat - Bourses Américaines','20 € Montant d’ordre minimum à l’achat - Obligations'))),
    Clause('fortuneo','us','Starter · NYSE/Nasdaq, colonne 1 et courtier étranger',
           dict(rate=.20,minimum=20,thirdParty=30),(
        ('TARIF STARTER TARIF PROGRESS TARIF TRADER PRO','AU CHOIX(1)'),
        ('Marchés US (American Stock','Exchange et Nasdaq) Marchés Allemand'))),
    Clause('fortuneo','account','Starter · tenue de compte et garde',dict(fee=0),(
        ('Droits de garde GRATUIT Frais de tenue de compte','GRATUIT Frais de courtage'),)),
    Clause('saxo','us','Classic · Nasdaq et NYSE en USD',dict(rate=.08,minimumUsd=1),(
        ('Amérique du Nord Marché Boursier / Bourse CLASSIC PLATINUM VIP NASDAQ, NYSE & AMEX','Marchés OTC (Pink'),)),
    Clause('xtb','inactivity','CTO · absence de position, activité et dépôt, exception PEA et compte lié',
           dict(monthly=10,tradingDays=365,depositDays=90),(
        ('Uniquement si les conditions ci-dessous sont remplies','ou d’un compte lié à un PEA (Plan d’Épargne en Actions).'),)),
    Clause('xtb','custody','OMI · moyenne quotidienne, prélèvement mensuel',dict(monthly=True),(
        ('Frais de garde8) 0,02% par an','supérieur à 250 000 EUR 3)'),)),
    Clause('saxo','whole','PEPS · parts entières uniquement',dict(whole=True),(
        ('nous ne vous proposons pas la possibilité','fractions d’ETFs ou d’OPCVM.'),),PEPS),
    Clause('ibkr','us','United States · Fixed SmartRouting, actions entières, frais réglementaires',
           dict(perShareUsd=.005,minimumUsd=1,cap=1),(
        ('UNITED STATES Monthly Volume (shares)','Pass-Through Fees Regulatory Fees Fractional Shares'),),US),
    Clause('ibkr','fractions','CTO · Fractional trading, eligible stocks',dict(eligible=True),(
        ('Own fractions of eligible stocks','Start Fractional Trading'),),FRACTIONS),
    Clause('tr','fractions','Contrat France X · copropriété sur CTO',dict(coOwnership=True),(
        ('Fractions of a financial instrument may','and the Customer becomes part of a co-ownership'),),TR),
    Clause('*','cap','AMF · PEA, actions cotées UE, exécution intégralement dématérialisée',dict(rate=.5),(
        ('Frais de transaction Limités à','hors Union européenne et Espace économique européen'),
        ('il est nécessaire que la transaction soit','par voie dématérialisée jusqu’à son exécution.')),AMF),
)

def compact(text):
    return re.sub(r'[\s\u200b\xad]+','', text.replace('’',"'")).casefold()

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()

def extract(rule, document):
    text = str(document)
    if rule.url and rule.url != TR:
        if not re.search(r'</html\s*>',text,re.I):
            raise ValueError('HTML incomplet')
        text = BeautifulSoup(text,'html.parser').get_text(' ',strip=True)
    body = compact(text)
    excerpts = []
    for left,right in rule.windows:
        start,end = compact(left),compact(right)
        if body.count(start)!=1 or end not in body.split(start,1)[1]:
            raise ValueError('clause absente, incomplète ou ambiguë : '+left)
        excerpt = start+body.split(start,1)[1].split(end,1)[0]+end
        excerpts.append(excerpt)
    return digest('\n'.join(excerpts))

def qualify(rule, doc, day, effect, previous):
    url = doc.source_url
    if rule.url and url != rule.url:
        raise ValueError('source finale différente de la source officielle attendue')
    hosts = {'fortuneo': ('www.fortuneo.fr',), 'bourso': ('www.boursobank.com',),
             'saxo': ('www.home.saxo',), 'xtb': ('www.xtb.com','xtb.com','xas-new-cdn.xtb.com')}
    if not rule.url and rule.broker == 'xtb' and urlsplit(url).hostname == 'document-assets.xtb.com':
        from broker_document_sources import xtb_tariff_url
        if not xtb_tariff_url(url):
            raise ValueError('URL tarifaire invalide')
    elif not rule.url and (urlsplit(url).scheme!='https' or urlsplit(url).hostname not in hosts[rule.broker]):
        raise ValueError('URL tarifaire invalide')
    if effect and (effect>day or effect<(previous.get('asOf') or '')):
        raise ValueError('date future ou régression de la grille')
    fingerprint = extract(rule,doc)
    if fingerprint != REVIEWED[rule.broker+'.'+rule.key]:
        raise ValueError('changement du contenu ou des conditions, revue nécessaire')
    return dict(checkedAt=day,asOf=effect,sourceUrl=url,scope=rule.scope,
                values=rule.values,sha256=digest(doc),clauseSha256=fingerprint)

def renew(brokers, today, fetch, sources, validated):
    errors = {}
    for rule in RULES:
        ids = list(brokers) if rule.broker=='*' else [rule.broker]
        try:
            if rule.url:
                doc = fetch(rule.url)
                effect = None
            else:
                if rule.broker not in validated:
                    raise ValueError('grille principale non qualifiée')
                grid = brokers[rule.broker]
                doc = fetch(sources[rule.broker])
                if doc.source_url != grid['sourceUrl'] or digest(doc)!=grid['sha256']:
                    raise ValueError('document différent de la grille qualifiée')
                effect = grid['asOf']
            for name in ids:
                previous = brokers[name].setdefault('duel',{}).get(rule.key,{})
                try:
                    proof = qualify(rule,doc,today,effect,previous)
                except ValueError as exc:
                    # A downloaded but inconsistent clause overrides the grace
                    # period. Keep the prior evidence for investigation only.
                    for affected in ids:
                        old = brokers[affected].get('duel',{}).get(rule.key)
                        if old:
                            old['suspended'] = str(exc)
                    raise
                brokers[name]['duel'][rule.key] = proof
        except Exception as error:
            errors[rule.broker+'.'+rule.key] = str(error)[:350]
    return errors

# Reviewed normalized passages, never updated by a collection or a build.
REVIEWED = {
    'bourso.minimum': 'ebdc03e0596fd7a617b5ab7ed869cbff90cfa610df851cc1988667c645535603',
    'bourso.us': '0a2d9ac33f0034359dc08dd080345979ea9690306483bf5d30010e9115460435',
    'fortuneo.us': '1a29804fdab69709d647c50f51b296bc3480572fd6bb05b3493ad6d88b93c72d',
    'fortuneo.account': 'ed977cca90312e657e6e13dff6cf2db876edec1eba6807a056918d62a536a246',
    'saxo.us': 'a65e0bfdd606432a27b59f61c4e2a5cff8855909fa2e3230e7ef0b3f269ac75a',
    'xtb.inactivity': '63d74076421fb80135047855acfd607af6f73078b6751116a1bf370496e3a881',
    'xtb.custody': '66d909fb5b8c6c47603008932161d547af8005680eb8264fe4866bfdb0e24e76',
    'saxo.whole': 'd432e4628b4dabbe68569dab6ad137e363ae87e238cac469a210aec18aa3021e',
    'ibkr.us': 'df0fba003c38471faa73a8b0b6f0c358045eff336c578984a3f48b2a0d50aa14',
    'ibkr.fractions': '130d138844a1d30cafd018049f4169cdf20495328bccd1c34c7bf9b6f8b65ebf',
    'tr.fractions': 'a87cf7f4e88e02030e7399eebc08d527dc103ff7b6a2fbd58b502db6d6b2902e',
    '*.cap': 'a49dcdb8c5b99487364c241e53d7581f61a6803d4acf275077b79eec9587ce42',
}

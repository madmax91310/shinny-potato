"""Independent, scoped extractions for X. Never renew an absent or ambiguous clause."""
import datetime as dt
import hashlib
import re
from broker_profiles import clean, SOURCES as PROFILE
from fortuneo_amundi_offer import ELIGIBLE

PLAN = 'https://www.boursobank.com/bourse/plan-epargne'
FAQ = 'https://www.boursobank.com/aide-en-ligne/bourse/plan-d-epargne/question/quels-sont-les-frais-associes-au-plan-d-epargne-41162016'
NUMBER = r'(?:\d{1,3}(?: \d{3})+|\d+)(?:[,.]\d+)?'


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def match(pattern, text):
    hits = list(re.finditer(pattern, text))
    if len(hits) != 1:
        raise ValueError(f'Clause absente ou ambiguë ({len(hits)} correspondances)')
    return hits[0]


def extract(doc, pattern, units, scope, today, edition=None):
    if edition and edition > today:
        raise ValueError('Édition future')
    text = clean(doc)
    hit = match(pattern.replace('#', '(' + NUMBER + ')'), text)
    if len(units) != len(hit.groups()):
        raise ValueError('Nombre de colonnes incohérent')
    values = {key:float(raw.replace(' ','').replace(',','.')) for key,raw in zip(units,hit.groups())}
    if any(not 0 <= v <= (100 if units[k]=='%' else 1e7) for k,v in values.items()):
        raise ValueError('Valeur hors limites')
    pages = doc.split('\f')
    page = next((i for i,p in enumerate(pages,1) if hit[0] in clean(p)),None) if len(pages)>1 else None
    return dict(sourceUrl=doc.source_url,sha256=digest(doc),asOf=edition,checkedAt=today,
                reviewBy=(dt.date.fromisoformat(today)+dt.timedelta(days=5)).isoformat(),
                page=page,scope=scope,statement=hit[0],clauseSha256=digest(hit[0]),values=values,units=units)


# The order of named units is the order of the columns, including non-reference plans.
GRIDS = {
 'bd': {
    'europe': (r'LONDRES \(LSE\) \| FRANCFORT \(Xetra\) #%, min\. # €\* ESPAGNE \(Madrid\) \| SUISSE \(Virt-x,SWX\) \| PORTUGAL \(Euronext\) #%, min\. # €\*',
               dict(rate='%',minimum='EUR',southRate='%',southMin='EUR'),'CTO · LSE, Xetra, Madrid, Suisse, Portugal distinct'),
    'us': (r'NEW YORK \(NYSE et NASDAQ\) # € jusqu’à # €, au-delà4: #%',dict(fee='EUR',threshold='EUR',rate='%'),'CTO · NYSE et Nasdaq, ordre Internet'),
    'transfer': (r'Transfert sortant de titres cotés en France # € / ligne13 Transfert sortant de titres cotés à l’étranger – Compte titres ordinaire # € / ligne Transfert sortant de titres cotés à l’étranger – PEA, PEA-PME, PEA JEUNES # € / ligne13 Transfert sortant de titres non cotés # € / ligne13',
                 dict(domestic='EUR/ligne',foreign='EUR/ligne',peaForeign='EUR/ligne',special='EUR/ligne'),'CTO et PEA · transfert sortant'),
 },
 'bourso': {
    'europe': (r"bourses européennes \(liste des marchés accessibles est consultable sur le site Boursorama.com \) Frais de courtage par ordre # € jusqu'à # € puis # % au-delà",
               dict(fee='EUR',threshold='EUR',rate='%'),'CTO · Bourses européennes hors grille Euronext'),
    'transfer': (r'Transfert de titres vers établissement tiers \(ORD\) - Titres déposés en France # € par ligne Transfert de titres vers établissement tiers \(ORD\) - Titres déposés hors France # € par ligne',
                 dict(domestic='EUR/ligne',foreign='EUR/ligne'),'CTO · lieu de dépôt'),
    'subscription': (r'Autres frais découverte Droits de garde gratuits Abonnement mensuel gratuit\b',{},'Découverte · abonnement mensuel gratuit'),
 },
 'fortuneo': {
    'europe': (r"Marchés Allemand \(Francfort et # % min\. # € \+ # € de frais de brokers étrangers Xetra\), Anglais \(London SETS, dans la limite du maximum légal autorisé sur les PEA/PEA PME\.\(2\) London Stock Exchange\), Suisse Montant d'ordre minimum à l'achat pour les PEA/PEA PME : # € \(hors frais de courtage\) \(Swiss Stock Exchange et Virt-x\)",
               dict(rate='%',minimum='EUR',additional='EUR',peaBuy='EUR'),'Trois formules · Francfort, Xetra, London SETS, LSE, Swiss Stock Exchange et Virt-x · minimum achat réservé au PEA/PEA-PME'),
    'usPlans': (r'Marchés US \(American Stock # % min\. # € \+ # € de frais # € pour un ordre inférieur ou égal à # €, Exchange, New-York Stock de brokers étrangers # % au-delà Exchange et Nasdaq\)',
                dict(starterRate='%',starterMinimum='EUR',starterAdditional='EUR',fee='EUR',threshold='EUR',rate='%'),'CTO · AMEX, NYSE, Nasdaq · Starter puis cellule commune Progress et Trader Pro'),
    'parisPlans': (r'TARIF STARTER TARIF PROGRESS TARIF TRADER PRO AU CHOIX\(1\) # € # € #€ pour un ordre inférieur pour un ordre inférieur Frais de courtage par ordre exécu- le 1er ordre inférieur ou égal ou égal à # €, ou égal à #€, té sur EURONEXT Paris, Bruxelles, à # € chaque mois # % pour un ordre supérieur, # % pour un ordre supérieur, Amsterdam ou EQUIDUCT\(3\) sinon # % par ordre',
                  dict(progressFee='EUR',traderFee='EUR',first='EUR',progressLimit='EUR',traderLimit='EUR',firstLimit='EUR',progressRate='%',traderRate='%',starterRate='%'),'Internet · Euronext Paris, Bruxelles, Amsterdam et Equiduct · seuils inclus'),
    'transfer': (r'Transfert ou donation de titres Bourse France vers un autre établissement ou vers le compte d.un tiers\*\*[ .]+# € par ligne\(2\) ■ Transfert ou donation de titres Bourses étrangères et FCP/SICAV vers un autre établissement ou vers le compte d.un tiers\*\*[ .]+# € par ligne\(2\) ■ Transfert ou donation de titres en nominatif non enregistrés Euroclear ou non cotés\*\*[ .]+# € par ligne\(2\)',
                 dict(domestic='EUR/ligne',foreign='EUR/ligne',special='EUR/ligne'),'CTO · France, étranger, hors Euroclear ou non coté'),
 },
 'saxo': {
    'europe': (r'Europe - Afrique \(1\) Marché Boursier/Bourse Classic Platinum VIP .{1,250}?Deutsche Börse \(XETRA\) #\s*% \(min\. # EUR\)',
               dict(rate='%',minimum='EUR'),'Classic · Xetra, Allemagne'),
    'transfer': (r'Transfert sortant de Compte-titres # € par ligne Transfert sortant de PEA/PEA-PME',dict(fee='EUR/ligne'),'CTO · transfert sortant'),
    'inactivity': (r'#€ Frais d’inactivité',dict(fee='EUR'),'Frais d’inactivité'),
    'account': (r'#€ Frais de tenue de compte',dict(fee='EUR'),'Tenue de compte'),
 },
 'xtb': {
    'transfer': (r"Titres cotés en Espagne : # % de la valeur du titre par ISIN \(minimum # EUR\) Frais de transfert OMI sortant depuis le compte de trading \(y compris les actions radiées d'un marché réglementé\) 5\) Autres marchés: # EUR par ISIN 2\)",
                 dict(spainRate='%',spainMinimum='EUR/ISIN',other='EUR/ISIN'),'Compte de trading · OMI sortants, par ISIN, hors PEA'),
 },
 'caidf': {
    'account': (r"Frais de tenue de compte-titres d'un Plan d'Epargne en Action \(PEA\) ou d'un Plan d'Epargne en Action PME \(PEA PME\) Gratuit",{},'Île-de-France · tenue PEA et PEA-PME gratuite'),
    'cto': (r"PAR INTERNET - COMPTES TITRES - PEA ORDINAIRE - PEA PME - PER INDIVIDUEL TITRES \(GESTION LIBRE\) Si abonné Invest Store Initial # % du montant de l'ordre Ordre ≤ #€ : Ordre ≤ #€ : #€ # % Ordre entre 500€ et 1 000€ : Si abonné Invest Store Intégral #\s*% Ordre > 1000€ : Ordre > 1 000€ : # % # %",
            dict(initial='%',ctoLimit='EUR',peaLimit='EUR',fee='EUR',peaLow='%',peaMid='%',peaHigh='%',rate='%'),'CA Île-de-France · Internet Invest Store Intégral · CTO et PEA, hors frais de marché et TTF'),
 },
 'ibkr': {
    'europe': (r'Germany Monthly Trade Value \(EUR\) 1 Tiered 5 Fixed - IB SmartRouting SM Fixed - Direct Routing 6 Fixed - Direct Routing \(SWB\) 6 Fixed - Direct Routing \(GETTEX\) 6 ≤ 50,000,000 #\% of Trade Value #% of Trade Value .{1,370}?Minimum per order \(shares\) EUR # EUR # EUR [\d.]+ EUR [\d.]+ EUR [\d.]+ Minimum per order \(fractional shares\)',
               dict(tiered='%',rate='%',tieredMin='EUR',minimum='EUR'),'IB Ireland · Allemagne, actions entières, fixe SmartRouting'),
 },
 'tr': {
    'thirdParty': (r'chaque transaction ponctuelle \(hors plans d.épargne\) pour couvrir les frais externes de règlement livraison\. Vous devez également tenir compte des spreads achat-vente et des frais prélevés par des tiers',{},'France · ordre ponctuel hors plans, spread et tiers'),
 },
}

FORTUNEO_CTO = 'https://www.fortuneo.fr/bourse/compte-titres'
PAGES = {
 ('fortuneo','activity'): (FORTUNEO_CTO,r'Starter [^.]{1,140}500 €\. # € pour le 1er ordre ≤ # € chaque mois Sinon # % par ordre Aucune condition d’encours ou d’activité Éligible PEA / PEA-PME-ETI / Compte-titres ordinaire Progress',dict(first='EUR',threshold='EUR',rate='%'),'Starter · sans condition d’activité ou d’encours'),
 ('fortuneo','venues'): (FORTUNEO_CTO,r'100 % en ligne De l’ouverture au passage d’ordre, investissez 100 % en ligne\. .{1,110}Euronext \(Paris-Bruxelles-Amsterdam\), American Stock Exchange, NYSE \(New-York Stock Exchange\), Nasdaq, Francfort, London SETS, London Stock Exchange, Swiss Stock Exchange, Virt-x, Xetra\.',{},'CTO en ligne · ouverture et marchés'),
 ('fortuneo','opening'): (FORTUNEO_CTO, r"Ouvrez votre compte bourse, alimentez-le en versant #€ minimum, ensuite vous pouvez passer des ordres dès #€ chez Fortuneo\. Ouvrir un CTO",dict(deposit='EUR',generalOrder='EUR'),'CTO · dépôt initial et exemple général, ni minimum ETF ni seuil de promotion'),
 ('bourso','opening'): ('https://www.boursobank.com/bourse/cto-compte-titres-ordinaire',r'Ouvrir un compte titres ordinaire \(CTO\) - Bourse \| BoursoBank',{},'CTO · ouverture'),
 ('bourso','plan'): (PLAN, r"La valeur de votre investissement supportera annuellement #\s*% de frais de gestion et autres frais administratifs et d'exploitation\. Les ETF composant les # fonds d'ETF",dict(annual='%',funds='fonds'),'Plan d’Épargne · gestion et administration annuelles des fonds'),
 ('bourso','planFaq'): (FAQ, r"Frais de commission : # € ; Frais de gestion et autres frais admini(?:s)?tratifs ou d'exploitation : # % par an tout compris\. Les frais de gestion et autres frais administratifs ou d'exploitation impactent la valeur liquidative du fonds",dict(commission='EUR',annual='%'),'Plan d’Épargne · frais inclus dans la valeur liquidative'),
 ('fortuneo','selection'): (ELIGIBLE,r'Freetrade Amundi : les ETF éligibles Découvrez l.ensemble des ETF disponibles dans la freetrade Amundi',{},'Sélection officielle Amundi et éligibilité PEA'),
 ('bd','plan'): (PROFILE['bdPlans']['url'],r'Les Plans d’Investissement Programmés de Bourse Direct ne nécessitent aucun montant minimum d’investissement : les clients peuvent commencer à partir de la valeur d’une action ou d’un ETF',{},'Plans uniquement · au moins un titre entier'),
}


def qualify(broker, key, doc, grid, day):
    if (broker,key) in PAGES:
        url,*rule = PAGES[broker,key]
        if doc.source_url != url and not (broker=='bd' and doc.source_url.split('?')[0]==url.split('?')[0]):
            raise ValueError('Destination non qualifiée')
        edition = None
    else:
        rule = GRIDS[broker][key]
        if doc.source_url != grid['sourceUrl'] or digest(doc)!=grid['sha256']:
            raise ValueError('Grille différente')
        edition = grid['asOf']
    if not clean(doc) or re.search(r'<title>[^<]*(?:Access denied|Error 40\d|Forbidden)',doc,re.I):
        raise ValueError('Réponse vide ou page d’erreur')
    proof = extract(doc,*rule,day,edition)
    v = proof['values']
    if broker=='fortuneo' and key in ('parisPlans','usPlans','europe'):
        header = match(r'TARIF STARTER +TARIF PROGRESS +TARIF TRADER PRO',doc)
        row = doc[doc.rfind('\n',0,header.start())+1:header.end()]
        left,middle,right = (row.index(label) for label in ('TARIF STARTER','TARIF PROGRESS','TARIF TRADER PRO'))
        lines = doc.split('Marchés US (American Stock')
        if len(lines)!=2:
            raise ValueError('Tableau US ambigu')
        if key=='usPlans':
            prices = lines[1].splitlines()[1]
            cells = list(re.finditer(r'\d+,\d+ (?=% min\.|€ pour un ordre)',prices))
            if len(cells)!=2 or not (cells[0].start()<left<middle<=cells[1].start()+5<right):
                raise ValueError('Colonnes US déplacées')
            old=grid.get('duel',{}).get('us',{})
            if old.get('suspended') or any(old.get('values',{}).get(k)!=v[f] for k,f in [('rate','starterRate'),('minimum','starterMinimum'),('thirdParty','starterAdditional')]):
                raise ValueError('Conflit avec la clause Starter')
        if key=='parisPlans' and any(grid['values'][k]!=v[f] for k,f in [('rate','starterRate'),('freeFee','first'),('threshold','firstLimit')]):
            raise ValueError('Conflit avec la grille Starter')
    if broker=='caidf' and key=='cto' and (v['ctoLimit']!=1000 or v['peaLimit']!=500 or v['rate']!=v['peaHigh']):
        raise ValueError('Colonnes CTO et PEA à relire')
    if broker=='bd' and key in ('europe','us'):
        proof['conditions']=match(r'Frais de brokers étrangers inclus, hors taxes locales\. Pour les marchés accessibles par Internet, les ordres transmis par téléphone .{1,90}montant forfaitaire de [\d,]+ €\.',clean(doc))[0]
    if broker=='fortuneo' and key=='activity' and any(v[k]!=grid['values'][f] for k,f in [('first','freeFee'),('threshold','threshold'),('rate','rate')]):
        raise ValueError('Conflit entre la fiche CTO et Starter')
    if key=='plan' and broker=='bourso':
        proof['accountClause']=match(r"En souscrivant au Plan d'Épargne, vous ouvrez un compte Bourse PEA ou CTO .{1,60} au tarif découverte",clean(doc))[0]
    if key=='plan' and broker=='bd':
        proof['asOf']=dt.datetime.strptime(match(r'PARIS, LE (\d{2}/\d{2}/\d{4})',clean(doc))[1],'%d/%m/%Y').date().isoformat()
        if proof['asOf']>day: raise ValueError('Communiqué futur')
        proof['frequencyClause']=match('mensuelle ou trimestrielle',clean(doc))[0]
        if not proof['page']: raise ValueError('Communiqué attendu')
    if key=='selection':
        text=clean(doc)
        codes=sorted(set(re.findall(r'\b[A-Z]{2}[A-Z0-9]{9}\d\b',text)))
        # ISO 6166 check digit, so truncated or corrupted tables cannot renew a list.
        for code in codes:
            digits=''.join(str(int(c,36)) for c in code)
            if sum(sum(map(int,str(int(c)*(1+i%2)))) for i,c in enumerate(reversed(digits)))%10:
                raise ValueError('Code ISIN invalide dans la sélection')
        if not codes or 'Libellé et code ISIN Eligible PEA' not in text:
            raise ValueError('Liste Amundi absente')
        proof['isins']=codes
    return proof


def renew_facts(brokers,day,fetch,sources,validated):
    failures={}
    for broker,grid in brokers.items():
        facts=grid.setdefault('facts',{})
        keys=[*GRIDS.get(broker,{}),*(k for b,k in PAGES if b==broker)]
        for key in keys:
            downloaded=False
            try:
                page=PAGES.get((broker,key))
                if not page and broker not in validated:
                    raise OSError('Grille non renouvelée')
                doc=fetch(page[0] if page else sources[broker])
                downloaded=True
                result=qualify(broker,key,doc,grid,day)
                old=facts.get(key,{})
                if old.get('asOf') and (result.get('asOf') or '') < old['asOf']:
                    raise ValueError('Régression de l’édition')
                facts[key]=result
            except Exception as exc:
                failures[broker+'.'+key]=str(exc)[:280]
                if key in facts and downloaded and isinstance(exc,ValueError):
                    facts[key]['suspended']=str(exc)[:280]
        if broker=='bourso' and all(k in facts for k in ('plan','planFaq')):
            if facts['plan']['values']['annual']!=facts['planFaq']['values']['annual']:
                for k in ('plan','planFaq'):
                    facts[k]['suspended']='Conflit FAQ et page du plan'
                    failures[broker+'.'+k]=facts[k]['suspended']
    return failures

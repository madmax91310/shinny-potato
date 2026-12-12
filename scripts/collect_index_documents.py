"""Parse dated MSCI and FTSE index factsheets without using ETF portfolios as indices."""
import datetime as dt
import re
from data_automation import UTC, reject
from issuer_documents import document_date, bounded_return, validated_rows, proof, pdf_text

SECTOR_LABELS = {
 'Information Technology':'💻 Technologie','Financials':'🏦 Finance','Industrials':'🏭 Industrie',
 'Health Care':'🏥 Santé','Consumer Discretionary':'🛍️ Consommation cyclique',
 'Consumer Staples':'🛒 Consommation de base','Communication Services':'📡 Communication',
 'Energy':'⚡ Énergie','Materials':'🪨 Matériaux','Utilities':'💡 Services publics',
 'Real Estate':'🏠 Immobilier','Technology':'💻 Technologie','Telecommunications':'📡 Communication',
 'Basic Materials':'🪨 Matériaux', 'Other':'🌍 Autres',
}
COUNTRY_LABELS = {'USA':'🇺🇸 États-Unis','UK':'🇬🇧 Royaume-Uni','United States':'🇺🇸 États-Unis','Japan':'🇯🇵 Japon','United Kingdom':'🇬🇧 Royaume-Uni',
 'China':'🇨🇳 Chine','Taiwan':'🇹🇼 Taïwan','Korea':'🇰🇷 Corée du Sud','South Korea':'🇰🇷 Corée du Sud',
 'France':'🇫🇷 France','Germany':'🇩🇪 Allemagne','Canada':'🇨🇦 Canada','Switzerland':'🇨🇭 Suisse',
 'India':'🇮🇳 Inde','Brazil':'🇧🇷 Brésil','Australia':'🇦🇺 Australie','Other':'🌍 Autres','Mexico':'🇲🇽 Mexique','Chile':'🇨🇱 Chili','Peru':'🇵🇪 Pérou','Colombia':'🇨🇴 Colombie'}


def normalized(value):
    return re.sub(r'[^a-z0-9]', '', value.lower().replace('index', ''))


def identity(text, name):
    # Only the principal title on the first page identifies the factsheet;
    # a benchmark appearing in a performance comparison is insufficient.
    titles = [line.strip().split('    ')[0] for line in text.splitlines()[:14] if line.strip()]
    titles = [re.sub(r'\s+(?:Index )?\((?:USD|EUR|JPY|HKD)\)$', '', t) for t in titles]
    titles += [' '.join(titles[i:i+2]) for i in range(len(titles)-1)]
    target = normalized(name)
    if not any(normalized(title) == target for title in titles):
        reject('Official index factsheet identity mismatch: ' + name)


def msci_composition(text, config, now, country_text=None):
    identity(text, config.get('documentName', config['name']))
    dates = re.findall(r'(?:^|\f)([A-Z]{3} \d{1,2}, \d{4})[ \t]+Index Factsheet', text, re.M)
    if not dates or len(set(dates)) != 1:
        reject('Missing or inconsistent MSCI snapshot date')
    stamp = document_date(dates[0], now)
    sector_scope = config.get('sectorScope')
    heading = next((name for name in ('SUB-INDUSTRY WEIGHTS', 'INDUSTRY WEIGHTS') if name in text), 'SUB-INDUSTRY WEIGHTS') if sector_scope else 'SECTOR WEIGHTS'
    if heading not in text or 'TOP 10 CONSTITUENTS' not in text:
        reject('Missing MSCI composition table headings')
    section = (country_text or text).split('COUNTRY WEIGHTS' if sector_scope else heading, 1)[1].split('\f', 1)[0]
    # Legend labels are explicit text; never read values from the plotted pie labels.
    legend = '\n'.join(line for line in section.splitlines() if 'msci.com' not in line and re.search(r'[A-Za-z].*\d+(?:\.\d+)?%', line))
    legend = re.sub(r' {2,}', ' | ', legend)
    pairs = re.findall(r'([A-Za-z][A-Za-z /&\-]{0,80}?) +(\d+(?:\.\d+)?)%', legend)
    sectors, countries = [], []
    for name, value in pairs:
        name = name.strip()
        row = {'name': name, 'weightPct': float(value)}
        (sectors if name in SECTOR_LABELS and name != 'Other' else countries).append(row)
    if sector_scope:
        if sector_scope['name'] not in SECTOR_LABELS or sector_scope['proof'] not in ' '.join(text.split()):
            reject('Sector scope not explicitly proved by MSCI')
        sectors = [{'name': sector_scope['name'], 'weightPct': 100.0}]
    validated_rows(sectors)
    if not countries and config.get('countryScope') and config['countryScope']['proof'] in text:
        countries = [{'name': config['countryScope']['name'], 'weightPct': 100.0}]
    validated_rows(countries)
    count = re.search(r'With ([\d,]+) constituents', text)
    if not count:
        count = re.search(r'Number of\s+([\d,]+)', text)
    if not count:
        reject('MSCI constituent count missing')
    block = text.split('TOP 10 CONSTITUENTS', 1)[1].split('FACTORS -', 1)[0]
    has_cap = 'Float Adj Mkt' in block[:600]
    holdings = []
    for line in block.splitlines():
        cells = re.split(r' {2,}', line.strip())
        if sector_scope and len(cells) >= 4 and re.fullmatch(r'[A-Z]{2}', cells[-3]) and re.fullmatch(r'[\d,]+\.\d+', cells[-2]) and re.fullmatch(r'\d+\.\d+', cells[-1]):
            holdings.append({'name': cells[-4], 'weightPct': float(cells[-1])})
            continue
        if len(cells) >= 4 and re.fullmatch(r'[\d,]+\.\d+', cells[-3]) and re.fullmatch(r'\d+\.\d+', cells[-2]):
            name = cells[-5] if re.fullmatch(r'[A-Z]{2}', cells[-4]) else cells[-4]
            if name != 'Total':
                holdings.append({'name': name, 'weightPct': float(cells[-2] if has_cap else cells[-3].replace(',', ''))})
    if len(holdings) != 10:
        reject('MSCI top-ten table incomplete')
    validated_rows(holdings, complete=False)
    return {'index': config['name'], 'asOf': stamp, 'constituents': int(count[1].replace(',', '')),
        'countries': [[COUNTRY_LABELS.get(r['name'], r['name']), r['weightPct']] for r in countries],
        'sectors': [[SECTOR_LABELS[r['name']], r['weightPct']] for r in sectors],
        'holdings': [[r['name'], r['weightPct']] for r in holdings]}


def msci_returns(text, config, now):
    identity(text, config.get('documentName', config['name']))
    currency = config['returnCurrency']; variant = config['returnVariant']
    if not re.search(r'CUMULATIVE INDEX PERFORMANCE\s*[—–-]\s*'+variant+r' RETURNS \('+currency+r'\)', text):
        reject('MSCI index return currency or variant mismatch')
    block = text.split('ANNUAL PERFORMANCE (%)',1)[1].split('INDEX PERFORMANCE',1)[0]
    column = config.get('returnColumn')
    row_pattern = r'(?:^|\s{2,})(20\d{2})\s+(-?\d+\.\d+)\s'
    value_group = 2
    if column:
        # MSCI publishes these two exact NET USD series side by side in the
        # ACWI factsheet. A changed header must stop the extraction.
        columns = ('MSCI ACWI', 'MSCI World')
        # In the November layout a tick from the chart on the left shares
        # the Markets line. Only remove an isolated integer left of Year.
        header = re.search(r'(?m)^([ ]*)Year +MSCI ACWI +MSCI World +Emerging *\n( *\d{1,4}) {8,}Markets *$', block)
        if header and header.end(2) - header.start(2) < len(header[1]):
            block = block[:header.start(2)] + block[header.end(2):]
        if column not in columns or column != config['name'] or not re.search(
            r'\bYear\s+MSCI ACWI\s+MSCI World\s+Emerging\s+Markets\b', block
        ):
            reject('MSCI ACWI / World annual performance columns not identified')
        row_pattern = r'(?:^|\s{2,})(20\d{2})\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+-?\d+\.\d+\s*$'
        value_group += columns.index(column)
    years = []
    for line in block.splitlines():
        m = re.search(row_pattern, line)
        if m:
            year = int(m[1])
            if year >= now.year or year in [p[0] for p in years]:
                reject('Duplicate or unfinished MSCI calendar year')
            if year >= 2020:
                years.append([year, bounded_return(float(m[value_group]))])
    if not any(all(year in [p[0] for p in years] for year in range(end-4,end+1)) for end in range(now.year-1,2024,-1)):
        reject('Missing MSCI completed calendar years')
    return sorted(years, reverse=True)


ICB_INDUSTRIES = {'10':'Technology','15':'Telecommunications','20':'Health Care','30':'Financials',
    '35':'Real Estate','40':'Consumer Discretionary','45':'Consumer Staples','50':'Industrials',
    '55':'Basic Materials','60':'Energy','65':'Utilities'}


def ftse_composition(text, config, now):
    identity(text, config.get('documentName',config['name']))
    dates = re.findall(r'Data as at:\s*(\d+ [A-Za-z]+ \d{4})', text)
    if not dates or len(set(dates)) != 1:reject('Missing or inconsistent FTSE snapshot date')
    stamp = document_date(dates[0], now)
    heading=next((h for h in ['ICB Industry Breakdown','ICB Supersector Breakdown','ICB Subsector Breakdown','Property Sector Breakdown'] if h in text),None)
    if not heading:reject('No qualified numerical FTSE sector table')
    block=text.split(heading,1)[1].split('\f',1)[0]
    sectors={};count=None
    for line in block.splitlines():
        if heading=='Property Sector Breakdown':
            m=re.match(r'\s*([A-Za-z /]+?)\s{2,}([\d,]+)\s+([\d,]+)\s+(\d+\.\d+)',line)
            if m and m[1].strip():sectors[m[1].strip()]=float(m[4])
            continue
        m=re.match(r'\s*(\d{2,8})\s+(.+)',line)
        if not m:continue
        fields=re.findall(r'(?:^|\s{2,})([\d,]+(?:\.\d+)?)\b',m[2])
        if len(fields)<2:continue
        weight=next((float(n)for n in fields if '.' in n),None)
        label=ICB_INDUSTRIES.get(m[1][:2])
        if weight is None or not label:reject('Unqualified ICB sector code or weight')
        sectors[label]=round(sectors.get(label,0)+weight,2)
    rows=[{'name':k,'weightPct':v}for k,v in sectors.items()];validated_rows(rows)
    countries=[]
    if 'Country/Market Breakdown'in text:
        block=text.split('Country/Market Breakdown',1)[1].split('\f',1)[0]
        lines = block.splitlines()
        header_index = next((i for i, line in enumerate(lines)
                             if line.strip().startswith('Country/Market') and 'Wgt %' in line), None)
        if header_index is None:
            reject('Unqualified FTSE country column layout')
        header = re.split(r'\s{2,}', lines[header_index].strip())
        if len(header) > 1 and header[1] == 'No. of':
            continuation = next((re.split(r'\s{2,}', line.strip())
                                 for line in lines[header_index+1:] if line.strip()), [])
            groups = (len(header) - 1) // 3
            if (len(header) != 1 + groups*3 or len(continuation) != groups*2
                    or any(header[1+i*3:4+i*3] != ['No. of','Net MCap','Wgt %']
                           or continuation[i*2] != 'Cons'
                           or not re.fullmatch(r'\([A-Z]{3}m\)', continuation[i*2+1])
                           for i in range(groups))):
                reject('Unqualified wrapped FTSE country columns')
            header = ['Country/Market'] + [cell for i in range(groups)
                for cell in ['No. of Cons', 'Net MCap '+continuation[i*2+1], 'Wgt %']]
        has_diff = header[-1] == 'Diff %'
        data_columns = header[1:-1] if has_diff else header[1:]
        width = 3 if len(data_columns) > 1 and data_columns[1].startswith('Net MCap') else 2
        if (header[0] != 'Country/Market' or not data_columns or len(data_columns) % width
                or any(data_columns[i] != 'No. of Cons' or data_columns[i+width-1] != 'Wgt %'
                       or (width == 3 and not re.fullmatch(r'Net MCap \([A-Z]{3}m\)', data_columns[i+1]))
                       for i in range(0, len(data_columns), width))):
            reject('FTSE country column meanings changed')
        excluded_comparison_rows = []
        country_count = 0
        for line in block.splitlines():
            cells = re.split(r'\s{2,}', line.strip())
            if len(cells) < 2 or not re.fullmatch(r'[\d,]+|-', cells[1]):
                continue
            is_total = cells[0] in ('Total', 'Totals')
            if len(cells) != len(header) and not (is_total and has_diff and len(cells) == len(header)-1):
                reject('Incomplete FTSE primary country row')
            name = cells[0]
            primary = cells[1:1+width]
            if primary == ['-']*width:
                # A comparison-only country is not a primary-index weight.
                # Retain its source cells without inventing a zero allocation.
                comparison_end = len(header)-int(has_diff)
                triples = [cells[i:i+width] for i in range(1+width, comparison_end, width)]
                if name in ('Total', 'Totals') or not any(
                        re.fullmatch(r'[\d,]+', t[0])
                        and (width == 2 or re.fullmatch(r'[\d,]+(?:\.\d+)?', t[1]))
                        and re.fullmatch(r'\d+\.\d+', t[-1]) for t in triples):
                    reject('Unexplained empty FTSE primary country row')
                excluded_comparison_rows.append({'country': name, 'primaryCells': primary,
                                                  'comparisonCells': cells[1+width:]})
                continue
            if not (re.fullmatch(r'[\d,]+', primary[0])
                    and (width == 2 or re.fullmatch(r'[\d,]+(?:\.\d+)?', primary[1]))
                    and re.fullmatch(r'\d+\.\d+', primary[-1])):
                reject('Missing FTSE primary country count, value or weight')
            if name in ('Total', 'Totals'):
                count = int(primary[0].replace(',', ''))
                break
            country_count += int(primary[0].replace(',', ''))
            countries.append({'name': name, 'weightPct': float(primary[-1])})
        if count is None or country_count != count:
            reject('FTSE primary country constituent counts do not reconcile')
    if not countries and config.get('countryScope') and config['countryScope']['proof']in text:
        countries=[{'name':config['countryScope']['name'],'weightPct':100.0}]
        m=re.search(r'Totals\s+([\d,]+)\s+[\d,]+\s+100\.00',block)
        if m:count=int(m[1].replace(',',''))
    validated_rows(countries)
    if not count:reject('FTSE constituent count missing')
    holding_heading=config.get('holdingHeading','Top 10 Constituents')
    holdings=[];block=text.split(holding_heading,1)[1].split(heading,1)[0]
    block=re.split(r'^\s*Totals?\s', block, maxsplit=1, flags=re.M)[0];lines=block.splitlines()
    for i,line in enumerate(lines):
        cells=re.split(r' {2,}',line.strip())
        if len(cells)<3 or cells[0]in ('Totals','Total'):continue
        weight=next((float(c)for c in cells[1:]if re.fullmatch(r'\d+\.\d+',c)),None)
        if weight is None:continue
        name=cells[0]
        if name in COUNTRY_LABELS:
            # A long issuer name wraps around its country/sector row.
            before=re.split(r' {2,}',lines[i-1].strip())[0] if i else ''
            after=re.split(r' {2,}',lines[i+1].strip())[0] if i+1<len(lines)else ''
            if not before or not after:reject('Wrapped FTSE issuer name missing')
            name=before+' '+after
        holdings.append({'name':name,'weightPct':weight})
    if len(holdings)!=config.get('holdingCount',10):reject('FTSE principal holdings table incomplete')
    validated_rows(holdings,complete=False)
    return {'index':config['name'],'asOf':stamp,'constituents':count,'sectorMethod':heading,
      'countries':[[COUNTRY_LABELS.get(r['name'],r['name']),r['weightPct']]for r in countries],
      'sectors':[[SECTOR_LABELS.get(r['name'],r['name']),r['weightPct']]for r in rows],
      'holdings':[[r['name'],r['weightPct']]for r in holdings],
      **({'countryTableQualification': {'columns': header[:1+width],
          'constituentCount': country_count, 'excludedComparisonRows': excluded_comparison_rows}}
         if 'Country/Market Breakdown' in text else {})}


def ftse_returns(text,config,now):
    identity(text,config.get('documentName',config['name']))
    if config['returnVariant'] not in ('TOTAL','NET') or 'Year-on-Year Performance - Total Return' not in text:
        reject('FTSE return variant not qualified')
    block=text.split('Year-on-Year Performance - Total Return',1)[1].split('\f',1)[0]
    if not re.search(r'Index\s*%?\s*\('+config['returnCurrency']+r'\)',block):reject('FTSE return currency mismatch')
    lines=block.splitlines()
    header=next((i for i,l in enumerate(lines) if len(re.findall(r'20\d{2}',l))>=5),None)
    if header is None:reject('FTSE calendar-year header missing')
    years=re.findall(r'20\d{2}',lines[header])
    name=config.get('returnRowName',config.get('documentName',config['name']))
    if config['returnVariant']=='NET':name += ' Net of Tax'
    values=None
    for i in range(header+1,len(lines)):
        label=re.split(r' {2,}',lines[i].strip())[0]
        if not label or not (label == name or name.startswith(label+' ')):continue
        if label != name and re.search(r'-?\d+\.\d+', lines[i]):continue
        for j in range(i,min(i+3,len(lines))):
            parts=re.findall(r'-?\d+\.\d+',lines[j])
            if len(parts)==len(years):
                # Wrapped titles must be present alongside their exact numerical row.
                labels=' '.join(re.split(r' {2,}',l.strip())[0] for l in lines[i:min(i+4,len(lines))] if l.strip() and not re.match(r'-?\d',l.strip()))
                if label==name or normalized(name) in normalized(labels):values=parts;break
        if values is not None:break
    if values is None or len(set(years))!=len(years) or any(int(y)>=now.year for y in years):reject('Invalid FTSE calendar-year row')
    return sorted([[int(y),bounded_return(float(v))]for y,v in zip(years,values)if int(y)>=2020],reverse=True)

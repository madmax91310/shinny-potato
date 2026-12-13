import { angles } from './angles.js'
import flags from './countryFlags.json' with { type: 'json' }

const numericRows = rows => (rows ?? []).filter(([, value]) => Number.isFinite(value) && value >= 0)
export const sortedRows = rows => [...numericRows(rows)].sort((a, b) => b[1] - a[1])
export const sumRows = rows => numericRows(rows).reduce((sum, [, value]) => sum + value, 0)
export const plainLabel = name => name.replace(/^[^\p{L}\p{N}]+/u, '').trim()

// Traduction à l’affichage : les libellés officiels restent intacts dans les sources.
const SECTOR_LABELS = {
  Industrials: 'Industrie', 'Consumer Discretionary': 'Consommation cyclique',
  'Information Technology': 'Technologie', 'Information and Communications': 'Communication',
  'Health Care': 'Santé', 'Consumer Staples': 'Consommation de base',
  'Data Centers': 'Centres de données',
  Diversified: 'Immobilier diversifié',
  HealthCare: 'Immobilier de santé',
  Industrial: 'Immobilier industriel',
  'Industrial/Office Mixed': 'Industrie et bureaux',
  'Lodging/Resorts': 'Hôtels et résidences de vacances',
  Office: 'Bureaux',
  Residential: 'Résidentiel',
  Retail: 'Commerces',
  'Self Storage': 'Garde-meubles',
  Speciality: 'Immobilier spécialisé',
  Technology: 'Technologie',
  'Consumer Goods': 'Biens de consommation',
  Materials: 'Matériaux',
  'Capital Goods/Others': 'Biens d’équipement et autres',
  Financials: 'Finance',
  'Communication Services': 'Services de communication', Energy: 'Énergie',
  Utilities: 'Services aux collectivités', 'Real Estate': 'Immobilier', Others: 'Autres',
  'Transportation and Utilities': 'Transports et services publics',
}
export const sectorLabel = name => SECTOR_LABELS[plainLabel(name)] ?? plainLabel(name)
const SECTOR_METHOD_LABELS = {
  'Property Sector Breakdown': 'répartition par secteur immobilier',
  'ICB Subsector Breakdown': 'classification ICB par sous-secteur',
  'ICB Industry Breakdown': 'classification ICB par secteur',
  'ICB Supersector Breakdown': 'classification ICB par grand secteur',
  'Nikkei six-sector classification': 'classification Nikkei en six secteurs',
}
export const sectorMethodLabel = name => SECTOR_METHOD_LABELS[name] ?? name

export function companyLabel(name) {
  const labels = [
    [/^BIOGEN INC$/, 'Biogen'], [/^APPLOVIN CORP-CLASS A$/, 'AppLovin (classe A)'],
    [/^TESLA(?: INC| ORD)?$/i, 'Tesla'], [/^ELI LILLY ORD$/, 'Eli Lilly'],
    [/^MITSUBISHI UFJ FIN/, 'MUFG'], [/^SONY GROUP CORP/, 'Sony'],
    [/^ROCHE HOLDING (AG - GENUSSS CHF|PART)$/, 'Roche'], [/^ASTRAZENECA GBP$/, 'AstraZeneca'],
    [/^HSBC HOLDINGS \(GB\)$/, 'HSBC'], [/^VERIZON COMMUNICATIONS/i, 'Verizon'],
    [/^MOTOROLA SOLUTIONS$/, 'Motorola Solutions'], [/^TENET HEALTHCARE CORP$/, 'Tenet Healthcare'],
    [/^TOYOTA MOTOR CORP$/, 'Toyota'], [/^FAST RETAILING CO/, 'Fast Retailing'],
    [/^SOFTBANK GROUP CORP/, 'SoftBank Group'], [/^TOKYO ELECTRON LTD/, 'Tokyo Electron'],
    [/^TENCENT HOLDINGS LI/, 'Tencent'], [/^EXXONMOBIL HOLDINGS CORP/i, 'ExxonMobil'],
    [/^INDUSTRIAL AND COMMERCIAL BANK OF CHINA \(H\)$/i, 'ICBC (H)'],
    [/^China Construction Bank \(H\)$/, 'CCB (H)'], [/^Alibaba Group Holding \(P Chip\)$/, 'Alibaba (P Chip)'],
    [/^Tencent Holdings \(P Chip\)$/, 'Tencent (P Chip)'], [/^CONTEMPORARY AMP A/, 'CATL (A)'],
    [/^CHINA YANGTZE A/, 'China Yangtze (A)'], [/^CHINA MERCH BK A/, 'CMB (A)'],
    [/^KWEICHOW MOUTAI A/, 'Kweichow Moutai (A)'], [/^ALIBABA GRP HLDG/, 'Alibaba'],
    [/^IDEXX LABORATORIES INC$/, 'IDEXX'], [/^ACCENTURE PLC -A$/, 'Accenture (A)'],
    [/^BRIGHT HORIZON ENERGY CORP$/, 'Bright Horizon Energy'], [/^KYMERA THERAPEUTICS INC$/, 'Kymera Therapeutics'],
    [/^COSTCO WHOLESALE CORP$/, 'Costco'], [/^SOUTHERN COMPANY/, 'Southern Co'],
    [/^PROCTER & GAMBLE CO$/, 'Procter & Gamble'], [/^COCA COLA \(THE\)$/, 'Coca-Cola'],
    [/^AL RAJHI BANKING & INV$/, 'Al Rajhi Bank'], [/^SAUDI NATIONAL BANK$/, 'Saudi National Bank'],
    [/^Energizer Holdings Inc$/, 'Energizer'], [/^Hannover Ruck SE$/, 'Hannover Re'],
    [/^RELIANCE INDUSTRIES$/, 'Reliance Industries'], [/^GRUPO FIN BANORTE O$/, 'Banorte (O)'],
    [/^SAMSUNG ELECTRONICS PREF$/i, 'Samsung Electronics (préférentielles)'],
    [/^SIEMENS ENERGY/i, 'Siemens Energy'], [/^SIEMENS HEALTHINEERS/i, 'Siemens Healthineers'],
    [/^LILLY \(ELI\) & COMPANY$/i, 'Eli Lilly'], [/^JOHNSON & JOHNSON$/i, 'Johnson & Johnson'],
    [/^ABBVIE$/i, 'AbbVie'], [/^MERCK & CO$/i, 'Merck & Co'], [/^UNITEDHEALTH GROUP$/i, 'UnitedHealth'],
    [/^JPMORGAN CHASE & CO$/i, 'JPMorgan Chase'], [/^BERKSHIRE HATHAWAY B$/i, 'Berkshire Hathaway (classe B)'],
    [/^VISA A$/i, 'Visa (classe A)'], [/^MASTERCARD A$/i, 'Mastercard (classe A)'],
    [/^EXXONMOBIL HOLDINGS$/i, 'ExxonMobil'], [/^CHEVRON CORP$/i, 'Chevron'], [/^SHELL$/i, 'Shell'],
    [/^NVIDIA/i, 'Nvidia'], [/^APPLE/i, 'Apple'], [/^MICROSOFT/i, 'Microsoft'], [/^AMAZON/i, 'Amazon'],
    [/^ALPHABET.*(?: A|CLASS A)$/i, 'Alphabet (classe A)'], [/^ALPHABET.*(?: C|CLASS C)$/i, 'Alphabet (classe C)'],
    [/^META PLATFORMS/i, 'Meta'], [/^TAIWAN SEMICONDUCTOR/i, 'TSMC'], [/^SAMSUNG ELECTRONICS/i, 'Samsung Electronics'],
    [/^SIEMENS/i, 'Siemens'], [/^BANCO SANTANDER/i, 'Banco Santander'], [/^SAP\b/i, 'SAP'],
    [/^TOTALENERGIES/i, 'TotalEnergies'], [/^SCHNEIDER/i, 'Schneider Electric'], [/^ALLIANZ/i, 'Allianz'],
    [/^ASML/i, 'ASML'], [/^MICRON/i, 'Micron'], [/^BROADCOM/i, 'Broadcom'],
  ]
  return labels.find(([pattern]) => pattern.test(name))?.[1] ?? name
}


const countryCodes = new Map(Object.entries(flags).flatMap(([code, names]) => names.map(name => [name, code])))
const french = { sa: 'Arabie saoudite', za: 'Afrique du Sud', sg: 'Singapour', ae: 'Émirats arabes unis', gr: 'Grèce', th: 'Thaïlande', id: 'Indonésie', my: 'Malaisie', tr: 'Turquie', il: 'Israël' }
export function countryName(name) {
  const code = countryCodes.get(plainLabel(name))
  return french[code] ?? flags[code]?.[0] ?? plainLabel(name)
}
export function countryLabel(name) {
  const code = countryCodes.get(plainLabel(name))
  return code ? Array.from(code, c => String.fromCodePoint(127462 + c.charCodeAt(0) - 97)).join('') + ' ' + countryName(name) : name
}

export function indexObservation(sheet) {
  return angles[sheet.id]?.note ?? `Pour lire la répartition du ${sheet.index}, comparez le nombre de titres au poids des premières positions.`
}

import { REGULATORY_LEXICON_SOURCES, REGULATORY_OBSERVATIONS } from '../../../data/regulatory-data.js'
import { currentSavingsObservation } from '../../../data/economic-data.js'

// Références de rédaction, hors publication. Les relevés glissants peuvent changer.
const references = {
  pea: [
    'https://www.service-public.fr/particuliers/vosdroits/F2385',
    'https://www.impots.gouv.fr/particulier/lassurance-vie-et-le-pea-0',
  ],
  cto: [
    'https://www.impots.gouv.fr/particulier/questions/jai-realise-une-plus-value-mobiliere-comment-est-elle-imposee',
  ],
  'assurance-vie': [
    'https://www.economie.gouv.fr/particuliers/assurance-vie',
    'https://www.impots.gouv.fr/particulier/lassurance-vie-et-le-pea-0',
  ],
  per: ['https://www.service-public.fr/particuliers/vosdroits/F34982'],
  'livret-a': [
    'https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/epargne/livret-a',
  ],
  ldds: ['https://www.service-public.fr/particuliers/vosdroits/F2368'],
  'pee-perco': ['https://www.service-public.fr/particuliers/vosdroits/F2142'],
  etf: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf',
  ],
  action: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/actions-obligations/actions/investir-en-actions-cotees-en-bourse',
  ],
  obligation: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/actions-obligations/obligations/comprendre-les-obligations-avant-dinvestir',
  ],
  fcp: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/ce-quil-faut-savoir-sur-les-placements-collectifs-fonds-et-sicav',
  ],
  scpi: ['https://www.aspim.fr/scpi-en-chiffres/'],
  opci: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/opci-siic-les-autres-produits-de-la-pierre-papier',
  ],
  trackers: [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf',
  ],
  dca: [
    'https://corporate.vanguard.com/content/dam/corp/research/pdf/cost_averaging_invest_now_or_temporarily_hold_your_cash.pdf',
  ],
  'effet-levier': ['https://www.amf-france.org/fr/effet-de-levier'],
  diversification: [
    'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/conseils-pratiques/diversifier-ses-placements',
    'https://www.msci.com/documents/10199/178e6643-6ae6-47b9-82be-e1fc565ededb',
    'https://www.ssga.com/library-content/products/factsheets/etfs/us/factsheet-us-en-spy.pdf',
    'https://indexes.nasdaqomx.com/docs/FS_NDX.pdf',
  ],
  reequilibrage: [
    'https://investor.vanguard.com/investor-resources-education/portfolio-management/rebalancing-your-portfolio',
  ],
  'dca-vs-lumpsum': [
    'https://corporate.vanguard.com/content/dam/corp/research/pdf/cost_averaging_invest_now_or_temporarily_hold_your_cash.pdf',
  ],
  'vente-a-decouvert': ['https://www.amf-france.org/fr/vente-decouvert'],
  dividende: [
    'https://www.amf-france.org/fr/le-mediateur-de-lamf/journal-de-bord-du-mediateur/dossiers-du-mois/quelle-date-sapprecie-la-qualite-dactionnaire-permettant-de-beneficier-du-droit-au-dividende-qui-y',
  ],
  'reinvestissement-dividendes': [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf',
  ],
  blockchain: ['https://developer.bitcoin.org/devguide/block_chain.html'],
  stablecoin: ['https://www.amf-france.org/fr/crypto-actif-ou-crypto-monnaie'],
  'cold-hot-wallet': [
    'https://www.amf-france.org/fr/espace-epargnants/proteger-son-epargne/crypto-actifs-bitcoin-etc/investir-en-crypto-actifs-les-precautions-pratiques',
  ],
  'rendement-locatif': [
    'https://www.anil.org/outil-mise-en-location-simulation-investissement-immobilier-rendement/',
  ],
  'effet-levier-immo': ['https://www.anil.org/votre-besoin/gerer-un-bien/bailleur/investissement-locatif/'],
  lmnp: [
    'https://bofip.impots.gouv.fr/bofip/3610-PGP.html',
    'https://www.service-public.gouv.fr/particuliers/vosdroits/F34769',
  ],
  drawdown: [
    'https://www.msci.com/documents/10199/54361618-43c2-878f-eeaa-0b237a13ce6d',
    'https://www.msci.com/documents/10199/178e6643-6ae6-47b9-82be-e1fc565ededb',
  ],
  volatilite: [
    'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/cadrer-son-projet/volatilite-des-placements-ce-quil-faut-savoir-0',
  ],
  'ratio-sharpe': [
    'https://www.amf-france.org/sites/institutionnel/files/contenu_simple/rapport_annuel/rapport_annuel_amf/Rapport%20annuel%20AMF%202008%20-%20Chapitre%208%20-%20L%27AMF%20et%20les%20professionnels.pdf',
  ],
  ter: [
    'https://www.amf-france.org/fr/espace-epargnants/les-frais-des-placements-financiers/comprendre-les-frais-des-placements-financiers',
  ],
  'capitalisation-boursiere': ['https://www.amf-france.org/fr/capitalisation-boursiere'],
  'indice-boursier': [
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-marches-dactions-et-les-principaux-indices-en-france',
  ],
  'rendement-vs-performance': [
    'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/cadrer-son-projet/rendement-et-risque-des-placements-en-actions-0',
  ],
  inflation: ['https://www.insee.fr/fr/metadonnees/definition/c1557'],
  'taux-interet': ['https://data.ecb.europa.eu/methodology/what-are-interest-rates'],
  'taux-sans-risque': [
    'https://www.ecb.europa.eu/stats/euro-short-term-rates/interest_rate_benchmarks/WG_euro_risk-free_rates/html/index.en.html',
  ],
  'flat-tax': [
    'https://www.impots.gouv.fr/particulier/questions/jai-realise-une-plus-value-mobiliere-comment-est-elle-imposee',
  ],
  'abattement-pea': [
    'https://www.service-public.fr/particuliers/vosdroits/F2385',
    'https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables',
  ],
  'prelevements-sociaux': ['https://www.economie.gouv.fr/particuliers/assurance-vie'],
  'plus-value-imposable': [
    'https://bofip.impots.gouv.fr/bofip/3648-PGP.html/identifiant=BOI-RPPM-PVBMI-20-10-20-10-20191220',
  ],
  'plus-value-immobiliere': ['https://www.service-public.fr/particuliers/vosdroits/F10864'],
  halving: [
    'https://bitcoin.org/fr/vocabulaire',
    'https://developer.bitcoin.org/reference/block_chain.html',
    'https://github.com/bitcoin/bitcoin/blob/master/src/validation.cpp',
    'https://github.com/bitcoin/bitcoin/blob/master/src/kernel/chainparams.cpp',
  ],
  'tracking-error': [
    'https://www.esma.europa.eu/sites/default/files/library/2015/11/esma-2014-0011-01-00_en_0.pdf',
  ],
  'tracking-difference': [
    'https://www.esma.europa.eu/sites/default/files/library/2015/11/esma-2014-0011-01-00_en_0.pdf',
  ],
  'replication-etf': [
    'https://www.esma.europa.eu/sites/default/files/library/2015/11/esma-2014-0011-01-00_en_0.pdf',
    'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf',
  ],
  'capitalisant-distribuant': [
    'https://www.sec.gov/investor/alerts/etfs.pdf',
    'https://www.finra.org/investors/investing/investment-products/exchange-traded-funds-and-products',
    'https://www.ishares.com/uk/individual/en/literature/fact-sheet/swda-ishares-core-msci-world-ucits-etf-fund-fact-sheet-en-gb.pdf',
  ],
  spread: [
    'https://www.finra.org/investors/investing/investment-products/exchange-traded-funds-and-products',
    'https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/types-orders',
  ],
  liquidite: [
    'https://www.finra.org/investors/investing/investment-products/exchange-traded-funds-and-products',
    'https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/types-orders',
  ],
  'encours-etf': [
    'https://www.sec.gov/investor/alerts/etfs.pdf',
    'https://www.ishares.com/uk/individual/en/literature/fact-sheet/swda-ishares-core-msci-world-ucits-etf-fund-fact-sheet-en-gb.pdf',
  ],
  'risque-change': [
    'https://www.investor.gov/introduction-investing/investing-basics/investment-products/international-investing',
  ],
  'couverture-change': ['https://www.bis.org/publ/qtrpdf/r_qt1709e.htm'],
  correlation: [
    'https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/correlat.htm',
    'https://www.itl.nist.gov/div898/handbook/eda/section3/eda33q.htm',
  ],
  'allocation-actifs': [
    'https://www.finra.org/investors/investing/investing-basics/asset-allocation-diversification',
  ],
  'interets-composes': [
    'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator',
  ],
  'per-boursier': [
    'https://www.investor.gov/introduction-investing/investing-basics/glossary/price-earnings-pe-ratio',
  ],
  'flux-tresorerie': ['https://www.sec.gov/corpfin/non-gaap-financial-measures'],
  'marge-operationnelle': ['https://www.sec.gov/investor/pubs/begfinstmtguide.htm'],
  'rachat-actions': [
    'https://www.sec.gov/divisions/marketreg/r10b18faq0504.htm',
    'https://www.apple.com/newsroom/2025/05/apple-reports-second-quarter-results/',
  ],
  'cycles-boursiers': [
    'https://www.investor.gov/introduction-investing/investing-basics/glossary/bull-market',
    'https://www.investor.gov/introduction-investing/investing-basics/glossary/bear-market',
  ],
  'correction-krach': [
    'https://www.investor.gov/introduction-investing/investing-basics/glossary/stop-order',
    'https://www.federalreservehistory.org/essays/stock-market-crash-of-1987',
  ],
  'fonds-euros': ['https://www.economie.gouv.fr/particuliers/assurance-vie'],
  'unites-compte': ['https://www.economie.gouv.fr/particuliers/assurance-vie'],
}
export function sourcesFor(id) {
  const sources = (references[id] ?? []).map((url) => ({ url, date: '2026-12-15' }))
  if (id === 'diversification') {
    const dates = ['2026-11-30', '2026-09-30', '2026-09-30']
    sources.slice(-3).forEach((source, i) => {
      source.observation = dates[i]
    })
  }
  const observations = (REGULATORY_LEXICON_SOURCES[id] ?? []).map((key) => REGULATORY_OBSERVATIONS[key])
  if (id === 'livret-a') observations.push(currentSavingsObservation())
  return sources.concat(
    observations
      .filter(Boolean)
      .map((o) => ({ url: o.sourceUrl, date: o.checkedAt, observation: o.effectiveAt ?? o.publishedAt })),
  )
}

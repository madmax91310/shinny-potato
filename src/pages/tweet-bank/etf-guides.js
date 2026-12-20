import { worldShare } from './worldShare.js'
import guides from './etf-guides.json' with { type: 'json' }
// Guides pédagogiques du jeudi. Les exemples sont fictifs, les références restent hors copie.
const reviewedAt = '2026-12-15'
const sources = {
  3: { label: 'Invesco · RSP et pondération égale', url: 'https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&ticker=RSP', checkedAt: reviewedAt },
  63: { label: 'State Street · SPY et pondération par le flottant', url: 'https://www.ssga.com/us/en/intermediary/etfs/spdr-sp-500-etf-trust-spy', checkedAt: reviewedAt },
  4: { label: 'MSCI · Investissement factoriel', url: 'https://www.msci.com/documents/1296102/1336482/Foundations_of_Factor_Investing.pdf#page=5', checkedAt: reviewedAt },
  5: { label: 'Banque de France · €STR', url: 'https://webstat.banque-france.fr/fr/catalogue/estr/', checkedAt: reviewedAt },
  8: { label: 'FINRA · Duration', url: 'https://syndication.finra.org/content/duration-what-interest-rate-hike-could-do-your-bond-portfolio', checkedAt: reviewedAt },
  9: { label: 'AMF · Comprendre les ETF', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf', checkedAt: reviewedAt },
  11: { label: 'AMF · Ordres de Bourse', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-ordres-de-bourse/choisir-et-passer-un-ordre-de-bourse-ce-quil-faut-savoir', checkedAt: reviewedAt },
  17: { label: 'Fidelity · Détachement des distributions', url: 'https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/mutual-funds/year-end-distribution-Q-A.pdf#page=7', checkedAt: reviewedAt },
  18: { label: 'iShares · ETF sur taux au jour le jour', url: 'https://www.ishares.com/gls-download/literature/kiid/eu-priips-ishares-overnight-rate-swap-ucits-etf-eur-acc-ie0005rkxdo7-en.pdf#page=1', checkedAt: reviewedAt },
  20: { label: 'AMF · Risque et DIC', url: 'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/cadrer-son-projet/risques-et-rendements-des-placements/document-dinformations-cles-comprendre-linformation-sur-le-risque-du-placement', checkedAt: reviewedAt },
  22: { label: 'Investor.gov · Frais et fourchette de cotation', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-24', checkedAt: reviewedAt },
  26: { label: 'Investor.gov · Effet de levier quotidien', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/sec', checkedAt: reviewedAt },
  30: { label: 'MSCI · World (30/11/2026)', url: 'https://www.msci.com/documents/10199/255599/msci-world-index.pdf', checkedAt: reviewedAt },
  31: { label: 'MSCI · Emerging Markets (30/11/2026)', url: 'https://www.msci.com/documents/10199/255599/msci-emerging-markets-index-usd-net.pdf', checkedAt: reviewedAt },
  32: { label: 'FINRA · Fonds et produits cotés', url: 'https://www.finra.org/investors/investing/investment-products/exchange-traded-funds-and-products', checkedAt: reviewedAt },
  33: { label: 'SEC · Types d’ordres', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-14', checkedAt: reviewedAt },
  34: { label: 'FINRA · Obligations, rendement et risques', url: 'https://www.finra.org/investors/investing/investment-products/bonds', checkedAt: reviewedAt },
  35: { label: 'SEC · Rééquilibrage', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/rebalancing', checkedAt: reviewedAt },
  36: { label: 'SEC · Investissement régulier', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/dollar-cost-averaging', checkedAt: reviewedAt },
  37: { label: 'SEC · Intérêts composés', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/compound-interest', checkedAt: reviewedAt },
  46: { label: 'iShares · Couverture mensuelle en euros', url: 'https://www.ishares.com/uk/individual/en/products/251891/ishares-msci-world-eur-hedged-ucits-etf', checkedAt: reviewedAt },
  47: { label: 'SEC · Allocation et diversification', url: 'https://www.investor.gov/introduction-investing/getting-started/asset-allocation', checkedAt: reviewedAt },
  48: { label: 'iShares · World Small Cap et prêt de titres', url: 'https://www.ishares.com/uk/individual/en/products/296576/ishares-msci-world-small-cap-ucits-etf', checkedAt: reviewedAt },
  50: { label: 'SEC · Liquidation d’un fonds', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/investor-bulletin-fund-liquidation', checkedAt: reviewedAt },
  54: { label: 'SEC · Valeur liquidative', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/net-asset-value', checkedAt: reviewedAt },
}

export const ETF_GUIDES = guides.map(({slug, title, references, text}) => {
  const guide = {
    id: 'etf-guide:' + slug, title, text, category: 'Guide ETF', month: 'Intemporel',
    reviewedAt, sources: references.map(key => sources[key]),
  }
  return text.includes('{WPEA}') ? worldShare(guide) : guide
})

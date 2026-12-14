import guides from './etf-guides.json' with { type: 'json' }
// Guides pédagogiques du jeudi. Les exemples sont fictifs, les références restent hors copie.
const reviewedAt = '2026-12-14'
const sources = {
  1: { label: 'MSCI · World ex USA', url: 'https://www.msci.com/indexes/index/991000', checkedAt: reviewedAt },
  2: { label: 'MSCI · World Small Cap', url: 'https://www.msci.com/indexes/index/106230/msci-world-small-cap-index', checkedAt: reviewedAt },
  3: { label: 'S&P DJI · Equal Weight', url: 'https://www.spglobal.com/spdji/en/education/article/sp-500-equal-weight-index-faq/', checkedAt: reviewedAt },
  4: { label: 'MSCI · Investissement factoriel', url: 'https://www.msci.com/documents/1296102/1336482/Foundations_of_Factor_Investing.pdf#page=5', checkedAt: reviewedAt },
  5: { label: 'Banque de France · €STR', url: 'https://webstat.banque-france.fr/fr/catalogue/estr/', checkedAt: reviewedAt },
  8: { label: 'FINRA · Duration', url: 'https://syndication.finra.org/content/duration-what-interest-rate-hike-could-do-your-bond-portfolio', checkedAt: reviewedAt },
  9: { label: 'AMF · Comprendre les ETF', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf', checkedAt: reviewedAt },
  11: { label: 'AMF · Ordres de Bourse', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-ordres-de-bourse/choisir-et-passer-un-ordre-de-bourse-ce-quil-faut-savoir', checkedAt: reviewedAt },
  12: { label: 'justETF · Réplication', url: 'https://www.justetf.com/fr-ch/academy/methodes-de-replication-des-etf.html', checkedAt: reviewedAt },
  14: { label: 'MSCI · World', url: 'https://www.msci.com/indexes/index/990100/msci-world-index', checkedAt: reviewedAt },
  15: { label: 'MSCI · Marchés émergents', url: 'https://www.msci.com/indexes/index/891800/msci-emerging-markets-index', checkedAt: reviewedAt },
  17: { label: 'Fidelity · Détachement des distributions', url: 'https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/mutual-funds/year-end-distribution-Q-A.pdf#page=7', checkedAt: reviewedAt },
  18: { label: 'iShares · ETF sur taux au jour le jour', url: 'https://www.ishares.com/gls-download/literature/kiid/eu-priips-ishares-overnight-rate-swap-ucits-etf-eur-acc-ie0005rkxdo7-en.pdf#page=1', checkedAt: reviewedAt },
  20: { label: 'AMF · Risque et DIC', url: 'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/cadrer-son-projet/risques-et-rendements-des-placements/document-dinformations-cles-comprendre-linformation-sur-le-risque-du-placement', checkedAt: reviewedAt },
  21: { label: 'Lyxor · Frais et suivi de l’indice', url: 'https://www.justetf.com/documents/Lyxor_UK_Guide_to_ETFs.pdf#page=25', checkedAt: reviewedAt },
  22: { label: 'Investor.gov · Frais et fourchette de cotation', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-24', checkedAt: reviewedAt },
  23: { label: 'MSCI · Quality', url: 'https://www.msci.com/indexes/group/quality-indexes', checkedAt: reviewedAt },
  24: { label: 'MSCI · Momentum', url: 'https://www.msci.com/indexes/group/momentum-indexes', checkedAt: reviewedAt },
  26: { label: 'Investor.gov · Effet de levier quotidien', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/sec', checkedAt: reviewedAt },
  28: { label: 'justETF · Devises et couverture', url: 'https://www.justetf.com/en/tutorial/etf-search/filter-etfs-with-the-etf-screener.html', checkedAt: reviewedAt },
}

export const ETF_GUIDES = guides.map(({slug, title, references, text}) => ({
  id: 'etf-guide:' + slug, title, text, category: 'Guide ETF', month: 'Intemporel',
  reviewedAt, sources: references.map(key => sources[key]),
}))

# Inventaire de l’automatisation des données

Généré le 2026-12-20T14:57:45.813Z.

Inventaire du code et des observations enregistrées. Modes des fichiers déduits uniquement des chemins explicitement publiés par les workflows et de leurs imports. Les champs de catalogue restent à qualification individuelle : aucun workflow, nom de fichier, source accessible ou date de génération ne garantit une actualisation réussie. Les lignes de couverture conservent les dates et états propres des observations. Les modules non référencés au catalogue restent listés séparément.

389 modules de données ; 5085 champs du catalogue ; 4628 lignes de couverture détaillée.

PEA : 259/282 statuts avec preuve ; 23 non qualifiés.

## Familles du catalogue

| Famille | Fiches |
|---|---:|
| reference | 11 |
| series | 788 |
| insurance | 7 |
| actor | 11 |
| scpi | 8 |
| household | 29 |
| portfolio | 8 |
| instrument | 696 |
| index | 56 |
| broker | 8 |
| lexicon | 44 |

## Modules et mises à jour

« mixed-or-derived » signale un mélange possible de données automatiques et de valeurs éditoriales/manuelles ; ce mode ne certifie aucun champ individuel.

| Module | Mode | Workflows en amont | Consommateurs directs ou indirects |
|---|---|---|---:|
| src/data/allocation-cases.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml | 9 |
| src/data/allowed-media.js | manual-or-editorial |  | 0 |
| src/data/anniversary-index-history.json | scheduled-output | .github/workflows/update-publication-observations.yml | 46 |
| src/data/anniversary-levels.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-non-bond-expansion.yml | 18 |
| src/data/anniversary-levels.json | scheduled-output | .github/workflows/update-publication-observations.yml | 18 |
| src/data/anniversary-price-quality.js | manual-or-editorial |  | 22 |
| src/data/annual-fx.json | scheduled-output | .github/workflows/collect-etf-pilot.yml | 4 |
| src/data/annual-ipc.json | scheduled-output | .github/workflows/update-publication-observations.yml | 15 |
| src/data/annual-performance-currency.js | manual-or-editorial |  | 7 |
| src/data/annual-portfolio-funds.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 28 |
| src/data/annual-window.js | manual-or-editorial |  | 126 |
| src/data/archive-source-review.js | manual-or-editorial |  | 14 |
| src/data/asset-labels.js | manual-or-editorial |  | 59 |
| src/data/asset-selection.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 48 |
| src/data/aum-observations.js | manual-or-editorial |  | 84 |
| src/data/auto-history-identities.json | manual-or-editorial |  | 46 |
| src/data/automated-broker-tariffs.json | scheduled-output | .github/workflows/update-regulatory-data.yml | 11 |
| src/data/automated-characteristics.js | manual-or-editorial |  | 84 |
| src/data/automated-economic.json | scheduled-output | .github/workflows/update-economic-data.yml | 89 |
| src/data/automated-equity-history.js | manual-or-editorial |  | 46 |
| src/data/automated-etf-monthly.json | manual-or-editorial |  | 53 |
| src/data/automated-etf.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 84 |
| src/data/automated-etf.json | scheduled-output | .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 85 |
| src/data/automated-index-sheets.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 4 |
| src/data/automated-indices.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 4 |
| src/data/automated-indices.json | scheduled-output | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 53 |
| src/data/automated-instrument-metadata.json | scheduled-output | .github/workflows/update-instrument-metadata.yml | 84 |
| src/data/automated-insurance.json | scheduled-output | .github/workflows/update-insurance.yml | 6 |
| src/data/automated-monthly.json | manual-or-editorial |  | 46 |
| src/data/automated-portfolio-funds.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 28 |
| src/data/automated-practical-sheets.json | scheduled-output | .github/workflows/update-practical-sheets.yml | 4 |
| src/data/automated-presentation-actors.json | scheduled-output | .github/workflows/update-presentation-actors.yml | 8 |
| src/data/automated-regulatory.json | scheduled-output | .github/workflows/update-regulatory-data.yml | 22 |
| src/data/automated-scpi.json | scheduled-output | .github/workflows/update-scpi.yml | 4 |
| src/data/automation-workflows.json | manual-or-editorial |  | 5 |
| src/data/benchmark-changes.js | manual-or-editorial |  | 84 |
| src/data/benchmark-changes.json | manual-or-editorial |  | 84 |
| src/data/bitcoin-yahoo-monthly.json | scheduled-output | .github/workflows/update-bitcoin-monthly.yml | 46 |
| src/data/bnp-document-evidence.js | manual-or-editorial |  | 54 |
| src/data/bond-exposure-cases.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 7 |
| src/data/broker-tariffs.js | mixed-or-derived | .github/workflows/update-regulatory-data.yml | 11 |
| src/data/calculator-history.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 11 |
| src/data/calendar-fx.js | manual-or-editorial |  | 57 |
| src/data/catalog-browser.js | manual-or-editorial |  | 1 |
| src/data/catalog-search.js | manual-or-editorial |  | 3 |
| src/data/catalog.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-practical-sheets.yml, .github/workflows/update-regulatory-data.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-publication-observations.yml, .github/workflows/update-gold-monthly.yml, .github/workflows/update-inflation.yml, .github/workflows/update-insurance.yml, .github/workflows/update-scpi.yml, .github/workflows/update-presentation-actors.yml | 2 |
| src/data/certified-monthly-indices.js | mixed-or-derived | .github/workflows/update-publication-observations.yml | 46 |
| src/data/commodity-allocation.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 5 |
| src/data/commodity-publication-data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 5 |
| src/data/company-history-additions.js | manual-or-editorial |  | 46 |
| src/data/company-history.js | manual-or-editorial |  | 46 |
| src/data/comparator-return-evidence.js | manual-or-editorial |  | 5 |
| src/data/comparison-etf-details.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 4 |
| src/data/data-source-conditions.json | manual-or-editorial |  | 0 |
| src/data/dca-complete-holdings.json | scheduled-output | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 18 |
| src/data/dca-equity-exposures.json | scheduled-output | .github/workflows/update-qualified-exposures.yml | 1 |
| src/data/dca-holdings-status.json | scheduled-output | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 3 |
| src/data/dca-security-classifications.json | scheduled-output | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 2 |
| src/data/distinct-asset-selections.js | manual-or-editorial |  | 9 |
| src/data/distinct-portfolio-assets.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml | 28 |
| src/data/diversification-history.js | manual-or-editorial |  | 46 |
| src/data/duel-assets.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 0 |
| src/data/dynamic-data-consumers.json | manual-or-editorial |  | 0 |
| src/data/economic-data.js | mixed-or-derived | .github/workflows/update-economic-data.yml | 89 |
| src/data/editorial-calendar.js | manual-or-editorial |  | 1 |
| src/data/editorial-cases.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 7 |
| src/data/editorial-publication-labels.json | manual-or-editorial |  | 37 |
| src/data/editorial-week.json | manual-or-editorial |  | 1 |
| src/data/envelope-fees.js | mixed-or-derived | .github/workflows/update-insurance.yml | 0 |
| src/data/equity-candidates.json | manual-or-editorial |  | 0 |
| src/data/equity-duel-returns.json | manual-or-editorial |  | 28 |
| src/data/equity-history-identities.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 22 |
| src/data/equity-history-links.json | manual-or-editorial |  | 99 |
| src/data/etf-cards.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 50 |
| src/data/etf-completeness.json | manual-or-editorial |  | 2 |
| src/data/etf-development.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 2 |
| src/data/etf-flows-tool.json | manual-or-editorial |  | 37 |
| src/data/etf-flows-weekly.json | scheduled-output | .github/workflows/update-etf-flows.yml | 2 |
| src/data/etf-flows.json | manual-or-editorial |  | 3 |
| src/data/etf-history-identities.js | manual-or-editorial |  | 46 |
| src/data/etf-metric-copy.js | mixed-or-derived | .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml | 2 |
| src/data/etf-monthly-history.js | mixed-or-derived | .github/workflows/update-non-bond-expansion.yml | 46 |
| src/data/etf-presentation-copy.js | manual-or-editorial |  | 81 |
| src/data/etf-presentation-copy.json | manual-or-editorial |  | 81 |
| src/data/etf-presentation-reviewed-ids.json | manual-or-editorial |  | 0 |
| src/data/etf-publication-data.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 7 |
| src/data/etf-sheet-pea.json | scheduled-output | .github/workflows/collect-etf-pilot.yml | 7 |
| src/data/etf-sheet-periods.json | scheduled-output | .github/workflows/collect-etf-pilot.yml | 7 |
| src/data/etf-ter-evidence.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 4 |
| src/data/etf-ter.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 61 |
| src/data/etf-themes.js | mixed-or-derived | .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml | 1 |
| src/data/evidence-freshness.js | manual-or-editorial |  | 91 |
| src/data/evidence.js | manual-or-editorial |  | 14 |
| src/data/exposure-additions.js | manual-or-editorial |  | 81 |
| src/data/exposure-etf-expansion-records.json | scheduled-output | .github/workflows/update-exposure-expansion.yml | 84 |
| src/data/exposure-etf-expansion.js | manual-or-editorial |  | 72 |
| src/data/exposure-observations.js | manual-or-editorial |  | 6 |
| src/data/exposure-sleeves.json | scheduled-output | .github/workflows/update-qualified-exposures.yml | 1 |
| src/data/fee-field-evidence.js | manual-or-editorial |  | 4 |
| src/data/financial-history-restrictions.json | manual-or-editorial |  | 41 |
| src/data/financial-lexicon.js | mixed-or-derived | .github/workflows/update-economic-data.yml, .github/workflows/update-regulatory-data.yml | 17 |
| src/data/financial-source-repairs.json | manual-or-editorial |  | 28 |
| src/data/france-edition-review.json | scheduled-output | .github/workflows/update-economic-data.yml | 3 |
| src/data/french-characteristics.js | manual-or-editorial |  | 116 |
| src/data/french-characteristics.json | manual-or-editorial |  | 116 |
| src/data/freshness-policy.json | manual-or-editorial |  | 106 |
| src/data/global-equities.json | manual-or-editorial |  | 99 |
| src/data/history-browser.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 9 |
| src/data/history-currency.js | manual-or-editorial |  | 47 |
| src/data/history-parameters.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 29 |
| src/data/history-selection.js | manual-or-editorial |  | 16 |
| src/data/history-statistics.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 0 |
| src/data/history-visual-identities.js | manual-or-editorial |  | 22 |
| src/data/history-window-quality.js | manual-or-editorial |  | 41 |
| src/data/history-window-restrictions.json | manual-or-editorial |  | 41 |
| src/data/holding-weight-basis.js | manual-or-editorial |  | 84 |
| src/data/holdings-reconciliation.js | manual-or-editorial |  | 13 |
| src/data/household-editorial.js | manual-or-editorial |  | 9 |
| src/data/household-statistics.js | mixed-or-derived | .github/workflows/update-economic-data.yml | 9 |
| src/data/index-company-compositions.js | manual-or-editorial |  | 1 |
| src/data/index-company-compositions.json | manual-or-editorial |  | 1 |
| src/data/index-company-facts.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml | 14 |
| src/data/index-company-identities.json | manual-or-editorial |  | 12 |
| src/data/index-company-observations.json | scheduled-output | .github/workflows/refresh-automated-index-sheets.yml | 14 |
| src/data/index-company-qualified.json | scheduled-output | .github/workflows/refresh-automated-index-sheets.yml | 1 |
| src/data/index-comparison-composition.js | manual-or-editorial |  | 0 |
| src/data/index-comparison-pairs.js | manual-or-editorial |  | 0 |
| src/data/index-comparison-performance.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 0 |
| src/data/index-comparison-return-additions.js | manual-or-editorial |  | 4 |
| src/data/index-comparisons.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 0 |
| src/data/index-composition-review.js | manual-or-editorial |  | 14 |
| src/data/index-concentration-core.js | manual-or-editorial |  | 14 |
| src/data/index-decision-cases.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml | 9 |
| src/data/index-exposure-additions.js | manual-or-editorial |  | 14 |
| src/data/index-facts.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml | 14 |
| src/data/index-factsheets.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 4 |
| src/data/index-history-conventions.js | manual-or-editorial |  | 23 |
| src/data/index-history-identities.js | manual-or-editorial |  | 46 |
| src/data/index-returns.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 4 |
| src/data/index-source-review.js | manual-or-editorial |  | 14 |
| src/data/inflation-monthly.js | scheduled-output | .github/workflows/update-inflation.yml | 46 |
| src/data/instrument-aum-observations.js | manual-or-editorial |  | 2 |
| src/data/instrument-aum.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 50 |
| src/data/instrument-characteristic-metadata.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml | 84 |
| src/data/instrument-comparator-returns.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 5 |
| src/data/instrument-facts.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 80 |
| src/data/instrument-listings.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml | 80 |
| src/data/instrument-metadata-status.json | scheduled-output | .github/workflows/update-instrument-metadata.yml | 3 |
| src/data/instrument-metadata.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml | 84 |
| src/data/instrument-pea.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml | 72 |
| src/data/instrument-performance-review.js | manual-or-editorial |  | 45 |
| src/data/instrument-reference-evidence.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/collect-etf-pilot.yml | 4 |
| src/data/instrument-returns.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 45 |
| src/data/instruments.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml | 72 |
| src/data/insurance.js | mixed-or-derived | .github/workflows/update-insurance.yml | 6 |
| src/data/investment-presets.js | manual-or-editorial |  | 49 |
| src/data/investor-model-classes.js | manual-or-editorial |  | 18 |
| src/data/investor-model-classes.json | manual-or-editorial |  | 18 |
| src/data/investor-models.js | manual-or-editorial |  | 16 |
| src/data/investor-profiles.js | manual-or-editorial |  | 1 |
| src/data/investor-roster.js | manual-or-editorial |  | 48 |
| src/data/lifestrategy.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml | 86 |
| src/data/lifestrategy.json | scheduled-output | .github/workflows/update-lifestrategy.yml | 86 |
| src/data/maintenance-links.js | manual-or-editorial |  | 2 |
| src/data/manual-source-routes.json | manual-or-editorial |  | 28 |
| src/data/market-calendar-performance.js | manual-or-editorial |  | 45 |
| src/data/market-history-review.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 2 |
| src/data/market-history.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 46 |
| src/data/monthly-automation.js | mixed-or-derived | .github/workflows/update-non-bond-expansion.yml | 46 |
| src/data/monthly-duel-returns.json | manual-or-editorial |  | 45 |
| src/data/monthly-fx.json | manual-or-editorial |  | 79 |
| src/data/monthly-history-additions.js | manual-or-editorial |  | 46 |
| src/data/msci-history.js | manual-or-editorial |  | 46 |
| src/data/native-fund-details.json | scheduled-output | .github/workflows/collect-etf-pilot.yml | 84 |
| src/data/native-index-composition-contracts.json | manual-or-editorial |  | 13 |
| src/data/native-index-composition.js | manual-or-editorial |  | 13 |
| src/data/new-index-returns.js | manual-or-editorial |  | 4 |
| src/data/new-instrument-comparisons.json | manual-or-editorial |  | 3 |
| src/data/new-instrument-copy.json | manual-or-editorial |  | 52 |
| src/data/new-instrument-facts.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 80 |
| src/data/new-instrument-identities.json | manual-or-editorial |  | 102 |
| src/data/new-instrument-sheets.js | manual-or-editorial |  | 50 |
| src/data/non-bond-company-histories.json | manual-or-editorial |  | 46 |
| src/data/non-bond-etf-records.json | scheduled-output | .github/workflows/update-non-bond-expansion.yml | 86 |
| src/data/non-bond-expansion.js | mixed-or-derived | .github/workflows/update-non-bond-expansion.yml | 82 |
| src/data/non-bond-levels.json | scheduled-output | .github/workflows/update-non-bond-expansion.yml | 18 |
| src/data/non-bond-monthly-records.json | scheduled-output | .github/workflows/update-non-bond-expansion.yml | 46 |
| src/data/non-bond-qualified-records.json | scheduled-output | .github/workflows/update-non-bond-expansion.yml | 86 |
| src/data/official-performance-currencies.json | scheduled-output | .github/workflows/collect-etf-pilot.yml | 22 |
| src/data/pea-group-status.js | manual-or-editorial |  | 0 |
| src/data/pea-sector-completion.js | manual-or-editorial |  | 80 |
| src/data/pel-rates.js | mixed-or-derived | .github/workflows/update-regulatory-data.yml | 0 |
| src/data/performance-links.js | manual-or-editorial |  | 10 |
| src/data/performance-links.json | manual-or-editorial |  | 10 |
| src/data/portfolio-admissions.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 28 |
| src/data/portfolio-asset-loader.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 1 |
| src/data/portfolio-assets.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 28 |
| src/data/portfolio-currencies.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml | 18 |
| src/data/portfolio-equities.js | manual-or-editorial |  | 28 |
| src/data/portfolio-exposure-data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 12 |
| src/data/portfolio-return-evidence.js | mixed-or-derived | .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/collect-etf-pilot.yml | 20 |
| src/data/practical-sheet-topics.js | manual-or-editorial |  | 5 |
| src/data/practical-source-data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 2 |
| src/data/preferred-instrument-tickers.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml | 48 |
| src/data/presentation-actors.js | mixed-or-derived | .github/workflows/update-presentation-actors.yml | 8 |
| src/data/presentation-etf-additions.js | manual-or-editorial |  | 81 |
| src/data/presentation-etf-expansion.js | manual-or-editorial |  | 50 |
| src/data/property-infrastructure-additions.js | manual-or-editorial |  | 14 |
| src/data/publication-selections.js | manual-or-editorial |  | 9 |
| src/data/purchasing-power-observations.json | scheduled-output | .github/workflows/update-publication-observations.yml | 14 |
| src/data/purchasing-power.js | mixed-or-derived | .github/workflows/update-publication-observations.yml | 14 |
| src/data/qualified-annual-calendars.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 41 |
| src/data/qualified-etf-comparisons.js | manual-or-editorial |  | 3 |
| src/data/qualified-exposure-etfs.json | scheduled-output | .github/workflows/update-qualified-exposures.yml | 86 |
| src/data/qualified-exposure-metrics.js | mixed-or-derived | .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml | 4 |
| src/data/qualified-exposure-sheets.js | mixed-or-derived | .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml | 86 |
| src/data/qualified-listing-records.json | scheduled-output | .github/workflows/update-qualified-exposures.yml | 80 |
| src/data/qualified-listings.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-qualified-exposures.yml | 80 |
| src/data/ranking-annual.json | manual-or-editorial |  | 7 |
| src/data/ranking-ftse.json | manual-or-editorial |  | 7 |
| src/data/ranking-histories.json | manual-or-editorial |  | 46 |
| src/data/ranking-index-annual.json | manual-or-editorial |  | 10 |
| src/data/regulatory-data.js | mixed-or-derived | .github/workflows/update-regulatory-data.yml | 22 |
| src/data/resource-selections.js | manual-or-editorial |  | 9 |
| src/data/retired-automations.json | manual-or-editorial |  | 6 |
| src/data/reusable-data-contracts.js | manual-or-editorial |  | 7 |
| src/data/review-catalog.js | mixed-or-derived | .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-practical-sheets.yml, .github/workflows/update-regulatory-data.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-publication-observations.yml, .github/workflows/update-gold-monthly.yml, .github/workflows/update-inflation.yml, .github/workflows/update-insurance.yml, .github/workflows/update-scpi.yml, .github/workflows/update-presentation-actors.yml | 2 |
| src/data/review-projection.js | manual-or-editorial |  | 2 |
| src/data/reviewed-broker-profiles.json | manual-or-editorial |  | 11 |
| src/data/round3-fund-sheets.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 81 |
| src/data/routing-presentation-facts.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 80 |
| src/data/routing-presentations.js | manual-or-editorial |  | 80 |
| src/data/scpi.js | mixed-or-derived | .github/workflows/update-scpi.yml | 4 |
| src/data/search-text.js | manual-or-editorial |  | 93 |
| src/data/security-identifier-observations.json | scheduled-output | .github/workflows/update-qualified-exposures.yml | 1 |
| src/data/selection-search.js | mixed-or-derived | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-instrument-metadata.yml | 1 |
| src/data/shared-index-history.js | mixed-or-derived | .github/workflows/update-publication-observations.yml | 46 |
| src/data/shared-listing-identities.json | manual-or-editorial |  | 2 |
| src/data/shared-qualified-histories.js | manual-or-editorial |  | 46 |
| src/data/sheet-periods.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml | 7 |
| src/data/simulation-links.js | manual-or-editorial |  | 10 |
| src/data/simulation-links.json | manual-or-editorial |  | 10 |
| src/data/simulation-proxies.js | manual-or-editorial |  | 45 |
| src/data/supporting-evidence.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 2 |
| src/data/tool-links.js | manual-or-editorial |  | 3 |
| src/data/tool-links.json | manual-or-editorial |  | 3 |
| src/data/tool-summaries.json | manual-or-editorial |  | 37 |
| src/data/vanguard-equity-underliers.json | scheduled-output | .github/workflows/update-lifestrategy.yml, .github/workflows/update-qualified-exposures.yml | 72 |
| src/data/verified-returns.js | manual-or-editorial |  | 45 |
| src/data/world-factor-additions.js | manual-or-editorial |  | 14 |
| src/data/worldbank-gold-monthly.json | scheduled-output | .github/workflows/update-gold-monthly.yml | 46 |
| src/pages/broker-comparator/data.js | mixed-or-derived | .github/workflows/update-regulatory-data.yml | 4 |
| src/pages/budget-profiles/additional-profiles-2026-10-30.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/base-profiles.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/budget-completions.json | manual-or-editorial |  | 21 |
| src/pages/budget-profiles/coherence-review-2026-11-19.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/completeness-2026-11-03.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/data.js | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-copy-2026-11-14.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-lives-2026-11-06.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-profiles-2026-11-15.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-profiles-complementary-2026-11-16.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-profiles-qualified-2026-11-15.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-profiles-roadmap-2026-11-16.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial-profiles-studio-2026-11-16.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/editorial.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/manual-presets.json | manual-or-editorial |  | 2 |
| src/pages/budget-profiles/noemie-reference.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/plausibility-review-2026-11-19.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/prepared-profiles-2026-10-30.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/prepared-profiles-lot-2-2026-10-30.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/profile-editorial.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/publication-closure-2026-11-19.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/publication-context.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/publication-review-1390.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/publication-selection-2026-11-16.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/publications-x.json | manual-or-editorial |  | 18 |
| src/pages/budget-profiles/qualified-editorial-2026-11-02.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/qualified-editorial-bank-2026-11-02.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/qualified-profiles-2026-11-01.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/qualified-profiles-2026-11-02.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/qualified-profiles-bank-2026-11-02.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/reliability-2026-11-06.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/scope-review-2026-11-19.json | manual-or-editorial |  | 20 |
| src/pages/budget-profiles/social-labels.json | manual-or-editorial |  | 4 |
| src/pages/budget-profiles/visual/captions.json | manual-or-editorial |  | 4 |
| src/pages/dca-profiles/catalog.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/data.js | mixed-or-derived | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/engine.js | mixed-or-derived | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 18 |
| src/pages/dca-profiles/exposures-extra-0.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/exposures-extra-1.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/exposures-extra-2.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/exposures.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 19 |
| src/pages/dca-profiles/filter-index.json | manual-or-editorial |  | 9 |
| src/pages/dca-profiles/holdings-0.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-1.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-10.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-11.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-12.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-13.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-14.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-15.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-16.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-17.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-18.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-19.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-2.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-20.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-21.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-22.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-23.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-24.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-25.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-26.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-27.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-28.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-29.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-3.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-30.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-31.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-4.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-5.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-6.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-7.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-8.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-9.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings-manifest.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 11 |
| src/pages/dca-profiles/holdings.json | scheduled-output | .github/workflows/update-exposure-expansion.yml, .github/workflows/update-qualified-exposures.yml | 1 |
| src/pages/etf-flows/data.js | manual-or-editorial |  | 3 |
| src/pages/etf-sheets/angles.json | manual-or-editorial |  | 2 |
| src/pages/etf-sheets/data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 1 |
| src/pages/factsheet-tweets/additionalLogos.json | manual-or-editorial |  | 14 |
| src/pages/factsheet-tweets/companyLogoAliases.json | manual-or-editorial |  | 17 |
| src/pages/factsheet-tweets/companyLogoRegistry.json | manual-or-editorial |  | 20 |
| src/pages/factsheet-tweets/countryFlags.json | manual-or-editorial |  | 6 |
| src/pages/factsheet-tweets/data.js | mixed-or-derived | .github/workflows/collect-etf-pilot.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 2 |
| src/pages/france-100-menages/editions.json | manual-or-editorial |  | 3 |
| src/pages/france-100-menages/position/data.json | manual-or-editorial |  | 3 |
| src/pages/france-100-menages/references.json | manual-or-editorial |  | 3 |
| src/pages/france-100-menages/revenu/references.json | manual-or-editorial |  | 4 |
| src/pages/france-cartes/decile.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/dvf.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/evolution.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/filosofi.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/geo.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/insee.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/ircom.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/loyer.json | manual-or-editorial |  | 3 |
| src/pages/france-cartes/owners.json | manual-or-editorial |  | 3 |
| src/pages/france-hier/snapshot.json | manual-or-editorial |  | 3 |
| src/pages/humour/data.js | manual-or-editorial |  | 2 |
| src/pages/investment-calculator/data.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml | 1 |
| src/pages/investor-portfolio/d4/advances.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/d4/brands.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/d4/issuer-marks.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/d4/profiles.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/d4/proof.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/d4/securities.json | manual-or-editorial |  | 4 |
| src/pages/investor-portfolio/data.js | manual-or-editorial |  | 12 |
| src/pages/investor-portfolio/editorial-copy.json | manual-or-editorial |  | 13 |
| src/pages/investor-portfolio/editorial-facts.json | manual-or-editorial |  | 13 |
| src/pages/investor-portfolio/model-stories.json | manual-or-editorial |  | 14 |
| src/pages/investor-portfolio/short-names.json | manual-or-editorial |  | 21 |
| src/pages/investor-portfolio/type-metrics.json | manual-or-editorial |  | 22 |
| src/pages/lexique-financier/data.js | mixed-or-derived | .github/workflows/update-economic-data.yml, .github/workflows/update-regulatory-data.yml | 1 |
| src/pages/patrimoine-personnalites/data.js | manual-or-editorial |  | 3 |
| src/pages/patrimoine-personnalites/declarations.json | manual-or-editorial |  | 3 |
| src/pages/patrimoine-personnalites/france.json | manual-or-editorial |  | 3 |
| src/pages/patrimoine-personnalites/positions.json | manual-or-editorial |  | 3 |
| src/pages/performance-rankings/data.js | mixed-or-derived | .github/workflows/update-publication-observations.yml, .github/workflows/update-inflation.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-economic-data.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-gold-monthly.yml, .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 7 |
| src/pages/performance-rankings/engine.js | manual-or-editorial |  | 13 |
| src/pages/portfolio-generator/data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 1 |
| src/pages/portfolio-generator/engine.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 6 |
| src/pages/portfolio-generator/theses.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml, .github/workflows/update-economic-data.yml | 11 |
| src/pages/practical-sheets/data.js | manual-or-editorial |  | 3 |
| src/pages/purchasing-power/data.js | mixed-or-derived | .github/workflows/update-publication-observations.yml | 1 |
| src/pages/ranking-ideas/data.js | manual-or-editorial |  | 3 |
| src/pages/ranking-ideas/public-ideas.json | manual-or-editorial |  | 2 |
| src/pages/ranking-ideas/ranking-ideas.json | manual-or-editorial |  | 3 |
| src/pages/tweet-bank/data.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml, .github/workflows/refresh-automated-index-sheets.yml, .github/workflows/update-bitcoin-monthly.yml | 7 |
| src/pages/tweet-bank/editorial.json | manual-or-editorial |  | 7 |
| src/pages/tweet-bank/etf-guides.json | manual-or-editorial |  | 9 |
| src/pages/tweet-bank/market-stories.json | manual-or-editorial |  | 9 |
| src/pages/tweet-bank/sunday-questions.json | manual-or-editorial |  | 10 |
| src/pages/tweet-midi/data/dilemmes-data.json | manual-or-editorial |  | 5 |
| src/pages/tweet-midi/data/ficheLexiqueArticles.json | manual-or-editorial |  | 6 |
| src/pages/tweet-midi/data/ficheLexiqueTitres.json | manual-or-editorial |  | 14 |
| src/pages/tweet-midi/engine.js | mixed-or-derived | .github/workflows/update-instrument-metadata.yml, .github/workflows/update-exposure-expansion.yml, .github/workflows/update-non-bond-expansion.yml, .github/workflows/update-lifestrategy.yml, .github/workflows/collect-etf-pilot.yml, .github/workflows/update-qualified-exposures.yml | 18 |
| src/pages/tweet-midi/officialAnniversaryLogos.json | manual-or-editorial |  | 14 |

## Qualification et raccordements

186 raccordements demandent une action. Les états bruts de couverture restent conservés : une composition actions hors périmètre n’est pas une nouvelle donnée collectée.

| Nature des champs | Nombre |
|---|---:|
| reference | 720 |
| live | 2838 |
| unavailable | 15 |
| archive | 338 |
| history | 1124 |
| simulation | 6 |
| editorial | 44 |

| État de raccordement | Nombre |
|---|---:|
| current | 4276 |
| manual | 22 |
| unqualified | 69 |
| outside-equity-scope | 53 |
| not-applicable | 113 |
| tracked-index-needed | 23 |
| waiting-first-year | 13 |
| collection-error | 15 |
| check-overdue | 15 |
| not-published | 16 |
| source-conflict | 2 |
| connector-needed | 23 |
| missing | 1 |
| waiting-publication | 3 |
| archived | 3 |

Le CSV `data/data-connections-backlog.csv` contient chaque raccordement restant avec source, tentative, dernier succès, consommateurs et action. Les champs financiers sans provenance, les modules non qualifiés et les archives restent visibles séparément dans le JSON.

## Statuts PEA restant à qualifier

| ISIN | État | Action |
|---|---|---|
| IE0003R87OG3 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B0M62S72 | source-conflict | Obtenir une clarification explicite de l’émetteur ou un accord des sources contradictoires. |
| IE00B0M63516 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B14X4S71 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B1FZS574 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B1FZS798 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B1FZSC47 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B2QWDY88 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B3F81K65 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B4M7GH52 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B52SF786 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B52XQP83 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B5377D42 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B5WHFQ43 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B86MWN23 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00B8KGV557 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BFM6T814 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BJ5JPJ87 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BSKRJX20 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BSKRJZ44 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BYPC1H27 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BZ048462 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |
| IE00BZ6V7883 | unqualified | Qualifier une déclaration PEA explicite liée à cet ISIN ; absence et tiret restent inconnus. |

## Exploitation

Le JSON public `data/data-automation-inventory.json` fournit les champs du catalogue, leurs sources, dates, consommateurs, valeurs numériques présentes (chemins uniquement), workflows et crons UTC, ainsi que la couverture détaillée et les diagnostics PEA. Il est régénéré à chaque build. Les derniers résultats réseau restent dans le suivi des automatisations ; cet inventaire ne prétend pas avoir relu chaque fournisseur.

Priorités : 1. statuts PEA inconnus et contradiction ; 2. champs vivants sans source/date ou sans collecteur ; 3. champs absents, en retard ou conservés après panne ; 4. modules hors catalogue et données éditoriales à séparer des chiffres. Les champs non applicables ou en attente de publication gardent leur qualification.

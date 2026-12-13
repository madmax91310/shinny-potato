# Coulisses des indices · recette du 13 décembre 2026

Base master `d1788ac`, route `/tweets-factsheets`. La maquette A reçue après la première proposition a été comparée visuellement au téléchargement du MSCI World en euros. Le titre, les deux lignes du sous-titre, le badge horizontal, les dimensions des cartes, la palette et les marques sur fond menthe ont été repris. La famille Outfit locale est une approximation typographique, la police d’origine n’étant pas identifiée. Les pictogrammes sont dessinés par le canevas. Seules les marques inversées conservent un support pour le contraste. Le comparatif porte sur les exports réels avant et après modification, en convention et devise d’origine.

## Résultats

- 52 sujets éligibles, 174 combinaisons proposées, 174 copies du presse-papiers conformes et 174 téléchargements identiques octet par octet à l’aperçu en 1 080 × 1 350. Les options d’origine et explicites se recoupent, d’où 114 fichiers PNG distincts. Aucune combinaison en échec.
- Les 52 séries sont celles des indices. Aucune série de performance propre à un ETF ni performance annualisée à 5 ou 10 ans renseignée dans ces fiches. Ces branches sont testées sur des exemples synthétiques. Le FTSE China 50 fournit cinq positions. Les 51 autres fiches fournissent dix lignes, parfois plusieurs pour la même société.
- Pour le classement indépendant par émetteur, sept indices disposent d’une composition directe exploitable, datée séparément. 26 classements proviennent d’approximations par des fonds et 19 sont indisponibles. L’outil conserve ces restrictions. Les totaux des lignes publiées restent distincts des classements agrégés.
- Les quatre sujets sans tweet ni historique sont CAC 40, Dow Jones Industrial Average, DAX et MSCI Korea. Le graphique de composition, ses sources et ses contrôles sont conservés.
- 208 emplacements de logos pour 109 ressources distinctes. Neuf PNG avec URL et empreinte dans additionalLogos.json et quatre variantes SVG pour Amazon, Nvidia, Toyota et Alphabet documentées dans public/asset-art/coulisses/sources.md. Les alias sont limités à chaque fiche. Les tests simulent aussi des fichiers absents, corrompus ou lents.
- Vérification Chromium à 1 280 px sur toutes les combinaisons, puis changements rapides, zoom et nouvelle copie et export du World net EUR à 375 px. Contrôles de dimensions, de chevauchement, de poids et d’années dans le canevas, y compris les exemples synthétiques à historique court et long. Inspection visuelle par échantillon, dont le World en pleine définition et les noms longs. La galerie est testée à 375 px pour les 174 choix en mémoire sans ressource externe. L’ouverture directe par file:// est bloquée dans ce Chromium.
- Comparaison de six exports de master avec les nouveaux téléchargements pour MSCI World, Nasdaq-100, MSCI World Health Care, FTSE EPRA Nareit Developed Dividend+, FTSE China 50 et S&P 500 Equal Weight. Une paire supplémentaire compare la première proposition à la révision du MSCI World en EUR.

## Contrôles de sources

Vérification complémentaire de la couverture [MSCI World](https://www.msci.com/documents/10199/255599/msci-world-index.pdf) et [ACWI](https://www.msci.com/documents/10199/255599/msci-acwi.pdf), de la [sélection du Nasdaq-100](https://indexes.nasdaq.com/Index/Overview/NDX), du [rééquilibrage S&P](https://www.spglobal.com/spdji/en/indices/equity/sp-500-equal-weight-index/) et du [rendement anticipé FTSE](https://research.ftserussell.com/products/downloads/FTSE_All-World_High_Dividend_Yield_Index.pdf). Pour les autres sujets, les contrôles portent sur les données et les règles du dépôt. Les documents externes de ces autres indices n’ont pas tous été revalidés indépendamment. Les dates et les liens officiels restent accessibles. Aucun changement de collecteur ni de seuil de fraîcheur.

## Reproduction

Exécuter `npm ci`, `npm run build` et `npm run verify:factsheet-tweets`. Les suites `test-index-ribbon.mjs`, `playwright-index-concentration.mjs`, `test-cross-tool-currency.mjs`, `test-automated-index-sheets.mjs`, `test-automated-indices.mjs`, `test-world-factors-step-one.mjs` et `test-property-infrastructure-step-two.mjs` ont été exécutées dans scripts. Pour rejouer le parcours avec le serveur de prévisualisation Vite au port 4173 et Chromium installé localement, exécuter les commandes suivantes.

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium INDEX_TEST_BASE_URL=http://localhost:4173/shinny-potato/tweets-factsheets node scripts/check-coulisses.mjs
node scripts/gallery-coulisses.mjs chemin/vers/anciens-png
```

Le second script lit les captures et les copies dans test-artifacts/coulisses. Le dossier facultatif contient les PNG de référence nommés par identifiant de fiche. Le fichier facultatif world-EUR.png ajoute le rendu en euros de la première proposition. Les livrables autonomes sont fournis dans la conversation.

## Inventaire vérifié

La dernière colonne concerne uniquement le second classement indépendant par entreprise. Chaque combinaison du tableau a réussi la copie et le téléchargement.

| Fiche | Combinaisons | Lignes | Composition de l’indice | Classement agrégé |
|---|---:|---:|---|---|
| MSCI USA | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI India | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| FTSE EPRA Nareit Developed Dividend+ | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| FTSE Global Core Infrastructure | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Momentum | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Minimum Volatility (USD) | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Sector Neutral Quality | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Enhanced Value | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI EM ex-China | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI ACWI IMI | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| S&P 500 Equal Weight | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| Russell 2000 | 3 | 10 | 30 novembre 2026 | Indice au 2026-12-10 |
| MSCI Emerging Markets | 9 | 10 | 30 novembre 2026 | Indice au 2026-10-28 |
| TOPIX | 3 | 10 | 9 décembre 2026 | Indice au 2026-10-30 |
| Nikkei 225 | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI ACWI | 9 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| FTSE All-World | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Small Cap | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World ex USA | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World | 9 | 10 | 30 novembre 2026 | Indice au 2026-10-28 |
| STOXX Europe 600 | 3 | 10 | 9 décembre 2026 | Indice au 2026-12-02 |
| EURO STOXX 50 | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI Europe | 3 | 10 | 30 novembre 2026 | Indice au 2026-10-28 |
| MSCI EM ex-Egypt ESG Broad CTB Select | 3 | 10 | 30 novembre 2026 | Indisponible |
| S&P 500 | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| Nasdaq-100 | 3 | 10 | 30 novembre 2026 | Indice au 2026-12-10 |
| MSCI World Consumer Discretionary | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI World Communication Services | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI World Health Care | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Financials | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI World Energy | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI World Islamic | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Materials | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Utilities | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Industrials | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World Consumer Staples | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI EM IMI | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| FTSE All-World High Dividend Yield | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| S&P Global Dividend Aristocrats Quality Income | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI World Growth | 3 | 10 | 30 novembre 2026 | Indisponible |
| FTSE China 50 | 3 | 5 | 30 novembre 2026 | Indisponible |
| FTSE EM | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI China | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI China A | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI EM Asia Screened Select ex Thermal Coal | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI Emerging EMEA ESG Transition | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI Emerging Markets Latin America | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI Latin America Selection 20/35 Capped | 3 | 10 | 30 novembre 2026 | Indisponible |
| MSCI Japan IMI | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| MSCI World High Dividend Yield Advanced Select | 3 | 10 | 30 novembre 2026 | Approximation exclue du tweet |
| Russell 1000 | 3 | 10 | 30 juin 2026 | Indisponible |
| S&P Euro High Yield Dividend Aristocrats | 3 | 10 | 30 novembre 2026 | Indisponible |

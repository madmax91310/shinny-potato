# Comparatif ETF • revue du 13 décembre 2026

Étude figée sur d4e349a9967a9c87ae796546757877344fbb2e8d. Aucun sujet ajouté. Le paramètre maquette est réservé au serveur de développement. Les textes et les exemples sont des épreuves datées, à requalifier avant toute intégration. Le parcours ordinaire reste accessible sans ce paramètre.

Après npm ci puis npm run dev, ouvrir sous /shinny-potato/comparatif-etf les liens suivants.

- ?subject=meme-indice-msci-world&maquette=A
- ?subject=meme-indice-msci-world&maquette=B
- ?subject=selection-emergents-5&maquette=B
- ?subject=world-eur-hedged&maquette=B
- ?subject=sp500-meme-indice-pea&maquette=B

À chaque changement manuel, appuyer sur Générer avant de copier. Les maquettes fixent la devise et la période. Le libellé générique « Devise d’origine » du panneau reste inadapté au cas couvert, qui compare les deux parts en euros. Les autres sélections utilisent le moteur normal. Aucun partage avec les automatisations. Les contrôles existants du texte et du modèle PNG sont appelés pour les maquettes.

## Décision proposée

Préférer B pour la première ligne décisive lisible à 320 px. Attendre la validation graphique. Ne pas étendre ces textes fixes au catalogue. Préparer ensuite un modèle commun au texte et au PNG, invalidé sur changement du sujet ou de la devise. Aujourd’hui format-images.js perd item.currency sur les deux appels du comparatif. Le test EUR sur CW8/IWDA donne deux séries EUR dans le texte et un PNG identique au natif EUR/USD. Dans le catalogue examiné, 173 choix de devise sont concernés. Il faut aussi appliquer le contrôle peaOnly du texte au PNG, refuser les doublons et comparer les méthodes de valorisation avant de présenter un écart.

## Justificatifs

- [CW8, 30 novembre](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/LU1681043599/FRA/FRA/INSTITUTIONNEL/ETF/20261130) et [IWDA, part exacte](https://www.blackrock.com/fr/intermediaries/products/251882/ishares-msci-world-ucits-etf-acc-fund). Statut de cette dernière confirmé par [Fortuneo](https://bourse.fortuneo.fr/trackers/cours-ishares-core-msci-world-ucits-etf-usd-acc-IWDA-IE00B4L5Y983-46). 10 000 × (0,38 − 0,20) / 100 = 18 € à encours constant.
- Fiches Vanguard [VHVE](https://fund-docs.vanguard.com/FTSE_Developed_World_UCITS_ETF_USD_Accumulating_9675_EU_INT_UK_EN.pdf) et [VUAA](https://fund-docs.vanguard.com/SandP_500_UCITS_ETF_USD_Accumulating_9694_EU_INT_UK_EN.pdf) au 31 octobre. Poids américain à parts égales de 84,65 %. Le thème initial contient aussi deux parts émergentes.
- BlackRock, portfolios 251891 et 251882, champs annualNav au 31 décembre 2025, contrôlés le 13 décembre 2026. IWDE 16,336386 % EUR. IWDA 21,160365 % USD. [Change BCE](https://data.ecb.europa.eu/data/datasets/EXR/EXR.D.USD.EUR.SP00.A) de fin d’année 2024 et 2025. 121,160365 × 1,0389 / 1,175 − 100 ≈ 7,13 %. Ne pas attribuer tout l’écart à la couverture.
- [PSP5, juin](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871128/FRA/FRA/RETAIL/ETF/20260630) et [SPEA, fiche BlackRock de novembre](https://www.blackrock.com/fr/particuliers/literature/fact-sheet/spea-ishares-s-p-500-swap-pea-ucits-etf-fund-fact-sheet-fr-fr.pdf), ISIN IE000DQLYVB9, lancement le 29 mai 2025. Aucune année commune terminée. Frais de PSP5 omis, la fiche de juin et le registre de décembre diffèrent.

## Recette

npm run build et les quatre audits npm run audit:etf-consistency, audit:etf-snapshots, audit:etf-annual-performance et audit:etf-completeness. Tests Node dans scripts, test-etf-themes-coverage.mjs, test-comparison-etf-details.mjs et test-comparison-automation.mjs. Vérifier les liens en développement dans un profil vierge, onglet Image puis comparaison du PNG et de l’aperçu. Vérifier la restauration sans subject. Aucune modification des composants partagés.

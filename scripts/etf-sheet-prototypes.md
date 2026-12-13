# Présentation ETF · direction B

La référence graphique est le commit `1a02f52`. La fiche est accessible sous `fiches-etf?isin=FR001400U5Q4`. La devise et la place sont des entrées du modèle commun de publication. Les angles relus sont indexés par ISIN. Pour une nouvelle part, documenter son angle dans angles.json avant activation. Les données de marché restent dans les producteurs du catalogue. Le champ de réplication vient des caractéristiques de la part.

## Portée et dates

- Les observations mensuelles de composition, de secteurs, d’encours, de performance récente et les reportings PEA ont une limite de 62 jours calendaires. Cette marge de deux mois tolère un retard de reporting. Elle peut être trop large pour les flux quotidiens et doit encore être qualifiée par flux.
- Les contrôles de caractéristiques, de cotation et de déclaration PEA du registre ont une limite de 93 jours. Une date future est refusée. Une source manquante ou un contrôle trop ancien du socle bloque copie et image. Renouveler la preuve en amont et reconstruire. Le contrôle par domaine PEA ne garantit pas à lui seul une déclaration explicite.
- Les années révolues sont conservées sans expiration. Une date de création connue exclut toute année commencée avant la part. La date de lancement et les contraintes de réplication restent à rapprocher pour toutes les parts. Les montants versés ne sont jamais additionnés au rendement total.
- Les trois premières lignes utilisent les poids bruts. Une composition de fonds synthétique, une liste déclarée partielle ou un classement non admissible sont écartés. Le contrôle de provenance des listes sans marqueur explicite reste à compléter. Le PNG réserve 204 px aux trois lignes de 68 px. Cinq lignes disposeraient de 40,8 px chacune, trop peu pour les libellés sur deux lignes. Le détail propose jusqu’à cinq lignes.

## Sources de la revue
- Amundi [API produits](https://www.amundietf.fr/mapi/ProductAPI/getProductsData), requêtes par ISIN de scripts/collect_amundi_etf.py et scripts/collect_amundi_index_exposure.py. INDEX_TOP10 pour les deux swaps, FUND_TOP10 pour les deux physiques au 09/12/2026. Encours de part au 10/12. Statuts PEA repris du registre commun, sources secondaires pour INDEP et WAT.
- [DCAM](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR001400U5Q4/FRA/FRA/RETAIL/ETF) et [Nasdaq-100](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871110/FRA/FRA/RETAIL/ETF), novembre 2026, trois sociétés communes. [DIC](https://www.amundietf.fr/pdfDocuments/kid-priips/FR001400U5Q4/FRA/FRA/20260428).
- [PAASI](https://www.amundietf.fr/pdfDocuments/kid-priips/FR0013412012/FRA/FRA/20260605), revenus à la discrétion du gérant. La baisse de 10 % de TSMC est une hypothèse toutes choses égales par ailleurs.
- [WAT](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0010527275/FRA/FRA/RETAIL/ETF), novembre 2026, dernier dividende et performance calendaire 2025.
- [INDEP](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/LU3180074463/FRA/FRA/RETAIL/ETF), octobre 2026, date de création de la classe.

## Recette locale du 13 décembre 2026

Après `npm ci`, lancer `node scripts/test-etf-sheet-prototypes.mjs`, `node scripts/test-etf-art.mjs`, les audits npm audit:etf-completeness, audit:etf-consistency, audit:etf-annual-performance, audit:etf-snapshots et audit:etf-presentations, puis `npm run lint` et `npm run build`. Servir avec `npm run preview` et lancer `node scripts/playwright-etf-presentations.mjs`. Définir PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH si nécessaire.

Le contrôle complémentaire du build local couvre 282 ISIN et 1 095 cotations. Les 825 choix initiaux de devise deviennent 3 216 combinaisons avec les places. Les 3 216 PNG 1 080 × 1 350 téléchargés correspondent aux pixels des aperçus et les 6 432 copies aux deux textes. Les neuf cas critiques ont été testés à 320, 390, 768 et 1 366 px dans Chromium, Firefox et WebKit en émulation.

La série initiale compte 1 461 années. Vingt valeurs ont été retirées avant la première année civile de la part. Pour les autres, 1 385 concordances avec les publications ou séries des émetteurs et 56 recalculs sur séries mensuelles. Certaines données de marché partagent le fournisseur de la série annuelle. Ces contrôles ne certifient pas les autres champs. Le contrôle direct des trois poids couvre 247 des 253 classements retenus. Sur six fonds iShares, une position monétaire modifie le classement toutes catégories. Sur les cinq Global X concernés, le portefeuille complet fournit les poids avant arrondi à identité, base, rangs et date concordants. Le statut PEA reste à vérifier sur 223 fiches. La relecture intégrale des versions longues et l’inspection visuelle exhaustive restent ouvertes. Conserver la PR en brouillon.

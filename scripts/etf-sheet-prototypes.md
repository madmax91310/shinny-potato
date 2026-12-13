# Présentation ETF · essai de lecture mobile

Base d’audit `d4e349a9967a9c87ae796546757877344fbb2e8d`. Essais uniquement sur le serveur Vite de développement. Après `npm ci`, lancer `npm run dev` puis ouvrir le chemin de base affiché, suivi de `fiches-etf?isin=FR001400U5Q4&maquette=B`. Retirer maquette pour le témoin, remplacer B par A pour la porcelaine. B accepte aussi FR0013412012, FR0010527275 et LU3180074463. Choisir la devise d’origine. Un autre jeu de positions, une autre date, une autre portée ou une conversion USD font revenir au format habituel. Aucun nouveau choix persisté.

Les trois poids viennent de la projection existante ETF_PUBLICATION_DATA, additionnés avant arrondi, sans renormalisation. Les barres comparent les trois lignes à la première. Les performances proviennent de la part. Le nombre de valeurs d’août reste dans les détails de l’outil, hors du PNG daté de décembre. A et B conservent les frais, le périmètre d’encours, la cotation, les enveloppes et les performances disponibles. INDEP n’a pas fini sa première année civile entière. Réexaminer ce message avant 2027. Ne pas généraliser ces textes datés.

## Sources de la revue
- Amundi [API produits](https://www.amundietf.fr/mapi/ProductAPI/getProductsData), requêtes par ISIN de scripts/collect_amundi_etf.py et scripts/collect_amundi_index_exposure.py. INDEX_TOP10 pour les deux swaps, FUND_TOP10 pour les deux physiques au 09/12/2026. Encours de part au 10/12. Statuts PEA repris du registre commun, sources secondaires pour INDEP et WAT.
- [DCAM](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR001400U5Q4/FRA/FRA/RETAIL/ETF) et [Nasdaq-100](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871110/FRA/FRA/RETAIL/ETF), novembre 2026, trois sociétés communes. [DIC](https://www.amundietf.fr/pdfDocuments/kid-priips/FR001400U5Q4/FRA/FRA/20260428).
- [PAASI](https://www.amundietf.fr/pdfDocuments/kid-priips/FR0013412012/FRA/FRA/20260605), revenus à la discrétion du gérant. La baisse de 10 % de TSMC est une hypothèse toutes choses égales par ailleurs.
- [WAT](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0010527275/FRA/FRA/RETAIL/ETF), novembre 2026, dernier dividende et performance calendaire 2025.
- [INDEP](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/LU3180074463/FRA/FRA/RETAIL/ETF), octobre 2026, date de création de la classe.

## Recette
Lancer `node scripts/test-etf-sheet-prototypes.mjs`, les cinq audits npm ETF puis `npm run build`. Sur mobile, tester recherche par ISIN, aperçu Texte et Image, copie, menu Image récapitulative, téléchargement direct et restauration. Le build normal conserve les exports carrés. Les producteurs, les composants partagés, les automatismes et le calendrier restent inchangés.

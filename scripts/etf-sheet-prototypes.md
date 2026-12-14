# Présentation ETF · fond ivoire

Ouvrir `/fiches-etf?isin=FR001400U5Q4`. La sélection détermine le nom de part, la place, le texte unique et le PNG. Les cours d’une cotation ajustée sont identifiés dans l’application, y compris si la place choisie pour le libellé est différente. Ne pas confondre cette série avec une valeur liquidative. Le PNG ne contient aucune date d’arrêté. L’année d’échéance fait partie du nom des iBonds.

## Ajouter une part ou une famille

1. Qualifier l’ISIN, la part, les cotations, la devise et les sources dans les registres habituels. Vérifier les dates de lancement, le mode de réplication et les frais annexes. Une cotation seule ne prouve aucune éligibilité.
2. Ajouter un enregistrement par ISIN à `angles.json` avec title, family, angle, what, why, risk et question. Employer {ticker} pour la place choisie. Documenter les événements historiques et les conditions du produit. Les poids, rendements et montants variables viennent des observations. Comparer les fiches partageant un indice.
3. Fournir une série mensuelle de la part exacte ou qualifier le lecteur de l’émetteur dans `scripts/refresh-sheet-periods.py`. L’exécuter sans option pour examiner les incidents puis avec `--apply` pour enregistrer les résultats contrôlés. L’option `--tracked` limite les relectures aux sources déjà admises. Examiner toute correction pour une période existante. Chaque preuve conserve l’empreinte du document. Pour les sources hors Amundi, retrouver son URL dans AUTOMATED_ETF par ISIN. Le navigateur ne reçoit aucune nouvelle clé ni URL de collecte.
4. Réutiliser une famille ou rendre un objet original carré transparent de 764 pixels en WebP, éclairé en haut à gauche, dans `public/asset-art/etf-ivoire`. Contrôler à 320 pixels et à taille réelle. Les quinze objets sont des rendus Blender créés pour ces fiches. Les contours des terres proviennent de [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), domaine public. Outfit et la police de signature sont chargées depuis les ressources locales.
5. Contrôler les deux sorties sur la part et ses variantes. L’aperçu et le bouton réutilisent le même PNG, invalidé quand la sélection change. Les erreurs de ressources sont réessayables.

## Flux des performances

Les observations cumulées de la part et les niveaux mensuels sont comparés par date dans `sheet-periods.js`. À arrêté égal, priorité au reporting émetteur puis aux observations existantes, à la valeur liquidative et enfin au cours ajusté. Les fins de mois M, M−1, M−3 et M−12 sont appariées sans interpolation. Le rendement converti multiplie le facteur de croissance par le rapport des cours de change BCE de fin et de début. Une donnée absente reste vide. La série annuelle du tweet est indépendante. Les détails conservent l’encours, la composition et l’historique.

La collecte planifiée sur master relit les rapports suivis dans le flux ETF existant. En cas d’incident, la dernière preuve est conservée et l’alerte remonte par report-failures. La PR n’exécute que le test isolé de cette nouvelle étape. Les collecteurs mensuels et le circuit de publication partagé restent inchangés. La première exécution planifiée de cette extension reste à observer après validation.

## Portée et dates

- Les observations mensuelles de composition, de secteurs, d’encours, de performance récente et les reportings PEA ont une limite de 62 jours calendaires. Cette marge de deux mois tolère un retard de reporting. Elle peut être trop large pour les flux quotidiens et doit encore être qualifiée par flux.
- Les contrôles de caractéristiques, de cotation et de déclaration PEA du registre ont une limite de 93 jours. Une date future est refusée. Une source manquante ou un contrôle trop ancien du socle bloque copie et image. Renouveler la preuve en amont et reconstruire. Le contrôle par domaine PEA ne garantit pas à lui seul une déclaration explicite.
- Les années révolues sont conservées sans expiration. Une date de création connue exclut toute année commencée avant la part. La date de lancement et les contraintes de réplication restent à rapprocher pour toutes les parts. Les montants versés ne sont jamais additionnés au rendement total.
- Les trois premières lignes utilisent les poids bruts. Une composition de fonds synthétique, une liste déclarée partielle ou un classement non admissible sont écartés. Le contrôle de provenance des listes sans marqueur explicite reste à compléter. Le détail propose jusqu’à cinq lignes.

## Sources de la revue
- Amundi [API produits](https://www.amundietf.fr/mapi/ProductAPI/getProductsData), requêtes par ISIN de scripts/collect_amundi_etf.py et scripts/collect_amundi_index_exposure.py. INDEX_TOP10 pour les deux swaps, FUND_TOP10 pour les deux physiques au 09/12/2026. Encours de part au 10/12. Statuts PEA repris du registre commun, sources secondaires pour INDEP et WAT.
- [DCAM](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR001400U5Q4/FRA/FRA/RETAIL/ETF) et [Nasdaq-100](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871110/FRA/FRA/RETAIL/ETF), novembre 2026, trois sociétés communes. [DIC](https://www.amundietf.fr/pdfDocuments/kid-priips/FR001400U5Q4/FRA/FRA/20260428).
- [PAASI](https://www.amundietf.fr/pdfDocuments/kid-priips/FR0013412012/FRA/FRA/20260605), revenus à la discrétion du gérant. La baisse de 10 % de TSMC est une hypothèse toutes choses égales par ailleurs.
- [WAT](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0010527275/FRA/FRA/RETAIL/ETF), novembre 2026, dernier dividende et performance calendaire 2025.
- [INDEP](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/LU3180074463/FRA/FRA/RETAIL/ETF), octobre 2026, date de création de la classe.

## Recette locale du 13 décembre 2026

Après `npm ci`, lancer `node scripts/test-etf-sheet-prototypes.mjs`, `node scripts/test-etf-art.mjs`, les audits npm audit:etf-completeness, audit:etf-consistency, audit:etf-annual-performance, audit:etf-snapshots et audit:etf-presentations, puis `npm run lint` et `npm run build`. Servir avec `npm run preview` et lancer `node scripts/playwright-etf-presentations.mjs`. Définir PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH si nécessaire.

Vérifier également `python scripts/test-sheet-periods.py`, `node scripts/test-sheet-rollover.mjs`, puis sur le serveur local de développement `node scripts/playwright-sheet-refresh.mjs` avec ETF_DEV_PORT si nécessaire. La simulation modifie les objets chargés en mémoire par le seul contexte Playwright. Elle ne modifie aucun fichier de données.

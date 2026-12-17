# La France en cartes • nouvelle recette du 16 décembre 2026

[Catalogue des 40 idées](france-cartes-audit.md) · [Détail des filtres, quartiles et sensibilité](france-cartes-dvf.csv) · [Contrôle indépendant du brut](france-cartes-brut.csv) · [Agrégats consommés](../src/pages/france-cartes)

## Correction de la première édition

La tête de départ 5529f490dcd7737642fb56cf2fb0502f61a7da5b utilisait les fichiers par département de mai, désormais indiqués comme archives. La livraison d’octobre révise l’année 2025. Les agrégats ont été recalculés sur les douze mois, sans ajout du semestre 2026.

|Département|Ventes simples avant → après|Q1, médiane, Q3 après (€/m²)|Surface avant → après pour 200 000 €|Avec dépendances, n et médiane|Surface et rang avec dépendances|
|---|---:|---|---:|---|---|
|Haute-Saône|52 → 53|600,00 / 965,93 / 1 265,63|209 → 207|158 à 1 167,15|171 m², 4e sur 96|
|Ardennes|76 → 82|660,85 / 971,59 / 1 393,79|206 → 206|165 à 1 123,19|178 m², 2e sur 96|
|Paris|7 529 → 7 714|7 875,00 / 9 523,81 / 11 405,56|21 → 21|13 323 à 9 583,33|21 m², 96e sur 96|

Le calcul utilise les médianes non arrondies. Les divisions donnent 207,0552, 205,8480 et 21 m². L’écart visible est de 207 − 21 = 186 m². La Haute-Saône est à trois ventes du seuil. Avec les dépendances, la Nièvre arrive en tête et la Haute-Saône perd trois places. Le filtre modifie le type de biens observés et la valeur d’une vente peut comprendre les annexes. Impossible d’attribuer l’écart à une cause unique. Les deux classements sont conditionnels aux transactions retenues. Une surface théorique ne garantit pas une annonce à ce prix.

## Double contrôle de la DGFiP

1. [Brut fiscal du 12 octobre](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres/20261012-171642/valeursfoncieres-2025.txt.zip). SHA-256 `86ee8bfb32372daf8c668b414628dbbf6f3c750ca330f2ca27ef2896d6fa49f0`. La colonne identifiant est vide. Le contrôle indépendant regroupe les lignes contiguës de même date, nature et valeur. Cette approximation peut réunir des transactions distinctes ou scinder une vente. Les seules différences d’effectif avec l’identifiant normalisé sont un appartement en plus dans le 93, une maison en plus dans le 46 et une dans le 93. Les 194 résultats à l’unité ou ND concordent.
2. [Fichier national data.gouv.fr du 20 octobre](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres-geolocalisees/20261020-114721/full-2025.csv.gz). SHA-256 `85854e21f21151e94748e6bf11657f801951854179f381b7f6abfeb9d80040a9`. Le script d’audit contrôle l’alignement ligne par ligne du brut sur date, nature, valeur, département, type, lots et surface. Seul l’identifiant est repris du fichier normalisé. Les effectifs et médianes publiables de cette seconde lecture du brut concordent avec le collecteur. L’identifiant est spécifique à chaque livraison. Les identifiants disjoints sont refusés.

Décompte national du filtre principal, sans cumul entre lignes des CSV d’audit.

|Étape|Reste|
|---|---:|
|Lignes fiscales|3 793 113|
|Identifiants de mutation|1 384 341|
|Mutations à une seule ligne|530 325|
|Nature Vente|506 180|
|Maison ou appartement|257 544|
|Zéro ou un lot|246 312|
|Prix et surface réelle bâtie finis et strictement positifs|236 235|
|Appartements avant / après seuil|62 278 / 62 105|
|Maisons avant / après seuil|173 957 / 173 957|

Le champ doublons compte 118 816 mutations contenant au moins deux lignes entièrement égales, déjà exclues parmi les multilignes. Les compteurs de lignes à valides concernent les deux types réunis et sont répétés pour faciliter la lecture. Ne pas les additionner entre variantes. La colonne n commence la ventilation par type. Quartiles inclusifs, prix d’une vente divisé par sa surface réelle bâtie une seule fois, sans écrêtage. Les 97 départements présents ont des ventes sur les douze mois. Les mutations comportant plusieurs logements ou des locaux mixtes sont exclues.

La variante « annexes » ajoute les mutations sans doublon avec un seul logement et uniquement des dépendances sans surface bâtie positive, même disposition, même parcelle, date, nature et montant, au plus un lot par ligne. Le calcul inclut le prix total une seule fois et seulement la surface du logement. Cette variante reste un test de sensibilité. Elle conserve 192 039 appartements classables sur 96 départements et 232 681 maisons sur 97.

Sur les ventes simples, le haut du classement des surfaces d’appartement donne 70, 08, 90, 02, 79. Le bas, de la plus petite à la cinquième plus petite, donne 75, 92, 94, 06, 93. Seuil inchangé de 50 ventes, soit un poids maximal de 2 % des observations par vente, sans garantie de précision. Sous ce seuil, 23 (6), 36 (17), 48 (28), 52 (14), 55 (43), 58 (30), 61 (35). Hors source, 57, 67, 68 et 976. Une absence inattendue est une erreur de collecte. Aucun zéro imputé. Classement sur valeurs brutes, rang partagé en cas d’égalité exacte, ex æquo du cinquième rang inclus. L’écart est calculé entre les deux valeurs affichées. Le prix indicatif de 60 m² est 60 fois la médiane des appartements, publié en milliers d’euros. Le budget de 10 000 à 800 000 € ne modifie pas l’ordre des surfaces.

## Couverture et unités

|Sujet|Source et calcul|Avant|Après|
|---|---|---:|---:|
|Surface d’appartement|DVF 2025, budget / médiane|90|90|
|Surface de maison|DVF 2025, maisons seules|97|97|
|Appartement de 60 m²|DVF 2025|90|90|
|Traitements et salaires|IRCOM 2024, montant / déclarations concernées|101|101|
|Retraites et pensions|IRCOM 2024, montant / foyers concernés|101|101|
|Impôt sur le revenu|IRCOM 2024, imposés / déclarations|101|101|
|Niveau de vie|Filosofi 2023, MED_SL / 1 000|97|97|
|Pauvreté|Filosofi 2023, PR_MD60 en %|97|97|
|Petites communes|Population municipale 2023, somme PMUN des communes sous 2 000 / PMUN départementale|100|100|

Les six indicateurs non immobiliers reproduisent les observations précédentes. [IRCOM 2025 et notice](https://static.data.gouv.fr/resources/limpot-sur-le-revenu-par-collectivite-territoriale-ircom/20260526-131537/ircom-2025-revenus-2024.zip) couvre les revenus 2024 déclarés en 2025. Ligne Total, colonnes L/K pour les traitements et salaires, N/M pour les retraites et pensions, I/F pour la part imposée. Montants annuels en k€ avant déduction forfaitaire, moyennes par foyer fiscal concerné. Ni salaire net EQTP, ni pension individuelle. La rubrique inclut notamment des pensions d’invalidité. Un foyer fiscal correspond à une déclaration.

[Comparateur Insee](https://www.insee.fr/fr/statistiques/2521169), diffusion du 3 septembre 2026, archive du 1er septembre. Filosofi (Insee, DGFiP, Cnaf, Cnav, CCMSA) mesure le niveau de vie de chaque personne par revenu disponible du ménage divisé par ses unités de consommation. Le seuil de pauvreté correspond à 60 % du niveau de vie médian national. Métropole et La Réunion. [Population municipale Insee](https://www.data.gouv.fr/datasets/populations-de-reference), somme des COM contrôlée contre DEP, sans addition des arrondissements, hors Mayotte. Accord des 100 agrégats avec le fichier d’ensemble antérieur. Les deux codes corses sont conservés partout. Les dates techniques des ressources du catalogue ou de l’archive ne sont pas les années observées.

## Actualisation et reprise

Le contrôle isolé [GitHub du 16 décembre](https://github.com/madmax91310/shinny-potato/actions/runs/49908885421) sur 93e2ac3 a réussi deux passages consécutifs sur le même runner public. Les quatre sources et le statut ont conservé leurs empreintes. Aucun déploiement. Deux lectures locales donnent également les mêmes empreintes des fichiers. Les erreurs, retards, changements de schéma, révisions et nouveaux millésimes sont simulés. Aucune exécution planifiée sur six mois n’a été observée.

Après intégration et publication ultérieures du code, un contrôle le lundi à 06 h 27 UTC examine les échéances du 18 et rattrape les contrôles manqués. DVF en mai, juillet et novembre, IRCOM en juin et novembre, population en janvier, juin et décembre, Filosofi en mars, juin, septembre et décembre. Vérification intermédiaire après 150 jours. Le contrôle choisit les ressources annuelles complètes, vérifie les champs et unités et rejette les pertes de périmètre, les baisses d’effectifs DVF au-delà de 20 %, les pertes de médiane et les variations de médiane supérieures à 30 %. Il ne remplace jamais une source dégradée. Limite de trois tentatives HTTP, deux pour le gros CSV. Durées bornées à 15 minutes pour la synchronisation et 22 pour les essais.

Seul le job programmé sur la branche par défaut du dépôt public peut écrire les cinq fichiers dans une branche de données indépendante `france-cartes-data`. Le script git construit un arbre sans checkout ni force, sans écriture sur master. L’application sur madmax91310.github.io consulte les agrégats sur raw.githubusercontent.com à l’ouverture puis chaque heure. Elle garde un cache local et une copie intégrée. Le SHA-256 identifie le fichier producteur. La date de vérification évolue séparément de la date de récupération. Les alertes distinguent échec et retard de plus de sept jours. Blocage des exports concernés à 190 jours sans vérification ou le 1er juillet N+2 pour DVF, N+3 pour IRCOM et N+4 pour Insee, au premier terme atteint. L’absence de réseau ou l’interdiction d’écriture de la branche peut donc conduire à un blocage. Cette branche n’a pas été créée pour tester. Le stockage a été exercé avec un dépôt nu local.

En cas d’erreur consulter le journal du job et status.json. Le prochain passage reprend les sources en échec. Pour un schéma ou une rupture réelle, revoir les nouvelles définitions, actualiser la règle et ses tests dans une PR. Le lancement manuel réalise seulement deux essais isolés. Les collecteurs n’accèdent à aucun service payant. [Tarification GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions), dépôt public et runners standard, sans cache Actions ni artefact propre au contrôle des cartes.

## Reproduction

Depuis la racine, dans un environnement Python avec xlrd 2.0.2. Utiliser un répertoire temporaire privé pour les fichiers fiscaux. Ne pas publier les mutations. Les scripts d’audit ne produisent que des agrégats.

```sh
python scripts/audit_france_dvf.py "$BRUT_ZIP" "$NORMALISE_GZ" > audit.csv
python scripts/verify_france_raw.py "$BRUT_ZIP" audit.csv > brut.csv
python scripts/check_france_cartes.py --all --folder "$CACHE"
python scripts/check_france_cartes.py --all --folder "$CACHE"
python scripts/test_france_collect.py
python -m unittest discover -s scripts -p 'test_audit_workflows.py'
node scripts/test-france-cartes.mjs
node scripts/test-france-rotation.mjs
npm run lint
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Dans un autre terminal avec les navigateurs Playwright, éventuellement PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH pour un Chromium installé.

```sh
node scripts/playwright-france-cartes.mjs
CARTES_RESULTS="$SORTIES" node scripts/playwright-cartes-exports.mjs
node scripts/test-weekly-publications.mjs
npm run verify:factsheet-tweets
```

La recette navigateur vérifie 27 PNG et 27 textes par moteur sur ordinateur, la navigation et l’export à 360, 375 et 430 px, les deux Corses, les cinq DROM, le Territoire de Belfort, le budget libre et quatre budgets usuels. Chromium teste le presse-papiers, les deux moteurs le fichier texte. Émulation Linux, sans appareil physique. Le test des fiches d’indices échoue aussi sur 5529f49 sur l’identité graphique de CARETRUST REIT INC. Aucun seuil de contrôle réduit.

## Finalisation du 17 décembre • comparaison sur la livraison d’octobre

[606 lignes, 101 départements × 3 sujets × 2 méthodes](france-cartes-comparaison.csv). Reproduire après la commande d’audit ci-dessus et comparaison du résultat avec france-cartes-dvf.csv.

```sh
cmp audit.csv docs/france-cartes-dvf.csv
python scripts/compare_france_dvf.py > comparaison.csv
cmp comparaison.csv docs/france-cartes-comparaison.csv
```

A conserve les seules ventes simples définies ci-dessus. B inclut A et ajoute les mutations avec annexes admissibles, un prix par mutation et la seule surface du logement au dénominateur. Les dépendances peuvent augmenter le prix attribué au m² du logement. L’échantillon change aussi. Le signe du déplacement de la médiane n’est donc pas imposé. On conserve **A** pour les trois cartes. Il s’agit d’estimer une surface résidentielle ou le prix de 60 m². A limite le mélange avec des annexes non ventilables, au prix d’une sélection plus stricte. Les deux méthodes gardent le seuil de 50 ventes. B est une analyse de sensibilité, avec un avantage en effectif. Ni A ni B ne garantissent un bien à ce prix.

Les exclusions du CSV sont les autres mutations du département, y compris les autres types. Voir le fichier DVF pour le détail des filtres. Quartiles en €/m², résultats en m² ou en milliers d’euros pour 60 m². Le premier rang correspond à la plus grande surface ou au prix le plus faible. Les colonnes inverses partent de l’autre extrémité. Les écarts sont B moins A. Une case de rang vide indique une valeur non publiable ou hors du champ commun. La colonne des égalités apparentes donne les codes de même affichage mais de rang distinct, par exemple 90 et 02 à 154 m² en A. Les égalités exactes partagent le rang.

|Sujets et champ|Cinq premiers A → B|Cinq derniers, depuis le dernier A → B|
|---|---|---|
|Appartements et 60 m², 90 → 96|70 08 90 02 79 → 58 08 52 70 55|75 92 94 06 93 → 75 92 06 94 74|
|Mêmes sujets, 90 communs|70 08 90 02 79 → 08 70 02 90 43|75 92 94 06 93 → 75 92 06 94 74|
|Maisons, 97 communs|23 58 55 52 36 → 23 55 58 52 36|75 92 06 94 74 → mêmes cinq|

La Haute-Saône passe du rang 1 au rang 2 à champ commun et au rang 4 en incluant les nouveaux entrants. Seule la Creuse reste sous le seuil en B pour les appartements. Le texte privilégie les estimations chiffrées, mentionne la sensibilité et indique les effectifs. Les 27 ouvertures et les parcours complets aux quatre largeurs sont maintenant contrôlés par les scripts de rotation et d’export. Le correctif Russell 2000 réutilise les marques CareTrust et Ryman et ajoute celles de TG Therapeutics et Krystal Biotech, avec vérification des quatre fichiers par empreinte. Il remplace le constat d’échec initial des fiches.

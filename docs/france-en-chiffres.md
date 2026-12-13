# La France en chiffres • édition du 13 décembre 2026

La route `/france-100-menages` reste celle de l’outil. Le style A vertical est retenu. Les 28 fiches historiques admissibles gardent leurs neuf styles. Le paramètre `sujet` accepte les anciens identifiants ainsi que les codes de l’inventaire. Exemples pour une installation sous le chemin du dépôt

- `/shinny-potato/france-100-menages?sujet=pea&design=illustrated`
- `/shinny-potato/france-100-menages?sujet=N08&debut=2010`

Les favoris, dates de publication déclarées et textes sont locaux au navigateur. Les anciennes sauvegardes JSON v1 se restaurent sur le sujet concerné, avec relecture avant export. La v2 ajoute le style, le millésime et les champs de suivi. Une personnalisation conserve la dernière version relue comme référence. Une modification de période ou du contenu de référence nécessite une validation. La saisie libre reste sous responsabilité éditoriale.

## Périmètres et décisions

[Inventaire des 151 entrées](france-en-chiffres.csv). Les 32 textes N et les 90 pistes P forment les 122 propositions. 145 entrées sont retenues, cinq archivées et une suspendue. X01 s’ajoute à part, soit 146 fiches. P38 et P39 traitent de la localisation du prestataire et de la nature du premier achat. P45 isole l’investissement non financier. P29 étudie l’âge des donataires sans inférer une parenté. Les montants financiers par âge ne mesurent pas la liquidité. Les professions proposées portent sur une sélection d’indépendants. Les pensions nationales sont distinctes du patrimoine par ancienne profession. Les mutations dans l’ancien couvrent tous les acquéreurs.

E27 reste bloquée même via `bills-on-time`. Le [Focus provisoire, figure 3](https://www.insee.fr/fr/statistiques/8967255) donne 9,9 % pour « Payer à temps les loyers, intérêts, factures ». Le [classeur SRCV du 29 septembre](https://www.insee.fr/fr/statistiques/fichier/9051730/srcv_pms_fm_ensemble_pop.xlsx), onglet sexe, D17, donne 9,8 % pour les impayés de mensualités d’emprunts, de loyers ou de factures d’électricité, eau, gaz, etc. Les deux portent sur début 2025, personnes en logement ordinaire en métropole. Le changement de libellé et l’écart interdisent une substitution silencieuse. Le fichier ne suffit pas à attribuer l’écart à une cause précise. X01 emploie la formulation du classeur, sans variation. E28 reste explicitement provisoire. Le registre historique partagé reste intact.

## Scénarios et périodes

Les hypothèses sont traitées dans scenarios.js. Les onze simulations n’appellent aucun taux en ligne. Elles se règlent dans « Modifier la simulation ». Les montants acceptent le point ou la virgule, au plus deux décimales. L’encours initial est le capital emprunté. L’apport et le prix concernent les scénarios d’achat. Les mensualités utilisent le taux nominal annuel divisé par douze. Le facteur d’annuité est (1 − (1+i)⁻ⁿ)/i, ou n à taux nul. On ajoute les cotisations sur capital initial ou sur le solde d’ouverture de chaque mois, puis les frais à part. Les écarts sont calculés avant arrondi, d’où un centime possible en soustrayant deux coûts affichés. P64 utilise le prélèvement maximal, les autres crédits et le taux d’effort choisi. Le revenu est arrondi à l’euro supérieur. Il ne garantit aucun accord.

N22 suppose un démarrage en janvier 2027, modifiable. Versements et primes ont lieu en fin de mois. La première prime est repérée depuis le début de la simulation. Le cumul en centimes s’arrête au premier franchissement, dans une limite de 1 200 mois. N28 utilise un taux mensuel équivalent et une dernière échéance ajustée. P65 conserve la mensualité ou la date de fin. P78 applique chaque performance avant retrait. Les méthodes détaillées sont affichées sous le texte.

Les 27 sujets comparables comprennent trois historiques directs, 17 comparaisons facultatives avec choix et sept paires uniques. Aucune interpolation. Pour les pensions des résidents, 2018 et 2019 sont fragiles, la croissance 2020 utilise donc aussi une base exclue. Les taux de détention en métropole et en France hors Mayotte restent séparés. Huit sujets ont un sélecteur d’indicateur. N05 utilise AGE, colonne G pour les médianes et B pour les moyennes, lignes 5 à 10 en brut et 14 à 19 en net. PCS utilise D, I, B et G. Le millésime est celui de l’enquête. Le texte personnalisé est conservé avec ses options locales, avec relecture explicite après changement. Les URL historiques conservent leur chemin, avec fin en complément de debut.

## Surveillance et qualification

Les 1er et 16 à 08 h 20 UTC, le workflow économique réutilise ses sept pages Insee en cache éphémère. Le 1er, 38 références correspondent à 37 documents uniques. Le 16, les quatre publications rapides complètent le cache. Aucun changement de permission. L’étape est bornée à deux minutes et non bloquante. Elle ne modifie aucun montant. Le seul chemin supplémentaire admis par le producteur est le registre de suspension src/data/france-edition-review.json, validé par le circuit existant. En PR, aucune écriture de publication. Après fusion éventuelle, contrôler le premier artefact economic-observations, fichier france-observation.json, le temps de collecte et la concordance des URL puis la première passe complète du mois. La date de contrôle de la fiche reste celle de la qualification humaine.

En local, lancer python scripts/check_france_sources.py après installation des dépendances économiques, de Node et de pdftotext. L’option --quarantine persiste les suspensions sans les lever automatiquement. Les empreintes de fichier ou de texte sont doublées de signatures des cellules, nombres, libellés de champ et observations des modes disponibles. Les corrections plausibles déclenchent une vérification des fiches associées. Les indisponibilités et les nouvelles éditions candidates gardent la preuve antérieure datée. Les URL sont suivies via le collecteur, le catalogue Insee et les liens entre bulletins Banque de France quand ils existent. Les nouvelles adresses des PDF, les études ponctuelles, un lien absent, un déplacement de colonne, des chiffres homonymes ou une nouvelle définition hors du vocabulaire surveillé nécessitent un contrôle humain. Un changement de libellé isolé figure au rapport. Les empreintes ne prouvent pas à elles seules la validité financière.

Pour requalifier, contrôler édition, champ, notes et cellules. Mettre à jour les données, les textes et la référence. Régénérer les empreintes des seules preuves relues avec fingerprint et signature(url, raw, targets(observations(), clé)). Retirer uniquement les codes requalifiés de src/data/france-edition-review.json. Rejouer les tests avant tout changement. Les projections du build ne sont pas à versionner.

## Vérification locale

    python -m unittest discover -s scripts -p 'test_france_sources.py'
    python -m unittest discover -s scripts -p 'test_economic_data.py'
    node scripts/audit-household-statistics.mjs
    node scripts/test-economic-consumers.mjs
    node scripts/test-household-benchmarks.mjs
    node scripts/test-france-editions.mjs
    npm run build
    node scripts/test-household-sculpture.mjs
    node scripts/playwright-tools.mjs --households
    node scripts/test-publication-studio.mjs

Pour les exports réels, lancer Vite preview en local sur le port 4377 puis, dans un autre terminal

    FRANCE_BASE=http://localhost:4377/shinny-potato FRANCE_OUT=/tmp/editions node scripts/test-france-editions.mjs

Le test intercepte le presse-papiers et enregistre uniquement des données de catalogue. `BROWSER=firefox` ou `BROWSER=webkit` sélectionne le navigateur. `FRANCE_FAST=1` limite le parcours à neuf fiches, avant les tests de restauration et de largeur. Aucun compte de réseau social nécessaire.

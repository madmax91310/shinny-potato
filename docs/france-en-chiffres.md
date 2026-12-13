# La France en chiffres • édition du 13 décembre 2026

La route `/france-100-menages` reste celle de l’outil. Le style A vertical est provisoire. Les 28 fiches historiques admissibles gardent leurs neuf styles. Le paramètre `sujet` accepte les anciens identifiants ainsi que les codes de l’inventaire. Exemples pour une installation sous le chemin du dépôt

- `/shinny-potato/france-100-menages?sujet=pea&design=illustrated`
- `/shinny-potato/france-100-menages?sujet=N08&debut=2010`

Les favoris, dates de publication déclarées et textes sont locaux au navigateur. Les anciennes sauvegardes JSON v1 se restaurent sur le sujet concerné, avec relecture avant export. La v2 ajoute le style, le millésime et les champs de suivi. Une personnalisation conserve la dernière version relue comme référence. Une modification de période ou du contenu de référence nécessite une validation. La saisie libre reste sous responsabilité éditoriale.

## Périmètres et décisions

[Inventaire des 151 entrées](france-en-chiffres.csv). Les 32 textes N et les 90 pistes P forment les 122 propositions. 145 entrées sont retenues, cinq archivées et une suspendue. X01 s’ajoute à part, soit 146 fiches. P38 et P39 traitent de la localisation du prestataire et de la nature du premier achat. P45 isole l’investissement non financier. P29 étudie l’âge des donataires sans inférer une parenté. Les montants financiers par âge ne mesurent pas la liquidité. Les professions proposées portent sur une sélection d’indépendants. Les pensions nationales sont distinctes du patrimoine par ancienne profession. Les mutations dans l’ancien couvrent tous les acquéreurs.

E27 reste bloquée même via `bills-on-time`. Le [Focus provisoire, figure 3](https://www.insee.fr/fr/statistiques/8967255) donne 9,9 % pour « Payer à temps les loyers, intérêts, factures ». Le [classeur SRCV du 29 septembre](https://www.insee.fr/fr/statistiques/fichier/9051730/srcv_pms_fm_ensemble_pop.xlsx), onglet sexe, D17, donne 9,8 % pour les impayés de mensualités d’emprunts, de loyers ou de factures d’électricité, eau, gaz, etc. Les deux portent sur début 2025, personnes en logement ordinaire en métropole. Le changement de libellé et l’écart interdisent une substitution silencieuse. Le fichier ne suffit pas à attribuer l’écart à une cause précise. X01 emploie la formulation du classeur, sans variation. E28 reste explicitement provisoire. Le registre historique partagé reste intact.

## Maintenance

1. Le collecteur économique existant alimente les observations des sept pages historiques. Le module compare valeur, période, champ, deuxième série éventuelle, statut et référence qualifiés aux preuves collectées. Une simple nouvelle consultation ne redéfinit pas le millésime. Une divergence bloque les sorties des sujets dépendants. Les sources réservées au module sont des instantanés relus.
2. Exécuter explicitement `python scripts/check_france_sources.py --quarantine` avant revue dans une branche isolée avec les dépendances de `scripts/economic-requirements.txt`. Sans option le contrôle est en lecture seule. La commande compare les 38 références externes aux empreintes dans `scripts/france-sources.json`. Elle surveille les fichiers Excel, PDF et le texte des pages, y compris les libellés. Elle retourne un code non nul si une URL échoue ou change. Une panne conserve la dernière valeur datée. Une modification ajoute une alerte dans le fichier local `review.json`, sans effacer les précédentes. Une mise en page peut déclencher une fausse alerte. Aucune tâche planifiée. Les nouveaux numéros d’étude à URL différente nécessitent une veille selon la fréquence de `references.json`.
3. Comparer les tableaux et les populations ligne à ligne. Dans `editions.json`, les variables v0, v1, etc. suivent les valeurs numériques aplaties dans l’ordre du visuel. Les montants illustratifs, calculs secondaires et phrases de classement nécessitent aussi une relecture. Ne pas modifier une valeur sans vérifier les autres publications de sa source. Conserver les preuves datées et le diff. Pour les évolutions, garder uniquement des observations homogènes, sans inventer d’année. Le Smic utilise des moyennes annuelles achevées. La médiane privée utilise l’indice publié à prix constants. Les segments de la courbe de détention relient les seules enquêtes observées. Les comparaisons à deux dates ont un seul départ admissible.
4. Mettre à jour la référence et l’empreinte seulement après revue, puis retirer uniquement sa clé de quarantaine. Rejouer les tests avant tout changement. Les simulations sont locales et sans taux en direct. Les revenus minimaux illustratifs sont arrondis à l’euro supérieur. Les intérêts sont calculés avant arrondi.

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

Le test intercepte le presse-papiers et enregistre uniquement des données de catalogue. `BROWSER=firefox` ou `BROWSER=webkit` sélectionne le navigateur. `FRANCE_FAST=1` limite le parcours à huit fiches, avant les tests de restauration et de largeur. Aucun compte de réseau social nécessaire.

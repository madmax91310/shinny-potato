# La France en cartes • Méthodes et recette

Route `/france-en-cartes`. [Catalogue, liens et licences](france-cartes-audit.md). [Caches et rendu](../src/pages/france-cartes). Contrôles effectués le 16 décembre 2026 dans le poste Cloud. Aucune publication, aucune donnée individuelle dans le dépôt. L’outil n’appelle aucun service à l’ouverture.

## Ventes

Les [statistiques agrégées](https://www.data.gouv.fr/datasets/statistiques-dvf) ne fournissent pas directement la médiane de l’année civile 2025 avec notre filtre. Les 97 CSV géolocalisés normalisés par data.gouv.fr portent la date du 18 mai 2026 dans l’index servi. Le catalogue DVF brut DGFiP présente aussi une livraison du 12 octobre 2026 incluant le premier semestre 2026. Aucune affirmation que les corrections d’octobre figurent dans les CSV servis. Le cache représente une photographie annuelle 2025, susceptible de révision. Les 97 empreintes SHA-256 et URL des fichiers compressés sont dans dvf.json.

Une vente doit avoir une seule ligne dans son fichier départemental pour son identifiant de mutation, y compris si plusieurs lignes semblent identiques. Toute vente complexe est ainsi écartée, même pour un appartement vendu avec une cave sur une autre ligne. Filtre conservateur potentiellement sélectif, sans reconstitution des lots ni répartition de la valeur. Pas de rapprochement inter-départements. Lecture de la surface réelle bâtie déclarée, qui diffère de la surface Carrez. La médiane résiste à des extrêmes mais ne corrige ni les erreurs déclaratives ni les écarts de qualité ou de localisation. Aucun écrêtage arbitraire des ratios positifs.

| Étape exclusive, année 2025 | Mutations |
|---|---:|
|Plusieurs lignes|841 425|
|Nature différente de Vente ou local hors appartement et maison|229 230|
|Nombre de lots différent de 0 ou 1|10 755|
|Valeur ou surface non positive ou manquante|129|
|Appartements restants avant seuil|60 886|
|Maisons restantes avant seuil|171 626|

La médiane porte directement sur les valeurs foncières divisées par les surfaces individuelles. Le seuil éditorial de 50 ventes garantit au moins 25 observations de chaque côté de la médiane, bornes incluses. Une observation représente au plus 2 % des observations, sans garantie de précision statistique. Les 90 départements publiés regroupent 60 715 ventes d’appartements. Les sept sous le seuil sont 23 (6), 36 (17), 48 (28), 52 (14), 55 (41), 58 (30), 61 (35). Les 97 départements disponibles dépassent le seuil pour les maisons. Hors DVF pour les deux types, 57, 67, 68 et 976. Sous 90 départements valides sur 101, soit environ 89 % du territoire en nombre de départements, aucun classement ni export. Une carte ne vaut pas offre de vente.

Deuxième calcul indépendant sur les mêmes CSV avec pandas, suppression des identifiants répétés par drop_duplicates avec keep=False, filtre des ventes et médiane des ratios par type. Accord sur les 14 effectifs et les 13 médianes publiables, tolérance absolue 10⁻⁸. Les médianes ci-dessous sont présentées au centime.

|Code|Appartements · n|€/m²|Maisons · n|€/m²|
|---|---:|---:|---:|---:|
|75|7 529|9 544,44|106|12 986,11|
|70|52|958,01|552|1 178,32|
|06|4 386|5 000,00|874|5 126,39|
|971|450|3 337,73|623|1 913,04|
|2A|494|4 117,95|230|3 931,88|
|23|6|ND|262|863,10|
|13|4 388|3 285,71|3 660|3 735,78|

Le classement utilise les valeurs brutes. Les ex æquo exacts partagent le rang et restent inclus au cinquième rang. Deux valeurs à 155 m² affichés peuvent donc être distinctes. Les classes, libellés, listes et écarts portent sur les valeurs arrondies à l’unité. Budget entier de 10 000 à 800 000 € pour conserver des bornes distinctes et des étiquettes lisibles. Trois palettes. Le PNG est produit à partir du même canevas que l’aperçu. Les contours vectoriels sont projetés en Lambert-93 pour la métropole, avec changements d’échelle pour la Corse, Paris et la petite couronne et pour les cinq encarts ultramarins. L’échelle des encarts ne permet pas de comparer les superficies.

## Autres sources

- IRCOM 2025, 101 tableaux de revenus 2024, ligne « Total » départementale. Exclusion du fichier hors départements. Les montants sont en milliers d’euros avant déduction forfaitaire, divisés par les foyers concernés. La rubrique pensions comprend notamment l’invalidité et certaines rentes. Les effectifs de déclarations ne comptent ni des emplois EQTP ni des retraités individuels. La part imposée utilise tous les foyers.
- Recensement 2023, 100 départements hors Mayotte. Somme des populations municipales des communes et nombre de lignes vérifiés département par département. Les 45 arrondissements de Paris, Lyon et Marseille dépassent chacun le seuil, donc aucun n’alimente le numérateur. Une petite commune n’est pas nécessairement rurale.
- Filosofi 2023, 97 départements dont La Réunion. Insee, DGFiP, Cnaf, Cnav et CCMSA. Le niveau de vie annuel est le revenu disponible du ménage rapporté à ses unités de consommation, attribué à chaque personne. Médiane annuelle en k€ et taux de pauvreté en %, affichés à l’unité. Les champs DEP, unités, coefficients, statuts et codes sont contrôlés.

## Reproduire et actualiser

Exécuter à la racine dans un environnement Python avec xlrd 2.0.2 pour IRCOM. Chaque collecte écrit exclusivement un fichier *.candidate.json neuf dans le répertoire courant. Archiver le précédent candidat avant de recommencer. Comparer les empreintes, contrôles et variations avant de proposer le remplacement du cache correspondant en revue. Les URL latest sont mobiles. Les données individuelles ne sont pas archivées.

```sh
python scripts/france_collect.py dvf 2025
python scripts/france_collect.py insee 2023 8680726
python scripts/france_collect.py filosofi 2023
python scripts/france_collect.py ircom 2024 "$(node -p "require('./src/pages/france-cartes/ircom.json').url")"
python scripts/check_france_cartes.py
python scripts/test_france_collect.py
node scripts/test-france-cartes.mjs
npm run lint
npm run build
```

Pour les contours, enregistrer le GeoJSON indiqué dans le catalogue et exécuter `python scripts/france_contours.py departements-1000m.geojson > geo.candidate.json` avec Shapely 2.2 et pyproj 3.8. L’empreinte est épinglée. Les chemins dérivés restent sous ODbL.

Les quatre collectes réseau locales répétées ont donné « Identique ». Une panne, une rupture de schéma, un recul de couverture ou une variation excessive bloquent la promotion. Le contrôle périodique est en lecture seule sur runner standard Linux du dépôt public. Fréquences de contrôle dans freshness-policy.json. DVF en mai et novembre, IRCOM en juin et novembre, recensement en décembre, janvier et juin, Filosofi en mars et septembre. Une nouvelle édition du recensement exige de vérifier l’identifiant Insee. Le contrôle signale les évolutions, sans commit ni déploiement. Limite d’utilisation de 190 jours depuis la collecte, avec butoir au 1er juillet N+2 pour DVF, N+3 pour IRCOM, N+4 pour les deux séries Insee. Les millésimes restent explicites. Le cache du 16 décembre expire le 24 juin 2027 UTC. Six mois constituent un horizon de validité technique. Les publications futures et la planification distante n’ont pas été observées.

## Recette

Après le build, démarrer `npm run preview -- --host 127.0.0.1 --port 4173` et exécuter `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/playwright-france-cartes.mjs` dans un second terminal. Utiliser Chromium Playwright par défaut si installé.

- Observé sur Chromium à 1 400 et 375 pixels, avec les deux vues mobiles, copie intégrale dans le presse-papiers, budget modifié puis restauré avec brouillon préservé, marquage et annulation, sélection des neuf sujets. Le test compare les octets de l’aperçu au téléchargement et redécode le PNG 1080 × 1350. Contrôle visuel du PNG à 375 pixels, codes denses à agrandir sur petit écran. Aucun appareil physique ni Safari testé.
- Simulé dans les tests, bascule annuelle, révision, indisponibilité, schéma invalide, ventes multiples, seuils, ex æquo, faible couverture, expiration et calendrier. Les suggestions utilisent les semaines UTC. L’historique est local à ce navigateur. Les brouillons par sujet et budget restent en mémoire pendant la session sur la page. Pas d’envoi à X. Un compte permettant les publications longues est nécessaire pour le texte complet.

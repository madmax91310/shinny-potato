# Pouvoir d’achat annuel

## Chemin des données

Sur master 4a904ee, le module purchasing-power/lib.js rapportait le dernier niveau mensuel de purchasing-power-observations.json à la moyenne annuelle initiale. Les modes utilisaient aussi une progression hypothétique et l’IRL. Le collecteur historique refresh_purchasing_power.py, les données mensuelles, l’IRL, le SMIC, les consommateurs de repères et le radar restent séparés du nouveau calcul.

Sur /pouvoir-achat et dans le sélecteur /tweet-midi, les deux moteurs injectent les mêmes suggestions et la même fonction annualItem. Le fichier src/pages/purchasing-power/annual.js lit uniquement src/data/annual-ipc.json. Chaque sélection valide embarque ses lignes, sa période, ses chiffres et son texte. Workspace montre et copie ce texte via copyPublicationText. Le module purchasingPowerImage.js dessine le même résultat pour PublicationPreview et le PNG téléchargé. La banque de suggestions suit le dernier millésime commun. Un changement de réglage renouvelle immédiatement la publication. Aucune requête INSEE au chargement.

Le sélecteur commun conserve aussi une comparaison mensuelle indépendante. Choisir son année de départ active le calcul historique et son visuel. Le retour aux cinq formats restaure la sélection annuelle. Cette comparaison ne fait partie ni des suggestions annuelles ni de la page /pouvoir-achat.

## Source et champ

[Requête de collecte SDMX](https://bdm.insee.fr/series/sdmx/data/IPC-2025/A.IPC.SO.00+01+03+073+09+1111+121+SO.SO+4007.INDICE.ENSEMBLE.FE.SO.BRUT.2025.FALSE?startPeriod=2010) · [Structure INSEE](https://bdm.insee.fr/series/sdmx/datastructure/FR1/IPC-2025) · [Contrôle par IDBANK](https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/011814639+011814669+011814260+011815451+011817101+011817717+011817822+011816725?startPeriod=2010).

Contrôle du 14 décembre 2026. Les deux requêtes concordent sur 128 niveaux publiés, années 2010 à 2025 incluses. IPC France FE, ensemble des ménages, indices annuels bruts en base 2025, nomenclature COICOP 2018 ou regroupement énergie. Seuls les indices de fréquence A, type A, statut A et qualité DEF sont admis. Aucun calcul à partir des mois.

| IDBANK | Poste retenu | Code |
| --- | --- | --- |
| 011814639 | Ensemble, repère hors classement | 00 |
| 011814669 | Produits alimentaires et boissons non alcoolisées | 01 |
| 011814260 | Énergie | PRIX_CONSO 4007 |
| 011815451 | Articles d’habillement et chaussures | 03 |
| 011816725 | Services de transport de passagers | 07.3 |
| 011817101 | Loisirs, sport et culture | 09 |
| 011817717 | Restaurants, cafés et similaires | 11.1.1 |
| 011817822 | Assurance | 12.1 |

La division 01 précise le champ du panier et évite un doublon avec 011814162. Les transports 07 incluent les carburants déjà couverts par l’énergie. Les divisions 11 et 12 incluent aussi l’hébergement et les services financiers. Seuls les sous-ensembles indiqués entrent dans cette sélection non exhaustive. L’IRL ne mesure pas les prix des loyers.

Les salaires et budgets sont multipliés par le rapport des niveaux fin/début. L’écart annuel vaut douze fois la différence mensuelle avant arrondi. Le solde nominal fixe est multiplié par le niveau initial divisé par celui de chaque année. La courbe conserve toutes les années. Le classement trie les rapports de chaque série avant affichage. Un revenu de référence est multiplié par le rapport passé/référence. Le rendu français arrondit à deux décimales au maximum, sans signe pour un zéro arrondi. Les montants libres vont de 0,01 à 999 999 999,99 €.

## Maintenance et publication

Le workflow update-publication-observations.yml est quotidien à 07 h 40 UTC. Seule l’exécution du 20 UTC et le lancement manuel sans ciblage anniversaire interrogent le flux annuel. Les horaires GitHub peuvent être décalés. La cible est la dernière année civile terminée. Une observation manquante en fin de série ou provisoire déclenche une attente sans alerte. Toute anomalie structurelle ou réseau conserve le fichier et remonte dans le rapport commun, avec nouvel essai au passage mensuel suivant. Les journaux portent la date UTC et les identifiants. Le remplacement atomique exige un historique continu et définitif des huit séries. Une extension de la sélection exige une revue du registre et de tout l’historique.

Pour une révision historique signalée, comparer les deux flux et vérifier les changements imprimés. Sur une branche de revue, lancer `python scripts/refresh_annual_ipc.py --corrections` pour isoler les valeurs déjà publiées. Conserver le diff et les références dans la PR. Le prochain passage ordinaire peut ensuite intégrer l’année suivante. Un changement de base demande une nouvelle qualification.

Après fusion initiale et publication du code, les contrôles du producteur, le build et Playwright précèdent commit-validated-data.sh sur master. La nouvelle source appartient aux chemins de ce script et au registre validated-data-producers.json. publish-validated-data.yml reçoit explicitement le SHA modifié et le producteur, contrôle les fichiers attendus, compose avec le code publié et vérifie Pages. Un IPC inchangé ne crée aucun diff. D’autres collectes du même workflow peuvent publier leurs propres changements. Les contrôles communs ou des protections nouvelles peuvent bloquer la livraison. Aucun déploiement de cette branche n’a été demandé.

## Recette reproductible

- `python -m unittest discover -s scripts -p 'test_publication*.py'` avec les dépendances du workflow, dont les simulations locales du collecteur.
- `node scripts/test-annual-ipc.mjs`, `node scripts/test-format-loading.mjs`, `node scripts/test-validated-data-publisher.mjs`.
- `npm run build`, `node scripts/playwright-publication.mjs`, `node scripts/test-purchasing-power-receipt.mjs`, `node scripts/test-weekly-publications.mjs`.
- Recoupement indépendant en décimal sur SERIES_BDM. De 2010 à 2025, 2 000 × 100 / 78,31 donnent 2 553,95 €, le panier de 400 € donne 2 039,56 € d’écart annuel avec 70,18 puis 100, et 10 000 € représentent 7 831 € de 2010. L’énergie passe de 59,21 à 100, soit +68,89 %. Pour 3 000 € de 2025, le niveau 82,68 donne 2 480,40 € de 2015.
- Galerie hors distribution. Deux cas par format à 375, 390 et 1 440 px sous Chromium, vérification du presse-papiers et égalité binaire aperçu/PNG. Les simulations locales ne constituent pas une observation d’un renouvellement de production.

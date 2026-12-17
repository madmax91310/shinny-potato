# La France en cartes • Extension du 17 décembre 2026

Les séries sont annuelles. Les fichiers JSON de [l’outil](../src/pages/france-cartes/) portent le millésime observé, la date de mise à jour, la date de collecte et les URL complètes. Pour les trois nouvelles sources, `fileHash` identifie le fichier primaire en SHA-256 et `sha256` la version composée, incluant les dépendances. Les neuf cartes initiales conservent leurs entrées. Le fond reste celui de #1615, [Contours administratifs](https://www.data.gouv.fr/datasets/contours-administratifs/) sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), avec les trois liens dans le texte joint au PNG.

## A • Seuil des 10 % les plus aisés

Le [comparateur](https://www.insee.fr/fr/statistiques/2521169) ne porte pas le D9. Le [catalogue Melodi](https://api.insee.fr/melodi/catalog/all) donne la dernière édition française du [cube Filosofi DS_FILOSOFI_CC](https://api.insee.fr/melodi/file/DS_FILOSOFI_CC/DS_FILOSOFI_CC_2023_CSV_FR). [Notice](https://www.insee.fr/fr/statistiques/8984748). Insee-DGFiP-Cnaf-Cnav-CCMSA, [Licence Ouverte 2.0](https://www.insee.fr/fr/information/2008466). Données 2023, ZIP mis à jour le 06/08/2026, collecté le 17/12/2026.

Le dictionnaire désigne D9_SL comme le 9ᵉ décile du niveau de vie. L’unité EUR_YR et le multiplicateur 0 donnent des euros par an. Contrôler D9_SL ≥ MED_SL dans le même cube, puis diviser par douze. Les 97 départements de métropole et de La Réunion disposent d’une observation. La référence FM de 46 500 € par an concerne exclusivement la métropole. Le texte l’omet si elle manque.

## B • Taxe foncière laissée en attente

Le [classeur départemental DGFiP](https://www.impots.gouv.fr/taxe-sur-le-foncier-bati-et-non-bati) du 05/05/2026 fournit un montant par **avis** et un nombre d’avis en milliers, TEOM comprise hors part incitative. Exemple 2025 en Essonne, 2 807,84 € et 443,61 milliers d’avis. Le tableau ne sépare ni les habitations des locaux professionnels ni les particuliers des personnes morales. Les avis ne dénombrent ni des particuliers distincts ni des logements. La localisation d’un bien ne permet pas de dédupliquer ses propriétaires.

Le [n°46 de DGFiP Statistiques](https://www.impots.gouv.fr/node/28308) distingue les catégories de propriétaires au niveau national. Les cartes des locaux d’habitation donnent des montants par m² par intercommunalité. La publication inclut taxes annexes et frais de gestion. Les [éléments d’imposition REI](https://www.data.gouv.fr/datasets/impots-locaux-fichier-de-recensement-des-elements-dimposition-a-la-fiscalite-directe-locale-rei-4/) ne permettent pas d’apparier ces montants aux effectifs recherchés. Les taux communaux ne suffisent pas. [Conditions de réutilisation DGFiP](https://www.impots.gouv.fr/les-principes-de-diffusion-des-donnees-statistiques-de-la-dgfip).

Pour reprendre, demander à la DGFiP par département du bien le montant annuel réellement dû après exonérations et dégrèvements sur les logements des personnes physiques, avec traitement explicite des frais, de la TEOM et des indivisions, et l’effectif distinct correspondant. À défaut, obtenir le couple montant et nombre de logements du même champ. Aucun choix, extrapolation ou export fiscal ajouté.

## C • Loyer indicatif de 60 m²

[Carte des loyers du ministère et de l’ANIL](https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/), [notice](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145128/note-methodologique.pdf), [guide](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145105/guide-dutilisation-des-donnees.pdf). Licence Ouverte 2.0. Mention requise « Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin ». Fichier du 11/12/2025, annonces de 2019 à 2025, prédiction pour le troisième trimestre 2025. Location vide, charges comprises, toutes typologies d’appartements, 52 m² et 22,2 m² par pièce. Le fichier ne fournit ni appartement de 60 m² ni montant départemental signé.

Poids du [recensement Insee 2023](https://api.insee.fr/melodi/file/DS_RP_TD_LOGEMENT_CARACT_PRINC/DS_RP_TD_LOGEMENT_CARACT_PRINC_2023_CSV_FR) du 28/07/2026, Licence Ouverte 2.0. Dictionnaire inclus. DS_RP_TD_LOGEMENT_CARACT_PRINC, DWELLINGS, DW_MAIN, TDW 2, TSH 211, autres dimensions au total. Ce sont les résidences principales en appartement privé loué vide. Garder les arrondissements municipaux à Paris, Lyon et Marseille à la place des trois totaux communaux. Les deux fichiers ont été collectés le 17/12/2026. La jointure se fait par code, avec mesure du parc effectivement couvert pour tenir compte des changements géographiques.

Calcul Épargnant Libre de 60 × Σ(loypredm2 × parc) / Σ(parc). Chaque code intervient une fois. En maille, le même prix s’applique aux poids des communes concernées, sans réutiliser l’effectif total de la maille comme poids. Retenir au moins 30 annonces au niveau de prédiction et un intervalle de largeur au plus égale au prix au m². Ces seuils éditoriaux écartent les prédictions les plus incertaines. Exiger au moins 90 % du parc de chaque département. Couverture de 4 733 293 sur 4 735 688 logements pondérés, minimum départemental de 95,52 %, 100 départements hors Mayotte.

Le modèle général de 52 m² est le plus proche de 60 m² et n’impose aucune catégorie de pièces. L’extrapolation de 8 m² à prix unitaire constant est un ordre de grandeur pour comparer les territoires. Les effets de surface et de typologie ne sont pas neutralisés. Le test de sensibilité avec le modèle T3 et plus de 72 m² donne en Essonne 946 € au lieu de 1 055 € et un écart médian départemental de −11,3 %. Ces deux catégories différentes ne constituent pas un intervalle de confiance.

## D • Simulation de crédit distincte des taux de marché

La [Banque de France](https://www.banque-france.fr/fr/publications-et-statistiques/statistiques/credits-aux-particuliers-2026-10) publie ici un taux effectif au sens étroit toutes durées confondues. Le [baromètre Crédit Logement/CSA](https://lobservatoire.creditlogement.fr/publications/analyse-marche-immobilier-novembre-2026/) contient une colonne sur 25 ans, avec des [restrictions de diffusion et d’exploitation](https://lobservatoire.creditlogement.fr/mentions-legales/). Aucun taux de marché importé. Le taux de 3,50 % est une hypothèse conventionnelle modifiable et la date est celle de la simulation.

Même [DVF géolocalisée](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/) que la carte des appartements, DGFiP et DINUM, Licence Ouverte 2.0. Ventes 2025, fichier du 20/10/2026 intégré le 16/12, vérifié le 17/12. Ventes simples sur une ligne, au plus un lot, surface bâtie et prix positifs. Médiane non arrondie dès 50 ventes. 90 départements sur 101.

Revenu net avant impôt × part consacrée aux crédits − autres mensualités = mensualité disponible assurance comprise. Le capital est cette mensualité divisée par la somme du facteur d’annuité et du taux annuel d’assurance sur capital initial divisé par 12. Facteur i / (1 − (1+i)⁻ⁿ), avec i taux nominal mensuel et n nombre de mois, ou 1/n si i est nul. Aucun apport sur le prix. Frais d’acquisition et de garantie séparés. Par défaut, 700 €/mois donnent 135 320,5512 € sur 300 mois. Le test amortit la dette mois après mois, assurance comprise. La surface est le capital divisé par la médiane en €/m².

## E • Variation nominale cumulée sur cinq ans

[DGFiP, DVF](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/), [notice](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres/20221017-153319/notice-descriptive-du-fichier-dvf-20221017.pdf), Licence Ouverte 2.0. L’édition courante s’arrête au second semestre 2021 dans le passé. Les deux années complètes 2020 et 2021 viennent du [miroir CQuest de la livraison d’avril 2025](https://data.cquest.org/dgfip_dvf/202504/), daté du 06/04/2025. Cette date est celle de l’archive. Les ZIP 2022 à 2025 sont ceux de la DGFiP du 12/10/2026. Collecte le 17/12/2026. Seuls des agrégats sont conservés dans le dépôt.

Le code reproduit le [regroupement Etalab par date et valeur contiguës](https://github.com/etalab/dvf/blob/master/improve-csv.js). Il peut confondre deux ventes consécutives de même date et montant. Les filtres de la carte Appartement sont appliqués aux deux années, avec un seuil spécifique de 40 ventes simples dans chacune. À 40 observations, chaque vente représente au plus 2,5 % de l’effectif. Ce plancher de prudence ne garantit pas la représentativité. Les effectifs 2025 et toutes les médianes publiables au seuil de 50 concordent avec la DVF géolocalisée. Le seuil de 50 reste inchangé pour les autres cartes.

Variation = 100 × (médiane N / médiane N−5 − 1). 91 départements comparables. Hors champ DVF, Moselle, Bas-Rhin, Haut-Rhin et Mayotte. ND si l’une des années est insuffisante. Le renouvellement des ventes peut changer la composition de l’échantillon. Aucune conclusion sur la valeur d’un même bien ou le rendement réel.

## Actualisation et reproduction

Le calendrier hebdomadaire existant est inchangé. Les fenêtres par source et les délais sont dans freshness-policy.json. Les ZIP DVF déjà archivés sont conservés par millésime avec leur empreinte. Les ressources encore en ligne sont recontrôlées par somme de contrôle et date. La dernière année complète est retéléchargée. Le passage 2021–2026 disposera déjà de la base 2021. Une révision historique retirée du catalogue ne peut plus être détectée. Un nouveau schéma, un périmètre réduit ou une anomalie de validation conserve la version précédente et sa date. L’état distant peut encore être absent ou ne contenir que les quatre anciennes sources. Les nouvelles séries sont autonomes, avec pondération et historique dans leur propre version.

Exécuter dans une copie de travail de test, après npm ci et installation de xlrd 2.0.2, Chromium et WebKit Playwright.

```sh
python scripts/test_france_collect.py
python scripts/check_france_cartes.py --all --folder /tmp/cartes
sha256sum /tmp/cartes/*.json > /tmp/empreintes-cartes
python scripts/check_france_cartes.py --all --folder /tmp/cartes
sha256sum -c /tmp/empreintes-cartes
node scripts/test-france-cartes.mjs
node scripts/test-france-rotation.mjs
node scripts/test-cartes-extra.mjs
npm run lint
npm run build
node scripts/playwright-tools.mjs
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
# Dans un second terminal
node scripts/playwright-france-cartes.mjs
CARTES_RESULTS=/tmp/exports-cartes node scripts/playwright-cartes-exports.mjs
```

# La France en cartes • Extension du 17 décembre 2026

Les séries sont annuelles. Les fichiers JSON de [l’outil](../src/pages/france-cartes/) portent le millésime observé, la date de mise à jour, la date de collecte et les URL complètes. Pour les trois nouvelles sources, `fileHash` identifie le fichier primaire en SHA-256 et `sha256` la version composée, incluant les dépendances. Les neuf cartes initiales conservent leurs entrées. Le fond reste celui de #1615, [Contours administratifs](https://www.data.gouv.fr/datasets/contours-administratifs/) sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), avec les trois liens dans le texte joint au PNG.

## A • Seuil des 10 % les plus aisés

Le [comparateur](https://www.insee.fr/fr/statistiques/2521169) ne porte pas le D9. Le [catalogue Melodi](https://api.insee.fr/melodi/catalog/all) donne la dernière édition française du [cube Filosofi DS_FILOSOFI_CC](https://api.insee.fr/melodi/file/DS_FILOSOFI_CC/DS_FILOSOFI_CC_2023_CSV_FR). [Notice](https://www.insee.fr/fr/statistiques/8984748). Insee-DGFiP-Cnaf-Cnav-CCMSA, [Licence Ouverte 2.0](https://www.insee.fr/fr/information/2008466). Données 2023, ZIP mis à jour le 06/08/2026, collecté le 17/12/2026.

Le dictionnaire désigne D9_SL comme le 9ᵉ décile du niveau de vie. L’unité EUR_YR et le multiplicateur 0 donnent des euros par an. Contrôler D9_SL ≥ MED_SL dans le même cube, puis diviser par douze. Les 97 départements de métropole et de La Réunion disposent d’une observation. La référence FM de 46 500 € par an concerne exclusivement la métropole. Le texte l’omet si elle manque.

## B • Taxe foncière laissée en attente

Le [classeur départemental DGFiP](https://www.impots.gouv.fr/taxe-sur-le-foncier-bati-et-non-bati) du 05/05/2026 fournit un montant par **avis** et un nombre d’avis en milliers, TEOM comprise hors part incitative. Exemple 2025 en Essonne, 2 807,84 € et 443,61 milliers d’avis. Le tableau ne sépare ni les habitations des locaux professionnels ni les particuliers des personnes morales. Les avis ne dénombrent ni des particuliers distincts ni des logements. La localisation d’un bien ne permet pas de dédupliquer ses propriétaires.

Le [n°46 de DGFiP Statistiques](https://www.impots.gouv.fr/node/28308) distingue les catégories de propriétaires au niveau national. Les cartes des locaux d’habitation donnent des montants par m² par intercommunalité. La publication inclut taxes annexes et frais de gestion. Les [éléments d’imposition REI](https://www.data.gouv.fr/datasets/impots-locaux-fichier-de-recensement-des-elements-dimposition-a-la-fiscalite-directe-locale-rei-4/) ne permettent pas d’apparier ces montants aux effectifs recherchés. Les taux communaux ne suffisent pas. [Conditions de réutilisation DGFiP](https://www.impots.gouv.fr/les-principes-de-diffusion-des-donnees-statistiques-de-la-dgfip).

Pour reprendre, demander à la DGFiP par département du bien le montant annuel réellement dû après exonérations et dégrèvements sur les logements des personnes physiques, avec traitement explicite des frais, de la TEOM et des indivisions, et l’effectif distinct correspondant. À défaut, obtenir le couple montant et nombre de logements du même champ. Aucun choix, extrapolation ou export fiscal ajouté.

Les [feuilles a2015 à a2025](https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/1_statistiques/3_impots_locaux/tf/tfpb_departements.xlsx) et les [annexes de mai 2026](https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/0_publications/dgfip_statistiques/2026/num46_05/dgfip_stat_46.xlsx) relèvent des conditions de diffusion DGFiP citées ci-dessus. Tableau 2, particuliers imposés au niveau national, 31 058 416 et 34,69 Md€, soit 1 117 € par propriétaire. Carte 1 en €/m², sans dénominateur de logements. Pas de recomposition départementale par moyenne d’EPCI. Dans le [ZIP REI 2025](https://data.economie.gouv.fr/api/v2/catalog/datasets/impots-locaux-fichier-de-recensement-des-elements-dimposition-a-la-fiscalite-dir/attachments/rei_2025_fichier_notice_tracezip), Licence Ouverte 2.0, notice et TRACE_REI_2025, rôle général de 34 907 communes sans rôles supplémentaires. E11 base nette après exonérations en euros, E12 taux net, E13 montant réel communal en euros, E14 nombre d’articles ayant une base taxable. Ni déduplication des multipropriétaires ni séparation des logements occupés, exonérés et des personnes morales permettant le ratio demandé. TEOM et autres bénéficiaires ont leurs propres rubriques.

### Proposition hors catalogue • ménages propriétaires

Même fichier Insee RP que C, 100 départements hors Mayotte. GEO_OBJECT DEP, DWELLINGS, DW_MAIN, TSH 100 (propriétaire, emprunt en cours inclus) divisé par TSH _T, toutes autres dimensions au total. Contrôle de la somme des cinq statuts avant division. Une résidence principale par ménage ordinaire, hors logements vacants, secondaires et communautés. Voir le dictionnaire metadata.csv du ZIP RP ci-dessous. Aucun branchement au calendrier ou au sélecteur. Reproduction isolée, avec le ZIP 2023 en argument facultatif du script Python.

```sh
python scripts/france_owners.py > /tmp/owners.json
node scripts/preview-france-owners.mjs /tmp/owners.json /tmp/owners
```

## C • Loyer indicatif de 52 m²

[Carte des loyers du ministère et de l’ANIL](https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/), [notice](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145128/note-methodologique.pdf), [guide](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145105/guide-dutilisation-des-donnees.pdf). Licence Ouverte 2.0. Mention requise « Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin ». Fichier du 11/12/2025, annonces de 2019 à 2025, prédiction pour le troisième trimestre 2025. Location vide, charges comprises, toutes typologies d’appartements, 52 m² et 22,2 m² par pièce. Le fichier ne fournit ni appartement de 60 m² ni montant départemental signé.

Poids du [recensement Insee 2023](https://api.insee.fr/melodi/file/DS_RP_TD_LOGEMENT_CARACT_PRINC/DS_RP_TD_LOGEMENT_CARACT_PRINC_2023_CSV_FR) du 28/07/2026, Licence Ouverte 2.0. Dictionnaire inclus. DS_RP_TD_LOGEMENT_CARACT_PRINC, DWELLINGS, DW_MAIN, TDW 2, TSH 211, autres dimensions au total. Ce sont les résidences principales en appartement privé loué vide. Garder les arrondissements municipaux à Paris, Lyon et Marseille à la place des trois totaux communaux. Les deux fichiers ont été collectés le 17/12/2026. La jointure se fait par code, avec mesure du parc effectivement couvert pour tenir compte des changements géographiques.

Calcul Épargnant Libre de 52 × Σ(loypredm2 × parc) / Σ(parc). Chaque code intervient une fois. En maille, le même prix s’applique aux poids des communes concernées, sans réutiliser l’effectif total de la maille comme poids. Retenir au moins 30 annonces au niveau de prédiction et un intervalle de largeur au plus égale au prix au m². Ces seuils éditoriaux écartent les prédictions les plus incertaines. Exiger au moins 90 % du parc de chaque département. Couverture de 4 733 293 sur 4 735 688 logements pondérés, minimum départemental de 95,52 %, 100 départements hors Mayotte.

Les 34 900 codes correspondent exactement aux poids. Aucun poids imputé. En maille, contrôle de l’unicité du prix de la zone. Le parc sert à représenter les appartements occupés plutôt que le volume d’annonces. Le prix non arrondi est celui du modèle général à sa surface de référence. Un changement de surface dans la notice du catalogue suspend la collecte. Les anciens paquets sans surface sont écartés. Le détail indique la part fragile selon nbobs_com < 30 ou R2_adj < 0,5. Ce sont des signaux de prudence même si la maille a assez d’observations. Retirer également ces communes fait passer l’Essonne de 914 à 915 € et la Creuse de 449 à 458 € (test de sensibilité, hors règle de couverture). Aucun bail signé observé.

## D • Simulation de crédit distincte des taux de marché

La [Banque de France](https://www.banque-france.fr/fr/publications-et-statistiques/statistiques/credits-aux-particuliers-2026-10) publie ici un taux effectif au sens étroit toutes durées confondues. Le [baromètre Crédit Logement/CSA](https://lobservatoire.creditlogement.fr/publications/analyse-marche-immobilier-novembre-2026/) contient une colonne sur 25 ans, avec des [restrictions de diffusion et d’exploitation](https://lobservatoire.creditlogement.fr/mentions-legales/). Aucun taux de marché importé. Le taux de 3,50 % est une hypothèse conventionnelle modifiable et la date est celle de la simulation.

Les prix N sont ceux du même agrégat DVF brut que E. Les neuf cartes historiques continuent d’utiliser leurs propres sources, dont les [DVF géolocalisées](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/). Les surfaces et les prix des deux méthodes ne sont donc pas directement interchangeables.

Revenu net avant impôt × part consacrée aux crédits − autres mensualités = mensualité disponible assurance comprise. Le capital est cette mensualité divisée par la somme du facteur d’annuité et du taux annuel d’assurance sur capital initial divisé par 12. Facteur i / (1 − (1+i)⁻ⁿ), avec i taux nominal mensuel et n nombre de mois, ou 1/n si i est nul. Aucun apport sur le prix. Frais d’acquisition et de garantie séparés. Par défaut, 700 €/mois donnent 135 320,5512 € sur 300 mois. Le test amortit la dette mois après mois, assurance comprise. La surface est le capital divisé par la médiane en €/m².

## E • Variation nominale cumulée sur cinq ans

[DGFiP, DVF](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/), [notice](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres/20221017-153319/notice-descriptive-du-fichier-dvf-20221017.pdf), Licence Ouverte 2.0. L’édition courante s’arrête au second semestre 2021 dans le passé. Les deux années complètes 2020 et 2021 viennent du [miroir CQuest de la livraison d’avril 2025](https://data.cquest.org/dgfip_dvf/202504/), daté du 06/04/2025. Cette date est celle de l’archive. Les ZIP 2022 à 2025 sont ceux de la DGFiP du 12/10/2026. Collecte le 17/12/2026. Seuls des agrégats sont conservés dans le dépôt.

Le code reproduit le [regroupement Etalab par date et valeur contiguës](https://github.com/etalab/dvf/blob/master/improve-csv.js). Il peut confondre deux ventes consécutives de même date et montant. Le fichier brut ne livre pas de clé d’acte publique utilisable. On parle donc de mutations reconstituées. Le groupe est affecté au département de sa première ligne. Dans la version géolocalisée, contrôle de la continuité et de l’unicité de id_mutation. En 2022, année commune, la [version géolocalisée de mai 2026](https://files.data.gouv.fr/geo-dvf/2025-12/csv/2022/full.csv.gz) compte 1 688 428 groupes, le miroir d’avril 2025 en compte 1 687 558 et le brut d’octobre 2026 en compte 1 688 524. Effectifs retenus respectifs de 379 654, 379 269 et 379 670. Effectif et médiane identiques au brut dans 87 et 59 départements sur 97. Les révisions et transformations ne sont pas séparables avec ces livraisons. Ne pas substituer une série à l’autre au milieu du calcul.

Ordre exclusif des retraits dans france_history.classify. Sans appartement, nature autre que Vente (dont VEFA), dispositions multiples, parcelles multiples, lignes identiques, plusieurs appartements, autre local ou ligne inconnue, terrain ou volume, prix ou surface non positifs. Une seule surface d’appartement, une seule valeur pour l’ensemble, annexes éventuelles incluses. Une dépendance peut être une cave ou un parking sans identification certaine. Le nombre de lots seul ne permet pas de compter les logements. Aucune ventilation du prix. Les prix extrêmes positifs restent dans la médiane, signalés hors 200–25 000 €/m² à des fins d’audit uniquement. L’argument audit de historic donne les exclusions et les signaux non exclusifs. Seuil commun de 50 ventes par année, au plus 2 % des observations par vente, sans garantie de représentativité. Auparavant la Meuse (44 puis 43) expliquait seule la différence entre les couvertures aux seuils 40 et 50. Pour les anciennes cartes, conserver la règle historique jusqu’à décision séparée.

Variation = 100 × (médiane N / médiane N−5 − 1). 97 départements comparables. Hors champ DVF, Moselle, Bas-Rhin, Haut-Rhin et Mayotte. ND si l’une des années est insuffisante. Le renouvellement des ventes peut changer la composition de l’échantillon. Aucune conclusion sur la valeur d’un même bien ou le rendement réel.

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

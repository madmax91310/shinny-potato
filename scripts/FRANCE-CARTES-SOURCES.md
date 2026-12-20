# La France en cartes • Extension du 17 décembre 2026

Les séries sont annuelles. Les fichiers JSON de [l’outil](../src/pages/france-cartes/) portent le millésime observé, la date de mise à jour, la date de collecte et les URL complètes. Pour les quatre nouvelles sources, `fileHash` identifie le fichier primaire en SHA-256 et `sha256` la version composée, incluant les dépendances. Sept cartes initiales conservent leurs entrées. Appartement et Prix de 60 m² utilisent désormais la même série que Crédit et Évolution. Le fond reste celui de #1615, [Contours administratifs](https://www.data.gouv.fr/datasets/contours-administratifs/) sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), avec les trois liens dans le texte joint au PNG.

## A • Seuil des 10 % les plus aisés

Le [comparateur](https://www.insee.fr/fr/statistiques/2521169) ne porte pas le D9. Le [catalogue Melodi](https://api.insee.fr/melodi/catalog/all) donne la dernière édition française du [cube Filosofi DS_FILOSOFI_CC](https://api.insee.fr/melodi/file/DS_FILOSOFI_CC/DS_FILOSOFI_CC_2023_CSV_FR). [Notice](https://www.insee.fr/fr/statistiques/8984748). Insee-DGFiP-Cnaf-Cnav-CCMSA, [Licence Ouverte 2.0](https://www.insee.fr/fr/information/2008466). Données 2023, ZIP mis à jour le 06/08/2026, collecté le 17/12/2026.

Le dictionnaire désigne D9_SL comme le 9ᵉ décile du niveau de vie. L’unité EUR_YR et le multiplicateur 0 donnent des euros par an. Contrôler D9_SL ≥ MED_SL dans le même cube, puis diviser par douze. Les 97 départements de métropole et de La Réunion disposent d’une observation. La référence FM de 46 500 € par an concerne exclusivement la métropole. Le texte l’omet si elle manque.

## B • Taxe foncière laissée en attente

Le [classeur départemental DGFiP](https://www.impots.gouv.fr/taxe-sur-le-foncier-bati-et-non-bati) du 05/05/2026 fournit un montant par **avis** et un nombre d’avis en milliers, TEOM comprise hors part incitative. Exemple 2025 en Essonne, 2 807,84 € et 443,61 milliers d’avis. Le tableau ne sépare ni les habitations des locaux professionnels ni les particuliers des personnes morales. Les avis ne dénombrent ni des particuliers distincts ni des logements. La localisation d’un bien ne permet pas de dédupliquer ses propriétaires.

Le [n°46 de DGFiP Statistiques](https://www.impots.gouv.fr/node/28308) distingue les catégories de propriétaires au niveau national. Les cartes des locaux d’habitation donnent des montants par m² par intercommunalité. La publication inclut taxes annexes et frais de gestion. Les [éléments d’imposition REI](https://www.data.gouv.fr/datasets/impots-locaux-fichier-de-recensement-des-elements-dimposition-a-la-fiscalite-directe-locale-rei-4/) ne permettent pas d’apparier ces montants aux effectifs recherchés. Les taux communaux ne suffisent pas. [Conditions de réutilisation DGFiP](https://www.impots.gouv.fr/les-principes-de-diffusion-des-donnees-statistiques-de-la-dgfip).

Pour reprendre, demander à la DGFiP par département du bien le montant annuel réellement dû après exonérations et dégrèvements sur les logements des personnes physiques, avec traitement explicite des frais, de la TEOM et des indivisions, et l’effectif distinct correspondant. À défaut, obtenir le couple montant et nombre de logements du même champ. Aucun choix, extrapolation ou export fiscal ajouté.

Les [feuilles a2015 à a2025](https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/1_statistiques/3_impots_locaux/tf/tfpb_departements.xlsx) et les [annexes de mai 2026](https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/0_publications/dgfip_statistiques/2026/num46_05/dgfip_stat_46.xlsx) relèvent des conditions de diffusion DGFiP citées ci-dessus. Tableau 2, particuliers imposés au niveau national, 31 058 416 et 34,69 Md€, soit 1 117 € par propriétaire. Carte 1 en €/m², sans dénominateur de logements. Pas de recomposition départementale par moyenne d’EPCI. Dans le [ZIP REI 2025](https://data.economie.gouv.fr/api/v2/catalog/datasets/impots-locaux-fichier-de-recensement-des-elements-dimposition-a-la-fiscalite-dir/attachments/rei_2025_fichier_notice_tracezip), Licence Ouverte 2.0, notice et TRACE_REI_2025, rôle général de 34 907 communes sans rôles supplémentaires. E11 base nette après exonérations en euros, E12 taux net, E13 montant réel communal en euros, E14 nombre d’articles ayant une base taxable. Ni déduplication des multipropriétaires ni séparation des logements occupés, exonérés et des personnes morales permettant le ratio demandé. TEOM et autres bénéficiaires ont leurs propres rubriques.

### B bis • Ménages propriétaires, actif

Même fichier Insee RP que C, 100 départements hors Mayotte. GEO_OBJECT DEP, DWELLINGS, DW_MAIN, TSH 100 (propriétaire, emprunt en cours inclus) divisé par TSH _T, toutes autres dimensions au total. Contrôle de la somme des cinq statuts avant division. Une résidence principale par ménage ordinaire, hors logements vacants, secondaires et communautés. Voir le dictionnaire metadata.csv du ZIP RP ci-dessous. Le ZIP est téléchargé une fois par passage. Les agrégats owners et loyer doivent avoir la même empreinte du recensement. Si une révision est incompatible, le dernier couple valide est conservé. Le sélecteur, la rotation et les exports utilisent les mêmes effectifs. En Essonne 315 091,89792 sur 549 736,09086 donnent 57 %, en Creuse 73 % et à Paris 33 %.

## C • Loyer indicatif de 52 m²

[Carte des loyers du ministère et de l’ANIL](https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/), [notice](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145128/note-methodologique.pdf), [guide](https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/20251211-145105/guide-dutilisation-des-donnees.pdf). Licence Ouverte 2.0. Mention requise « Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin ». Fichier du 11/12/2025, annonces de 2019 à 2025, prédiction pour le troisième trimestre 2025. Location vide, charges comprises, toutes typologies d’appartements, 52 m² et 22,2 m² par pièce. Le fichier ne fournit ni appartement de 60 m² ni montant départemental signé.

Poids du [recensement Insee 2023](https://api.insee.fr/melodi/file/DS_RP_TD_LOGEMENT_CARACT_PRINC/DS_RP_TD_LOGEMENT_CARACT_PRINC_2023_CSV_FR) du 28/07/2026, Licence Ouverte 2.0. Dictionnaire inclus. DS_RP_TD_LOGEMENT_CARACT_PRINC, DWELLINGS, DW_MAIN, TDW 2, TSH 211, autres dimensions au total. Ce sont les résidences principales en appartement privé loué vide. Garder les arrondissements municipaux à Paris, Lyon et Marseille à la place des trois totaux communaux. Les deux fichiers ont été collectés le 17/12/2026. La jointure se fait par code, avec mesure du parc effectivement couvert pour tenir compte des changements géographiques.

Calcul Épargnant Libre de 52 × Σ(loypredm2 × parc) / Σ(parc). Chaque code intervient une fois. En maille, le même prix s’applique aux poids des communes concernées, sans réutiliser l’effectif total de la maille comme poids. Retenir au moins 30 annonces au niveau de prédiction et un intervalle de largeur au plus égale au prix au m². Ces seuils éditoriaux écartent les prédictions les plus incertaines. Exiger au moins 90 % du parc de chaque département. Couverture de 4 733 293 sur 4 735 688 logements pondérés, minimum départemental de 95,52 %, 100 départements hors Mayotte.

Les 34 900 codes correspondent exactement aux poids. Aucun poids imputé. En maille, contrôle de l’unicité du prix de la zone. Le parc sert à représenter les appartements occupés plutôt que le volume d’annonces. Le prix non arrondi est celui du modèle général à sa surface de référence. Un changement de surface dans la notice du catalogue suspend la collecte. Les anciens paquets sans surface sont écartés. Le détail indique la part fragile selon nbobs_com < 30 ou R2_adj < 0,5. Ce sont des signaux de prudence même si la maille a assez d’observations. Retirer également ces communes fait passer l’Essonne de 914 à 915 € et la Creuse de 449 à 458 € (test de sensibilité, hors règle de couverture). Aucun bail signé observé.

## D • Simulation de crédit distincte des taux de marché

La [Banque de France](https://www.banque-france.fr/fr/publications-et-statistiques/statistiques/credits-aux-particuliers-2026-10) publie ici un taux effectif au sens étroit toutes durées confondues. Le [baromètre Crédit Logement/CSA](https://lobservatoire.creditlogement.fr/publications/analyse-marche-immobilier-novembre-2026/) contient une colonne sur 25 ans, avec des [restrictions de diffusion et d’exploitation](https://lobservatoire.creditlogement.fr/mentions-legales/). Aucun taux de marché importé. Le taux de 3,50 % est une hypothèse conventionnelle modifiable et la date est celle de la simulation.

Les trois cartes de prix et de surface d’appartements lisent exclusivement la médiane N de evolution.json, comme la variation. Un ancien paquet DVF géolocalisé ne peut plus fournir le prix des appartements. La carte Maison conserve seule la [DVF géolocalisée](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/), vente sur une ligne, au plus un lot et médiane dès 50 ventes. Le collecteur historique conserve ses contrôles de continuité pour les deux types de biens. Le budget de la carte Appartement est le prix d’achat disponible. Pour Prix, la médiane est multipliée par 60 puis exprimée en k€.

Revenu net avant impôt × part consacrée aux crédits − autres mensualités = mensualité disponible assurance comprise. Le capital est cette mensualité divisée par la somme du facteur d’annuité et du taux annuel d’assurance sur capital initial divisé par 12. Facteur i / (1 − (1+i)⁻ⁿ), avec i taux nominal mensuel et n nombre de mois, ou 1/n si i est nul. Aucun apport sur le prix. Frais d’acquisition et de garantie séparés. Par défaut, 700 €/mois donnent 135 320,5512 € sur 300 mois. Le test amortit la dette mois après mois, assurance comprise. La surface est le capital divisé par la médiane en €/m².

## E • Variation nominale cumulée sur cinq ans

[DGFiP, DVF](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/), [notice](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres/20221017-153319/notice-descriptive-du-fichier-dvf-20221017.pdf), Licence Ouverte 2.0. L’édition courante s’arrête au second semestre 2021 dans le passé. Les deux années complètes 2020 et 2021 viennent du [miroir CQuest de la livraison d’avril 2025](https://data.cquest.org/dgfip_dvf/202504/), daté du 06/04/2025. Cette date est celle de l’archive. Les ZIP 2022 à 2025 sont ceux de la DGFiP du 12/10/2026. Collecte le 17/12/2026. Seuls des agrégats sont conservés dans le dépôt.

Le code reproduit le [regroupement Etalab par date et valeur contiguës](https://github.com/etalab/dvf/blob/master/improve-csv.js). Il peut confondre deux ventes consécutives de même date et montant. Le fichier brut ne livre pas de clé d’acte publique utilisable. On parle donc de mutations reconstituées. Le groupe est affecté au département de sa première ligne. Dans la version géolocalisée, contrôle de la continuité et de l’unicité de id_mutation. En 2022, année commune, la [version géolocalisée de mai 2026](https://files.data.gouv.fr/geo-dvf/2025-12/csv/2022/full.csv.gz) compte 1 688 428 groupes, le miroir d’avril 2025 en compte 1 687 558 et le brut d’octobre 2026 en compte 1 688 524. Effectifs retenus respectifs de 419 031, 418 640 et 419 047. Effectif et médiane identiques au brut dans 87 et 59 départements sur 97. Les révisions et transformations ne sont pas séparables avec ces livraisons. Ne pas substituer une série à l’autre au milieu du calcul.

#### Limites de reconstitution et répétitions

La notice DGFiP (sections 4 à 6) distingue lots juridiques et locaux fiscaux. Le prix et les informations génériques peuvent être répétés, notamment sur une ligne par local. Le numéro de disposition est interne au document. Les deux colonnes du document et l’identifiant de local sont vides sur les six livraisons. Le code suspend le traitement si elles deviennent renseignées. L’identifiant Etalab est une séquence annuelle dérivée de la date et du prix, pas une clé d’acte indépendante. Un fichier et une année à la fois, avant découpage géographique, le groupe contigu est une enveloppe de contrôle. Les limites de fichier ne sont jamais franchies. Aucune scission pour sauver une observation.

Retraits successifs exclusifs de france_history.classify : absence d’appartement, autre nature que Vente, clé géographique ou disposition incomplète, dispositions multiples, parcelles multiples, répétition exacte d’appartement, autres ventes en bloc, local mixte ou inconnu, terrain ou volume, prix ou surface non positifs. Les répétitions limitées aux dépendances n’affectent ni le nombre d’appartements ni la surface ni le prix de l’ensemble. Une cave et un parking peuvent être indiscernables. On ne dénombre pas ces annexes. Une répétition d’appartement reste indécidable et exclue. Les prix extrêmes positifs restent dans la médiane. Seuil de 50 ventes par année, au plus 2 % des observations par vente. Les petits échantillons restent sensibles à leur composition.

En Essonne, la seconde passe excluait le groupe entier si deux lignes étaient identiques, avant le contrôle des blocs. Le dénominateur initial comprend toutes les ventes contenant un appartement. Après unicité de disposition et parcelle, le dénominateur du test de doublon est donné ci-dessous.

| Année | Ventes | Après géographie | Ancien rejet pour répétition | Dont annexes seules récupérées | Effectif final |
|---|---:|---:|---:|---:|---:|
| 2020 | 8156 | 7859 | 97 | 18 | 7449 |
| 2021 | 9255 | 8864 | 779 | 644 | 8467 |
| 2022 | 9097 | 8732 | 1037 | 869 | 8325 |
| 2023 | 6935 | 6655 | 842 | 713 | 6330 |
| 2024 | 6131 | 5880 | 751 | 631 | 5573 |
| 2025 | 6752 | 6492 | 758 | 622 | 6181 |

Les cas à dépendances répétées expliquent 604 des 661 rejets supplémentaires de 2020 à 2025. La hausse apparaît dès 2021. Elle ne démontre ni une hausse des actes doublonnés ni une date certaine de changement de logiciel. En inversant la priorité bloc et doublon, 77 puis 113 rejets changent de libellé, sans modifier l’effectif. En 2020 et 2025, 535 puis 443 groupes nationaux contiennent plusieurs sous-groupes apparemment admissibles si on les sépare par disposition et parcelle. Une scission expérimentale déplace au maximum la médiane départementale de 2,96 % puis 3,08 %. Elle est écartée, car elle peut multiplier le même prix. Le nombre exact d’actes distincts ou de ruptures entre actes n’est pas identifiable. Le contrôle indépendant retrouve les 194 médianes et effectifs avec les règles conservatrices.

Variation = 100 × (médiane N / médiane N−5 − 1). 97 départements comparables. Hors champ DVF, Moselle, Bas-Rhin, Haut-Rhin et Mayotte. ND si l’une des années est insuffisante. Le renouvellement des ventes peut changer la composition de l’échantillon. Aucune conclusion sur la valeur d’un même bien ou le rendement réel.

## Actualisation et reproduction

Le calendrier hebdomadaire existant est inchangé. Les fenêtres par source et les délais sont dans freshness-policy.json. Les agrégats des ZIP DVF déjà archivés sont conservés par millésime avec leur empreinte. Les ressources encore en ligne sont recontrôlées par somme de contrôle et date. La dernière année complète est retéléchargée. Le passage 2021–2026 disposera déjà de la base 2021. Une révision historique retirée du catalogue ne peut plus être détectée. Un nouveau schéma, un périmètre réduit ou une anomalie de validation conserve la version précédente et sa date. L’état distant peut encore être absent ou ne contenir que les quatre anciennes sources. Les nouvelles séries sont autonomes, avec pondération et historique dans leur propre version.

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

### Populations municipales • mise à jour du 18 décembre 2026

Le [catalogue Insee sur data.gouv.fr](https://www.data.gouv.fr/datasets/populations-de-reference/) passe de 2023 à 2025. Les populations au 1er janvier 2025, dans la géographie du 1er janvier 2026, entrent en vigueur le 1er janvier 2027. La carte décrit la population observée en 2025. Pour reprendre un cache de 2023, seule l’archive 2025 vérifiée par URL et empreinte peut franchir cet intervalle. Les contrôles des totaux PMUN communaux et départementaux, du périmètre et des variations restent obligatoires. Cette mise à jour concerne uniquement la part des habitants des communes de moins de 2 000 habitants. Les poids des loyers et les statuts d’occupation proviennent du RP logement distinct.

## Extension départementale du 20 décembre 2026

Les 14 identifiants antérieurs sont conservés. Neuf instantanés figurent dans `src/pages/france-cartes/annuel.json`. Le chômage suit le calendrier existant. Les chiffres ci-dessous correspondent aux fichiers consultés le 20 décembre 2026. La couverture se lit sur 101 départements. Les valeurs absentes sont ND et ne reçoivent aucun rang. On classe les chiffres publiés, avant tout arrondi graphique, en gardant les ex æquo et les signes.

### Épargne et fiscalité

- **livret** • [Banque de France, rapport 2025](https://www.banque-france.fr/fr/publications-et-statistiques/publications/rapport-sur-lepargne-reglementee-2025), mis en ligne le 15/07/2026, [annexe 2, page 2, CA3](https://www.banque-france.fr/index.php/system/files/2026-07/ER2025_A2_Cartes.pdf). Encours moyen 2025 en euros par détenteur, lu directement, 96 départements métropolitains. Les DROM ne figurent pas sur CA3. La moyenne nationale publiée de 7 554 € n'est pas recalculée. La page du rapport propose les annexes PDF sans table CA3. Relever chaque étiquette sur le rendu agrandi, puis extraire les positions du texte vectoriel de la seconde page avec pdftotext -bbox. Comparer les 96 nombres et rattacher les centres des étiquettes aux [contours 2025 à 100 m](https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2025/geojson/departements-100m.geojson) en Lambert 93. Ajustement affine du continent avec repères 29, 59, 67, 64, 09, 06, 63, 35, 33 et 21. Recaler séparément les emprises de la Corse et du cartouche 75/92/93/94. Les 96 positions ont été rapprochées, dont 2A 7 198 €, 2B 6 510 €, Loire 8 204 € et Rhône 8 016 €. Ne rien déduire des couleurs. SHA-256 du PDF `b9989c74bef045b6bae569ff4c193366000ffd7c702be358db265adb302f2b15`.
- **fonciere** • [DGFiP](https://www.impots.gouv.fr/taxe-sur-le-foncier-bati-et-non-bati), [classeur TFPB](https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/1_statistiques/3_impots_locaux/tf/tfpb_departements.xlsx), 05/05/2026. Le sujet retenu ici est strictement la moyenne **par avis**. La facture par logement envisagée en décembre reste exclue. Onglet a2025, A26:A126 par nom de département, y compris les deux Corses après le Finistère. B donne directement le montant moyen en euros, C le nombre d'avis en milliers, positif partout. Ne pas rediviser B. Note 1, TEOM comprise hors part incitative. Tous locaux, plusieurs possibles par avis. Les 101 montants gardent leurs centimes au classement. SHA-256 `6cb18a1d90bd198a0e0b1bdd39390c836c509bc71622c9df703d5f63eb87420c`.
- **Impôt moyen écarté** • [Classeur DGFiP du 07/04/2026](https://www.impots.gouv.fr/node/25517), onglets departemental_nombres et departemental_montants. En 2024 le total de 41 635 milliers ne désigne pas les seuls foyers imposés. Les 91 719 millions d'euros ne peuvent donc pas être divisés par ce total pour obtenir l'indicateur demandé. Remplacement A, équipement automobile.

### Dossier complet Insee

Utiliser le [dossier départemental](https://www.insee.fr/fr/statistiques/2011101?geo=DEP-91) du 27/08/2026, géographie au 01/01/2026. Remplacer 91 par chacun des 101 codes du fond, sans conversion numérique de 01, 2A ou 2B. Contrôler le code du titre, la date et les intitulés de colonnes. Lire les tableaux HTML d'identifiant produit-tableau- suivi du code ci-dessous. Conserver les parts directement publiées en %, jamais une moyenne de communes. Écarter les symboles s et vm et les rubriques absentes. Le fichier comparatif 2012722 porte sur 2022, antérieur au RP 2023.

| Identifiant | Tableau, libellé et colonne | Champ et couverture |
|---|---|---|
| patrimoine | REV_T2, Revenus du patrimoine et autres revenus, Part en % 2023 | Part agrégée du revenu disponible des personnes des ménages fiscaux en logement ordinaire, Filosofi. 97, hors 971/972/973/976. Impossible d'isoler le patrimoine seul. |
| prive | SAL_G1, Ensemble, colonne Ensemble 2024 | Salaire net mensuel moyen en euros EQTP au lieu de travail. 101. |
| ecart | SAL_G3, Ensemble, Écart salaire en % 2024 | Même champ, 101. Vérifier 100 × (F/H − 1) avec F et H de SAL_G1, bornes ±0,50 € avant calcul puis ±0,05 point sur le résultat. Garder G3 signé. |
| retraites | POP_T7, Retraités, dernière colonne % du RP 2023 | Groupe actuel ou antérieur, personnes de 15 ans ou plus, exploitation complémentaire. 100. |
| secondaires | LOG_T2, Résidences secondaires et logements occasionnels, 2023 | Ensemble des logements, RP principal, 100. |
| vacants | LOG_T2, Logements vacants, 2023 | Même parc de logements, 100. La vacance peut être temporaire. |
| voitures | LOG_T12, 2 voitures ou plus, dernière colonne % de 2023 | Ensemble des ménages, RP principal, 100. |

Les quatre lignes RP excluent Mayotte. Base Tous salariés, fichier Postes du privé, alternants, stagiaires et contrats aidés inclus, hors agriculture et particuliers employeurs. Les écarts ne comparent pas forcément les mêmes métiers ou postes. Le seuil du tiers est testé sur la part publiée et le seuil mensuel de 3 000 € sur l'ensemble publié.

**Renouvellement annuel par revue** • Les libellés, champs, formats et codes de ces sources demandent une vérification humaine. Reprendre les étapes ci-dessus sur le dernier millésime complet de chaque indicateur. Vérifier les extrêmes, 01, 75, 91, les deux Corses et les DROM. Pour chaque série remplacer ensemble data, year, producer, url, published, fetched, reviewBy et sha256 (SHA-256 de json.dumps(data, sort_keys=True) en UTF-8, pourcentages en flottants). Actualiser les références de scripts/test-cartes-extra.mjs ainsi que la moyenne nationale de CA3, puis refaire la recette navigateur. Suspendre les exports à la date interne reviewBy si la revue manque. Aucun rafraîchissement du cache ne modifie ces dates.

### Chômage trimestriel

[Insee, taux localisés](https://www.insee.fr/fr/statistiques/2012804), 18/12/2026, [classeur T3 2026](https://www.insee.fr/fr/statistiques/fichier/2012804/sl_etc_2026T3.xls), onglet Département. Lignes 5–104, Code et dernière colonne T3_2026. Pourcentage de chômeurs dans la population active résidente en moyenne trimestrielle CVS, provisoire. 100 départements hors Mayotte. Essonne 7,8 %, Paris 6,5 %, Ain 6 %, Cantal 4,6 %, Guyane 27,1 %, également vérifiés sur le tableau HTML.

Le flux hebdomadaire existant recherche l'édition de mars, juin, septembre et décembre. Validation de l'édition, de la dernière colonne, du champ, des codes et des taux. En cas de panne, conserver le dernier paquet et sa date de contrôle. Le nouveau fichier est facultatif à la lecture des anciens caches. Une édition trop ancienne bloque l'export même en cas de réponse réseau. Aucun déclenchement supplémentaire.

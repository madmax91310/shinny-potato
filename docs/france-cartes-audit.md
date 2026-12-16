# La France en cartes • Audit du 16 décembre 2026

Les identifiants renvoient aux fichiers ci-dessous. La fréquence et la licence de la source s’appliquent à chaque ligne correspondante. Le millésime est celui examiné ou visé quand il est suivi de « ? ». Une fiche consultée ne vaut pas validation du fichier. Seules les lignes « intégré » disposent des contrôles et des exports. Les budgets multiples restent un seul sujet.

## Sources et droits

- D · [DGFiP DVF](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres), [normalisation data.gouv.fr](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees), [CSV annuel](https://static.data.gouv.fr/resources/demandes-de-valeurs-foncieres-geolocalisees/20261020-114721/full-2025.csv.gz). Semestriel, Licence Ouverte 2.0 avec interdiction de réidentification et d’indexation des personnes. [Statistiques DVF](https://www.data.gouv.fr/datasets/statistiques-dvf) examinées, agrégation mensuelle ou dix semestres incluant VEFA et adjudications, sans médiane annuelle comparable.
- C · [Insee, comparateur CSV](https://www.insee.fr/fr/statistiques/fichier/2521169/comparateur_csv.zip), [documentation](https://www.insee.fr/fr/statistiques/2521169). Tables DEP en géographie 2026. Annuel selon série, Licence Ouverte 2.0, attribution et millésime. Filosofi associe Insee, DGFiP, Cnaf, Cnav et CCMSA.
- P · [Insee, populations de référence](https://www.data.gouv.fr/datasets/populations-de-reference), DS_POPULATIONS_REFERENCE, PMUN. Annuel, Licence Ouverte 2.0.
- I · [DGFiP IRCOM](https://www.data.gouv.fr/datasets/limpot-sur-le-revenu-par-collectivite-territoriale-ircom), [archive 2025 et notice](https://static.data.gouv.fr/resources/limpot-sur-le-revenu-par-collectivite-territoriale-ircom/20260526-131537/ircom-2025-revenus-2024.zip). Annuel, Licence Ouverte. Total départemental, revenus 2024 déclarés en 2025. Un foyer fiscal correspond à une déclaration.
- S et F · Insee, séries longues du [privé](https://www.data.gouv.fr/datasets/series-longues-de-salaires-dans-le-secteur-prive) et du [public](https://www.data.gouv.fr/datasets/series-longues-des-salaires-dans-la-fonction-publique). Actualisation annuelle à confirmer, Licence Ouverte 2.0. Fiches actualisées en 2025.
- R · DREES [panorama seniors](https://data.drees.solidarites-sante.gouv.fr/explore/dataset/panorama-statistique-seniors-et-retraites/information/), édition 2023 archivée, panorama annuel regroupé depuis 2024. Licence de la fiche non renseignée, suspendre.
- A · DREES [bénéficiaires](https://data.drees.solidarites-sante.gouv.fr/explore/dataset/les-beneficiaires-de-l-aide-sociale-departementale-aux-personnes-agees-ou-handic/information/), enquête annuelle, Licence Ouverte 2.0. B · [dépenses](https://data.drees.solidarites-sante.gouv.fr/explore/dataset/376_les-depenses-d-aide-sociale-departementale/information/), annuelle, licence à confirmer. Fiches actualisées en 2026.
- T · [Fouage, taxe foncière communale](https://www.data.gouv.fr/datasets/taxe-fonciere-par-commune-taux-2015-2026-et-montant-moyen-par-avis), reprise de données fiscales, annuelle à confirmer, Licence Ouverte 2.0 annoncée. Producteur secondaire.
- M · SDES [parc au 1er janvier 2025](https://www.statistiques.developpement-durable.gouv.fr/donnees-sur-le-parc-automobile-francais-au-1er-janvier-2025), série annuelle, département annoncé, licence du fichier détaillé à vérifier.
- G · [Contours administratifs data.gouv.fr](https://www.data.gouv.fr/datasets/contours-administratifs), [GeoJSON 2025](https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2025/geojson/departements-1000m.geojson), IGN Admin Express, millésimes annuels, base dérivée geo.json sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Le fichier source comporte aussi des collectivités hors champ.

## Quarante questions

| N° | Question | Source et année | Départements | Calcul et statut |
|---|---|---|---|---|
|1|Quelle surface d’appartement avec mon budget ?|D 2025|90|Budget / médiane des €/m², intégré|
|2|Quelle surface de maison pour ce budget ?|D 2025|97|Même principe, ventes de maisons seules, intégré|
|3|Quel prix pour un appartement de 60 m² ?|D 2025|90|60 × médiane, en k€, intégré|
|4|Où les prix ont-ils le plus progressé ?|D 2024–25|97 potentiels|Variation des médianes sur champ commun, millésime antérieur à contrôler|
|5|Quelle part des logements est vacante ?|C 2023|100 lignes|DWELLINGS_OCS_DW_VAC / DWELLINGS, cohérence du parc à tester|
|6|Où les résidences secondaires sont-elles fréquentes ?|C 2023|100 lignes|SEC_DW_OCC / parc, inclut les logements occasionnels, à qualifier|
|7|Quelle part des ménages est propriétaire ?|C 2023|100 lignes|MAIN_TSH_100 / DW_MAIN, vérifier statut d’occupation|
|8|Quels traitements et salaires déclarent les foyers concernés ?|I 2024|101|Montant annuel / foyers concernés, intégré|
|9|Quel salaire net à temps plein dans le privé ?|S 2023 ?|non établi|Moyenne nette EQTP au lieu de travail, ventilation à trouver|
|10|Quel écart salarial femmes-hommes dans le privé ?|S 2023 ?|non établi|1 − moyenne F / moyenne H en EQTP, couverture à qualifier|
|11|Combien gagnent les agents territoriaux ?|F 2023 ?|non établi|Salaire net EQTP territorial, champ territorial à vérifier|
|12|Combien de foyers déclarent un salaire ?|I 2024|101|Foyers avec rubrique / déclarations, rubrique plus large que le seul salaire, suspendu|
|13|Quelles pensions déclarent les foyers concernés ?|I 2024|101|Montant retraites et pensions / foyers concernés, intégré|
|14|Quelle est la pension individuelle de droit direct ?|R 2023|variable à vérifier|Moyenne par retraité résident hors réversion, série non qualifiée|
|15|Où le minimum vieillesse est-il le plus fréquent ?|R 2023|à vérifier|Allocataires / population de référence du même âge, édition archivée|
|16|Combien de foyers déclarent une pension ?|I 2024|101|Déclarations concernées / ensemble, ne mesure pas les retraités, suspendu|
|17|Quelle part des foyers paie l’impôt sur le revenu ?|I 2024|101|Foyers imposés / déclarations, intégré|
|18|Quel revenu fiscal de référence moyen ?|I 2024|101|RFR total / déclarations, lecture de la colonne à contrôler|
|19|Quel impôt net moyen par déclaration ?|I 2024|101|Total net / tous foyers, remboursements et contributions à expliciter|
|20|Quelle taxe foncière moyenne par avis ?|T 2025|communal|Pondérer par nombre d’avis, poids non validés|
|21|Où les taux fonciers ont-ils augmenté ?|T 2025–26|communal|Écart en points à bases constantes, taux estimés exclus|
|22|Quel niveau de vie médian ?|C 2023|97|Filosofi MED_SL annuel par unité de consommation, intégré|
|23|Quelle part des personnes vit sous le seuil de pauvreté ?|C 2023|97|Filosofi PR_MD60, seuil national à 60 %, intégré|
|24|Combien d’années de niveau de vie pour 60 m² ?|C 2023 et D 2025|intersection|Prix / niveau de vie, années décalées et unités différentes, rejeté|
|25|Combien de personnes vivent en moyenne dans un ménage ?|C 2023|100 lignes|DWELLINGS_POPSIZE / résidences principales, champ à valider|
|26|Où vit-on dans de petites communes ?|P 2023|100|Part PMUN dans des communes de moins de 2 000 habitants, intégré|
|27|Où la population augmente-t-elle ?|C 2017–23|100 à rapprocher|Taux composé sur six ans, géographie à vérifier|
|28|Combien d’habitants par km² ?|C 2023|100 lignes|POP / SUP, vérifier surface cadastrale et classes extrêmes|
|29|Quelle part de la population a entre 15 et 64 ans ?|C 2023|100 lignes|POP_AGE_Y15T64 / POP, dénominateurs à rapprocher|
|30|Où les naissances dépassent-elles les décès ?|C 2025|101 à contrôler|LVB − DTH domiciliés, périmètres et signes à tester|
|31|Combien de communes compte le département ?|P 2023|100|NBCOM, vérifier dates des fusions avant publication|
|32|Combien de bénéficiaires de l’APA à domicile ?|A 2024 ?|oui selon notice|Effectifs de fin d’année, complétude à qualifier|
|33|Combien de personnes bénéficient de la PCH ?|A 2024 ?|oui selon notice|Effectif de décembre, doubles comptes à vérifier|
|34|Quelle dépense d’aide sociale par habitant ?|B et P 2023 ?|oui selon notice|Dépenses nettes / PMUN, compétences territoriales à rapprocher|
|35|Quelle part des établissements relève du bâtiment ?|C 2024|DEP disponible|FLORES ACTIVITY_FZ / UNIT_LOC, champ employeur à vérifier|
|36|Quelle part des voitures est électrique ?|M 2025|annoncé|Électriques seules / voitures particulières, énergie à valider|
|37|Où circule le plus vieux parc automobile ?|M 2025|annoncé|Part des voitures de plus de 15 ans, classes à vérifier|
|38|Combien de kilomètres parcourt une voiture ?|M 2024 ?|à vérifier pour distances|Km annuels / parc roulant, exposition à qualifier|
|39|Quelle part des voitures est classée Crit’Air 3 ou plus ?|M 2025|annoncé|Somme 3 à 5 / parc, non classées à isoler|
|40|Combien d’utilitaires pour 100 voitures ?|M 2025|annoncé|100 × VUL / voitures, vérifier lieu d’immatriculation|

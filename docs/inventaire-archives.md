# Inventaire des archives au 15 décembre 2026

Depuis le checkout du SHA à examiner, avec Git et Python 3.12, lancer le script par
son chemin absolu si ce SHA précède son ajout. Choisir une destination privée neuve.

```sh
python3 scripts/test_archive_inventory.py
python3 scripts/archive_inventory.py /chemin/prive/inventaire.json
git count-objects -v
git rev-list --objects --no-object-names HEAD | git cat-file --batch-check='%(objecttype) %(objectsize)'
```

Le JSON décrit le commit HEAD, sans les changements locaux. Les liens sont des
blobs contenant la cible. Les familles correspondent au premier niveau de
`reports/`. Les 20 répertoires sont récursifs et se recouvrent. Les doublons
sont groupés par SHA-256, avec un seul exemplaire déduit par groupe pour calculer
l'excédent. Les mentions de noms de fichiers et de familles dans les blobs texte
sont des pistes (termes de quatre caractères au moins, casse exacte, homonymes
possibles). Relire aussi les constructions de chemins, motifs et archives binaires.
Aucune décision du script n'autorise une suppression.

## Résultat

**Lot exclu des économies validées.** Le [contrôle GitHub](https://github.com/madmax91310/shinny-potato/actions/runs/49481171371/job/152324887053)
échoue dans `test-remainder-nav-consumers.mjs:75`. Même échec sur les deux
copies et sur `32a6387` avec le lot. Pour `etfCH0454664001Nav`, de décembre
2019 à décembre 2020, le moteur retourne 245,8981786 % contre 245,9591755 %
d'après les bornes archivées. L'écart dépasse la tolérance de 0,00001 point.
Il existe déjà sur le témoin. Les onze autres scripts de cette étape passent
localement. Conserver les preuves, faire qualifier cet écart séparément et
rejouer le contrôle complet avant migration. Les 606 722 octets restaurés
ne comptent pas dans le gain validé, qui reste nul.

Au commit `12bd8d32828eedbd108365f0c73149d040d2cad3`, les 9 617 chemins
totalisent 2 126 583 072 octets, dont 1 646 424 088 dans `reports/` (77,42 %).
Le clone superficiel contient un commit, 670 arbres et 9 193 blobs distincts
(1 953 629 132 octets de blobs, fichier pack de 1 222 830 852 octets).
L'historique complet reste inconnu. Les 343 groupes de doublons représentent
172 953 940 octets excédentaires, dont 140 387 104 internes aux rapports.
Ce plafond théorique inclut des preuves à conserver.

Le [déploiement Pages](https://github.com/madmax91310/shinny-potato/actions/runs/49472933884)
a réussi avec l'artefact `validated-data-pages` 16847989450 de 85 610 396 octets
(métadonnées GitHub, téléchargement refusé). Le `build-info.json` public indique
le code `80aab5f` et les données `12bd8d3`. Le workflow publie `dist/`.
La taille de l'artefact ne mesure ni les fichiers décompressés ni le trafic d'une visite.

Le pilote cible uniquement les deux PNG avant refonte de Berkshire et Tepper dans
`investor-orbit-2026-11-16`. Leurs doubles exacts restent dans `investor-redesign-2026-11-16`
sous les noms après refonte. Les liens individuels visent ce dernier dossier.
Le lien du bilan Orbit vers les comparaisons reste utilisable. Garder la correspondance
des chemins et le contexte historique du téléchargement public avec le manifeste.

Les autres lots restent exclus. Par exemple, `verify-investor-downloads.py` lit
`investor-series`, les tests Nikkei et Amundi lisent les preuves consolidées,
`recollect-audit-nav.py` construit ses chemins sous `corrections` et le workflow
`verify-amundi-distributions.yml` lit la requête officielle archivée.
Les rendus historiques n'ont pas de reproduction à l'identique démontrée.

La restauration privée a vérifié 606 722 octets, modes et chemins compris.
En simulation, 9 615 chemins totalisent 2 125 976 350 octets, dont 1 645 817 366
sous `reports/`. Les blobs restent tous nécessaires. Gain réalisé nul, sans
effet démontré sur l'historique ou le chargement du site.

Sur les deux copies, `npm run build`, `audit:architecture`, `audit:investor-profiles`,
`audit:publishable-content`, tests investisseurs, contrôles Pages, reprise financière,
surveillance et tests réglementaires ont été lancés. Les 6 151 fichiers de chaque
`dist/` totalisent 219 474 719 octets. Les sept écarts proviennent des heures
de génération des inventaires, couverture et catalogue, puis des empreintes
recalculées dans la boîte de revue et le manifeste. Aucun autre écart après
vérification de ces empreintes. Le rejeu sur `32a6387` retrouve le même lot.

Les deux démarrages incomplets (module bs4 absent, Vite encore indisponible)
ont nécessité les contraintes Python du workflow réglementaire et une attente
HTTP avant Chromium. Les 84 parcours par copie et les contrôles D4 ont réussi.
Les exports sont identiques. Deux captures d’interface diffèrent sur le bord
du bouton d’agrandissement, sans cause certaine. La différence de taille concerne
uniquement l’arbre de travail simulé.

## Reprise locale

1. Dans un espace privé (0700), enregistrer pour chaque candidat le SHA de départ,
   chemin relatif, taille, SHA-256, mode et cible éventuelle du lien. Vérifier la
   copie conservée. Créer un tar sans déréférencement avec la liste exacte des chemins.
   Sceller le manifeste et le tar par SHA-256. Garder les empreintes de confiance à part.
2. Comparer les empreintes, refuser les entrées inattendues, absolues, traversantes
   ou les liens sortants. Extraire uniquement dans un dossier vide avec le filtre
   `data` de Python 3.12. Comparer la liste exacte, les octets, les modes et les
   cibles par `lstat` et `readlink`. À la moindre différence, isoler le lot.
3. Rejouer sur deux worktrees détachés propres du même SHA, avec le même verrou
   npm et les mêmes entrées, sans collecte réseau. Omettre le lot à la création
   du second. Comparer les empreintes de chaque sortie de `dist/`. Toute erreur
   exclut le lot. Avant migration, vérifier les liens documentaires, restaurer en
   zone vierge depuis la sauvegarde et obtenir une validation distincte.

## Prochaines livraisons

Proposition à coût additionnel nul dans la capacité existante. Réserver Pages
aux contenus publics validés. Garder les rendus temporaires 30 jours et les
diagnostics reproductibles 90 jours avec commande, version et entrées figées.
Conserver sans échéance automatique les sources uniques, preuves de publication,
suivi financier sur 30 jours et essai DILA/AMF. Limiter les pièces non qualifiées
aux mainteneurs habilités. Prévoir deux copies locales chiffrées sur supports
distincts dont une hors ligne, vérification mensuelle et restauration trimestrielle.
Mesurer les octets et le temps de contrôle avant chaque revue. Si la capacité ou
la seconde copie manque, suspendre toute migration. Aucune purge automatique.

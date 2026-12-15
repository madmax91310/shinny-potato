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

Les champs `reportBytes`, `reportDuplicates` et `reportDuplicateBytes` isolent les
copies internes aux rapports. Un même blob ailleurs dans le dépôt ne compte pas
comme une copie interne. L'export refuse les autres worktrees du même dépôt.

## Mesures et limites

Sur `fa8c1da`, 9 617 chemins totalisent 2 126 821 624 octets, dont 1 646 424 088
dans les 49 familles de rapports. Les 9 193 blobs distincts pèsent 1 953 867 684
octets non compressés. Les 273 groupes de doublons internes aux rapports
représentent 140 387 104 octets excédentaires, preuves comprises. Même en
éliminant théoriquement toutes ces copies, il resterait 1 986 434 520 octets.

Le graphe non superficiel de master à cette date comprend 5 951 commits et
75 831 objets accessibles, dont 41 230 blobs identifiés. Le clone filtré
`--filter=blob:none` des 261 branches a livré 18 348 783 octets de pack initial
pour les commits et arbres. Ce volume exclut les contenus historiques.
Pour reproduire le comptage sans télécharger les blobs, utiliser
`git rev-list --objects --no-object-names --missing=print master` dans le clone
filtré. Ne lancer la commande cat-file ci-dessus que dans un clone non filtré.

L’[artefact Pages](https://github.com/madmax91310/shinny-potato/actions/runs/49482503505)
16853317140 pesait 85 578 975 octets d'après GitHub (téléchargement refusé).
Le site servait le code `80aab5f` et les données `fa8c1da`. Le workflow publie
`dist/`. Le poids de l'artefact ne donne pas le trafic d'une visite.

## Pilote réversible

Le [premier essai](https://github.com/madmax91310/shinny-potato/actions/runs/49481171371/job/152324887053)
sur `12bd8d3` échouait aussi sur le témoin. La [PR financière #1575](https://github.com/madmax91310/shinny-potato/pull/1575)
rapproche le test des observations révisées de l'émetteur. Le nouveau pilote
sur `8f3644a` utilise ces contrôles, sans changement des prix.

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

Les deux chemins restaurés en privé représentent 606 722 octets. Le témoin
totalise 2 126 824 634 octets, la simulation 2 126 217 912. Les blobs distincts
restent identiques. Les deux builds livrent chacun 6 151 fichiers et 219 385 605
octets. Les sept écarts proviennent des heures de génération et des empreintes
dérivées, vérifiées séparément. Les contrôles NAV, de reprise, d’architecture
et de publication passent des deux côtés. Aucun retrait sans sauvegarde privée
durable et indépendante, relue et restaurée. Gain effectif nul.

Les 84 parcours Chromium par copie et les contrôles D4 passent. Les textes,
copies et téléchargements concordent. Une capture de Gayner à 320 px diffère
de 18 pixels sur le bord du bouton, d’un niveau par canal au maximum.
Le PNG exporté est identique. Un index Git temporaire reconstruit avec les
deux blobs restaurés et leurs modes retrouve exactement l’arbre d’origine
`3f2a7fe44ffedd37c7e88981f331777b735e9898`.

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
   zone vierge depuis la sauvegarde et vérifier le retour arrière.

## Prochaines livraisons

Proposition à coût additionnel nul dans la capacité existante. Réserver Pages
aux contenus publics validés. Garder les rendus temporaires 30 jours et les
diagnostics reproductibles 90 jours avec commande, version et entrées figées.
Conserver sans échéance automatique les sources uniques, preuves de publication,
suivi financier sur 30 jours et essai DILA/AMF. Limiter les pièces non qualifiées
aux mainteneurs habilités. Prévoir deux copies locales chiffrées sur supports
distincts dont une hors ligne, vérification mensuelle et restauration trimestrielle.
Mesurer les octets et le temps de contrôle avant chaque revue. Sans destination privée
durable indépendante du dépôt et du poste, suspendre toute migration. Aucune purge automatique.

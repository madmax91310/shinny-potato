# Radar éditorial — lot 1, arrêté

## Décision de revue

Maintenir l'arrêt. Le filtre retire toutes les variations techniques rapprochées des anciens envois. Il laisse volontairement passer des publications à qualifier. Le baromètre sur le harcèlement montre pourquoi une validation éditoriale reste indispensable. Aucun nouveau score, adaptateur bancaire ou processus quotidien.

## Reproduire sans envoi

Base de comparaison `f5b8c772e36ce6e444da49893572bc739c778bd7`. Node 20.20.2. Les tests courants sont autonomes. Pour le rejeu complet, télécharger une fois [l'état public figé](https://raw.githubusercontent.com/madmax91310/shinny-potato/08a909b518a63c45c3ac0a8af24af7574e110e03/state.json). Le script lit exclusivement le fichier local et vérifie son SHA-256 avant décompression.

```sh
npm run test:radar
node scripts/replay-radar-lot1.mjs /tmp/state.json > /tmp/decisions.json
node scripts/replay-radar-lot1.mjs /tmp/state.json --classify-only > /tmp/tri.json
```

Le premier rejeu complet et sa répétition ont produit un journal identique octet par octet. Chaque lot utilise l'heure de détection enregistrée, avec l'horaire de Paris pour le digest. La variante courte saute les deux planifications. Le fichier contient les compteurs, les identifiants par groupe, les vingt dossiers de veille et la décision par signal. Les données intégrales restent hors dépôt.

- **Réel** — 18 projections de signaux dans `scripts/fixtures/radar-lot1/history.json`. Le fichier voisin `audit.json` fixe empreintes, identifiants rapprochés du CSV de l'audit, groupes du plan antérieur et dossiers de veille. Les étiquettes servent uniquement aux vérifications.
- **Reconstitué** — copie du même changement de frais sur un second domaine.
- **Synthétique** — 3 000 produits, changements et pannes dans `scripts/test-radar-lot1.mjs`, horloge injectée dans `advanceRadar`.
- **Validation indépendante des étiquettes** — faits contractuels fictifs, étapes législatives, traductions, démenti et corrections. Ces exemples ne mesurent pas le rappel sur des lancements réels.

## Résultats du 9 octobre au 6 novembre 2026

L'état final donne 243 instants avec détection. Les collectes sans changement et la succession exacte des états intermédiaires ne sont pas disponibles. On rejoue les détections, avec leurs enrichissements finaux. La simulation repart avec des reçus vides en mémoire et reproduit la fenêtre de 15 jours de l'audit. Les anciens messages GitHub ont suivi plusieurs politiques au fil du temps.

| Mesure | Référence | Lot 1 |
|---|---:|---:|
| Signaux en entrée | 1 007 | 1 007 |
| Identités | 808 clés, 799 dossiers après revue | 744 sujets hors incidents, toutes catégories |
| Répétitions | 208 lignes au-delà du premier dossier manuel | 42 doublons et 8 versions déjà dépassées |
| Technique, couverture et incidents | 683 dans l'audit | 626 techniques et 60 incidents |
| Dont découvertes de couverture | 89 parmi les envois rapprochés | 111 au total, les 89 bloquées |
| Changements ou annonces structurels explicites selon la même grille | 16 lignes en entrée | 5 actives, 11 archivées |
| Candidats au sens du lot 1 | non mesuré auparavant | 141 lignes, 140 sujets |
| Dossiers silencieux de l'audit retrouvés parmi les actifs | 20 à examiner | 12 sur 20 |
| Groupes de l'ancien planificateur à règles de classement constantes | 13 | 6 après filtre |
| Envois réels pendant le rejeu | 0 | 0 |

Les identités ne sont pas interchangeables. Un sujet de mesure peut porter plusieurs versions et les incidents ne consomment aucune version. Les 50 répétitions incluent aussi les lignes déjà écartées pour une autre raison. Les 13 groupes correspondent exactement aux identifiants de l'audit. Les sept retraits sont trois cotations Xetra, trois groupes de composition et une promotion. Aucune différence inexpliquée sur ce contrôle.

**866 lignes silencieuses, par motif principal exclusif.** 467 mesures courantes, 111 extensions de couverture, 24 reformulations, 21 révisions de source et 3 révisions de déclarations 13F (ces trois dernières expliquent l'écart de classification avec les 683). Puis 57 conflits et 3 validations en attente, 37 doublons, 84 reprises d'archives, 39 migrations, 2 publications anciennes, 15 cotations sans conséquence française établie et 3 promotions.

**Contrôle des vrais envois.** 318 signaux dans 74 messages, 316 identifiants retrouvés. Les deux absents restent invérifiables. Les 276 techniques rapprochés (250 ETF, 12 indices, 10 investisseurs, 3 économie et 1 assurance) sont tous bloqués. Détail exclusif de ce sous-ensemble — 136 mesures, 89 découvertes, 24 reformulations, 21 conflits, 3 validations en attente et 3 révisions de source. Parmi les 40 autres, 28 restent candidats, 3 révisions 13F, 3 cotations, 2 doublons, 2 migrations et 2 promotions sont écartés.

**Points à revoir.** Les cinq lignes structurelles actives sont deux changements de TER iShares, les frais ETF Placement-direct Vie, Remake Live (18 % vers 0 %, base de calcul à vérifier) et un lancement HANetf. Les onze annonces silencieuses comprennent huit reprises (Trading Central, Amundi thématique, Sprott/HANetf, deux Invesco, Infrastructure Capital, WeeklyETFs et Seraphim) et trois migrations (covered call et deux textes Amundi actifs). Les 136 autres lignes actives demandent une lecture éditoriale. Les six groupes théoriques concernent le harcèlement, l'épargne en déshérence, le crédit immobilier, l'énergie, le PER Crédit Agricole et Arkéa. Ni leur priorité ni leur exactitude ne sont validées.

| Dossier de l'audit absent des actifs | Pourquoi il reste dans le journal |
|---|---|
| AFG, épargne salariale | Révision de source et reprise historique. Vérifier la période de l'étude. |
| Agios, Banque Postale et CIC | Texte importé et reprise du même fait. |
| Fraude bancaire, CJUE | Même combinaison. La décision originale mérite un contrôle juridique. |
| BNP Paribas, ETN | Ancienne annonce de mars reprise dans l'archive. |
| Panne Revolut | Rattrapage tardif, aucun élément nouveau sur la persistance de la panne. |
| Trois ETF actifs Amundi | Deux formulations importées pendant une migration. |
| Prêt de titres PEA Bourse Direct | Découverte à J+13. Le retard reste à traiter côté collecte. |
| Retraites DREES | Étude retrouvée dans les archives. Vérifier sa date de diffusion initiale. |

Ces huit dossiers représentent un risque de perte de visibilité. Aucun jeu de vérité exhaustif ne permet de chiffrer les faux négatifs, notamment les événements jamais collectés. Les 20 dossiers étaient une présélection humaine sans priorité validée.

## Exploitation et limites

1. **Arrêt.** `radarAccess` refuse publication et livraison pour toute configuration, y compris absente, invalide ou illisible. Même un jeton et un lancement manuel ne permettent aucune écriture du producteur. Les modes simulation, replay et migration sont locaux. `notifyRadar` renvoie zéro avant tout appel. L'ancien dialogue Issues est cantonné aux doubles de test. Le transport strict enregistre puis rejette toute tentative. Aucune autorisation de navigateur. Les workflows et les producteurs financiers autonomes restent inchangés.
2. **Collecte et détection.** `advanceRadar` conserve les observations et les anciens contrats de flux. `newEvents` reste technique. Utiliser `decisions` pour expliquer les motifs et `candidates` pour la prochaine qualification. Les incidents passent par les erreurs. La sélection de l'accueil et les plans courants filtrent à la sortie. L'historique reste accessible. Les résumés antérieurs à la nouvelle politique ne font plus autorité.
3. **Références.** Fournir un identifiant de source stable (sinon domaine), acteur, versions de schéma et de parseur. La première lecture initialise la référence, sauf comparaison déjà prouvée par un relevé antérieur daté. Un nouveau champ seul ne prouve aucun lancement. Déclarer uniquement les catalogues exhaustifs dans `completeSources` et rattacher chaque erreur à son `sourceId`. Sans cette indication, une absence seule ne prouve ni incident ni retrait. HTTP en erreur, document partiel, vide ou illisible préservent les valeurs valides.
4. **Migration et reprise.** Travailler sur une copie de l'état. Sans journal, importer les anciens ID et preuves silencieusement. Schéma de journal inconnu ou état invalide, arrêter et conserver la copie initiale. Aucun changement de préférences ni de reçus historiques. Utiliser `migration:true` ou `resume:true` pour une reprise explicite. Après plus de 48 h ou une panne identifiée, la comparaison de reprise reste silencieuse, les anciennes décisions en attente sont bloquées. Le cycle suivant part des valeurs vérifiées. Retour arrière par restauration de la copie. Aucune migration distante exécutée.
5. **Identité.** Le contrat optionnel `fact` décrit actor, territory, product, audience, action et operationId. Utiliser des codes communs aux langues et un identifiant distinct par opération récurrente. Le stade identifie l'événement. Valeur normalisée, date d'effet, révision, démenti, preuve d'impact français et correction distinguent les versions. Une vraie réversion exige une révision ou date d'effet distincte. Sans fait structuré, rapprochement prudent par dossier, publication ou mesure. Le système ne traduit pas et ne devine pas les équivalences entre articles. Les liens de suivi sont normalisés et les preuves gardées par ordre d'observation.
6. **Dates.** Première publication connue, effet, première observation, dernière vérification de source et changement significatif restent distincts. Inconnu vaut null. La date de collecte ne prouve jamais la publication. Le seuil conservatoire de sept jours et la quarantaine de reprise de 48 h sont des choix du lot à réévaluer. Une date inconnue peut rester à examiner sans autorisation de livraison.
7. **Livraison future.** Urgences financière et éditoriale sont indépendantes et facultatives. Les seules décisions produites sont bloqué ou en attente de qualification. La réservation pure par sujet et version ne crée aucun reçu envoyé. Avant tout futur transport réel, il faudra persister atomiquement cette réservation et réconcilier toute interruption sans renvoi aveugle. Une réactivation exige un nouveau changement de code et une revue distincte.

## Vérifications

Les tests historiques du protocole Issues utilisent maintenant leur implémentation figée face aux mêmes serveurs factices. Les tests de sécurité exercent séparément les points d'entrée actuels. Le contrôle navigateur vérifie l'absence des cotations dans les sujets puis leurs six preuves dans l'historique.

Tests Radar, lecture, file de requalification, DWS, récupération et navigateur bureau/mobile réussis. Le build normal échoue à `scripts/test-new-instruments.mjs:71` sur le calendrier fund-nav de IE00BZ048462, également sur la base de départ. Le contrôle de fraîcheur est conservé. La compilation séparée avec `npm --ignore-scripts run build` valide Vite, tailles des routes, 4 628 certificats et manifeste de 97 fichiers. Le précontrôle global reste en échec.

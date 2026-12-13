# Radar éditorial — lot 1, arrêté
## Synchronisation du 13 décembre 2026

La fusion locale de master d1788acb et de 2bad0d8 depuis f5b8c77 est sans conflit. Les deux tests financiers test-new-instruments et test-amundi-reit-nav-consumers repassent sans changement financier dans cette PR. Les échecs du 12 décembre décrits plus bas correspondent à l’ancienne base.

La validation de PR reste en lecture seule. Ses diagnostics de sources publiques et la projection de fichiers temporaires ne publient rien. La compatibilité de l’ancien formulaire manuel est maintenue mais sa tâche de production est inconditionnellement bloquée, sans permission d’écriture ni jeton transmis au script. Le registre de retrait exclut le Radar des reprises. Le producteur s’arrête avant tout accès distant, même appelé directement avec un faux jeton. Les commentaires historiques sont testés sur une imitation locale. Aucun changement de reçus, de préférences, de radar-data ou de calendrier. Aucun changement de l’état GitHub du workflow. Ces protections de branche ne réécrivent pas les anciennes révisions de master. Ne pas relancer une ancienne exécution.

Le chemin test-editorial-radar → test-radar-lot1 → test-radar-safety reste unique dans la validation. Les contrôles piègent fetch, HTTP, sockets, processus externes, notifications et écritures directes, y compris si une exception était interceptée. Scénarios de déclenchement manuel, reprise, migration, simulation, ancienne planification et PR sous environnement isolé. Les sondes vérifient que les pièges interrompent le processus.

Deux exécutions séparées du rejeu complet sur state.json de 08a909b, dans l’ordre des détections, ont donné le même SHA-256 `8517fe83dcd77a367173c653a08962e5787d57e5da1ee0184b163918dee5a5f1`. Durées murales 41,880 et 133,326 secondes sur machine partagée. Ce rejeu relit une fenêtre de quinze jours à chaque lot. Il reste séparé des tests rapides. Les 1 007 lignes, 243 lots, 744 sujets, 140 candidats distincts et 276 techniques bloqués sur 316 envois rapprochés, dont 250 ETF, n’ont pas changé. Deux des 318 anciens envois sont absents de l’état final. Les 13 groupes de l’ancienne politique et les six groupes filtrés sont des calculs de planification, sans approbation ni livraison. Zéro envoi.


## Revue finale du 12 décembre 2026 — règles 1.2

**Garder la PR en brouillon.** Les tests locaux du Radar passent. Deux contrôles financiers indépendants échouent aussi sur la branche de départ. Le Radar reste arrêté. Aucun workflow réactivé, aucun déploiement, aucune écriture de reçus, aucun changement de données financières, Budget, DCA ou calendrier éditorial.

### Défauts et corrections

1. La version dépendait de la valeur. Un retour à une version connue était bloqué indéfiniment, tandis que le retour à la valeur de référence initiale pouvait sortir sans preuve. Le journal garde maintenant la signature du contenu et une identité distincte pour chaque retour confirmé. La valeur initiale compte aussi. Une date de relevé ou un changement HTML ne suffit pas. Le champ facultatif `confirmedAt` doit provenir d'une preuve datée du changement. À défaut, on utilise la date de publication du document déclaré officiel. Il faut une chronologie postérieure, ou à date égale un effet officiellement repoussé. Un retour ambigu conserve sa preuve avec `older-version / verify-return` et laisse la version de référence du sujet intacte. La collecte technique peut continuer. Une confirmation ultérieure peut lever cette attente même à valeur inchangée.
2. Une amélioration de preuve seule pouvait ne créer aucune observation ou se perdre dans un doublon. Une première confirmation officielle datée d'un fait connu crée une version sur le même sujet. Les sources supplémentaires alimentent les preuves et `newProof`, sans recréer la confirmation. La première date connue et celle du document courant sont distinctes. Un démenti, une correction, un nouveau stade, une condition tarifaire ou la preuve d'accès français peuvent changer la version. Agrément et ouverture restent deux actions. Pour une offre renouvelée, fournir une opération distincte par campagne. Les promotions récurrentes restent silencieuses.
3. Les références initiales, reprises et migrations restent bloquées, y compris si elles contiennent une annonce officielle. Une preuve nouvelle et substantielle lors d'un cycle normal peut être examinée. Une simple republication ne libère aucune archive. Une pièce étrangère et une preuve française partagent le même sujet si le producteur qualifie le même marché cible et la même opération. Les marchés réellement différents restent séparés.

**Limites.** Le contrat exige des identifiants stables, une origine fiable et une date issue de la pièce. Une page antidatée ou un cache qui simule une nouvelle publication officielle ne sont pas authentifiés ici. La date de collecte ne doit jamais alimenter `confirmedAt`. Un changement survenu dans une interruption sans preuve ultérieure peut rester invisible. Aucun classement automatique des acteurs, traduction, certification de l'accès français ou score de confiance n'a été ajouté. Les anciens journaux expérimentaux sans signature enrichie peuvent être régénérés hors ligne depuis l'état figé. Aucun de ces journaux n'a été mis en production.

### Comparaison avec fa7d703

| Mesure | Avant revue | Après revue |
|---|---:|---:|
| Détections / lots / sujets hors incidents | 1 007 / 243 / 744 | 1 007 / 243 / 744 |
| Lignes actives / sujets actifs | 141 / 140 | 140 / 140 |
| Doublons stricts / versions anciennes ou à vérifier | 42 / 8 | 42 / 9 |
| Techniques rapprochés bloqués, dont ETF | 276 / 250 | 276 / 250 |
| Dossiers de veille avec ligne active | 12 sur 20 | 11 sur 20 |
| Structurels actifs / archives / retour à vérifier | 5 / 11 / 0 | 4 / 11 / 1 |
| Groupes antérieurs / filtrés / livraisons réelles | 13 / 6 / 0 | 13 / 6 / 0 |

Les deux sorties JSON finales ont la même empreinte SHA-256 `8517fe83dcd77a367173c653a08962e5787d57e5da1ee0184b163918dee5a5f1`. Les groupes sont inchangés jusque dans les identifiants. Une seule décision de sortie change sur 1 007. Pour IE00B14X4Q57, hausse observée le 13 octobre de 0,10 à 0,15 %, puis retour observé le 21 à 0,10 %. Les données BlackRock ne donnent aucune date de publication du nouveau tarif. Le second mouvement (0862ef) reste candidat à vérifier. Les deux lignes appartiennent à deux dossiers de la revue humaine et au même sujet technique. Ne pas publier la première comme tarif actuel. Les huit autres anciennes versions concernent les nombres de positions.

Les onze dossiers encore actifs sont le plafond du Livret A, l'endettement des ménages, Arkéa, le PER Crédit Agricole, l'épargne en déshérence, les taux immobiliers, les frais de succession, la collecte assurance vie, Remake Live, Placement-direct Vie et le premier mouvement iShares. Aucun ne reçoit de priorité dans ce lot. Les scénarios de confirmation et de correction sont en partie synthétiques. Le rappel réel sur les faits jamais collectés reste inconnu.

### Huit dossiers déjà silencieux

Dates de 2026, détection en UTC, écart en jours calendaires. Les liens renvoient à la source effectivement archivée. Pour la presse, la date de l'article ne prouve ni la date de l'acte ni son contenu juridique. Aucun des huit n'a de version active sur la même clé, avant ou après revue. Aucun cas B (principal actif) ou E (faux négatif avéré du filtre) établi.

| Dossier, source, diffusion → première détection | Motif et effet pour un particulier | Intérêt à parution → à détection, risque et recommandation |
|---|---|---|
| [AFG](https://www.afg.asso.fr/fr/lepargne-salariale-et-lepargne-retraite-collective-depassent-pour-la-premiere-fois-250-milliards-deuros) 15/10 → 25/10 05 h 55, J+10 | Reprise d'archive puis révision de source le 28. Épargne salariale et retraite collective au-dessus de 250 Md€, repère pour les salariés, aucun droit modifié. | **C**. Bon chiffre pédagogique → étude de fond. Risque modéré. Surveiller la diffusion initiale et vérifier la période. |
| [Agios, MoneyVox](https://www.moneyvox.fr/tarif-bancaire/actualites/110947/la-banque-postale-cic-caisse-epargne-le-minimum-forfaitaire-agios-en-voie-de-disparition) 22/10 → 25/10 15 h 01, J+3 | Migration puis doublon le 27. Possible recul du minimum forfaitaire pour de petits découverts à La Banque Postale, au CIC et en Caisse d'Épargne. Barèmes originaux et dates d'effet inconnus. | **D**. Fort si confirmé → encore utile. Risque élevé. Comparer les brochures datées par réseau avant de conclure à une suppression. |
| [Fraude, MoneyVox](https://www.moneyvox.fr/banque/actualites/110933/remboursement-de-fraude-bancaire-ce-que-change-vraiment-arret-de-la-cjue-pour-les-victimes-et-les-banques) 23/10 → 25/10 13 h 32, J+2 | Migration puis doublon le 27. Arrêt CJUE du 15 selon l'article, soit J+10 depuis la décision rapportée. Enjeu de délai de remboursement d'une opération non autorisée. Arrêt original absent. | **D**. Fort aux deux dates. Risque élevé. Retrouver dispositif, exceptions et portée en France avant toute affirmation. |
| [BNP Paribas](https://group.bnpparibas/communique-de-presse/bnp-paribas-elargit-son-offre-bourse-aux-etn-crypto-actifs) 26/03 → 25/10 21 h 36, J+213 | Archive. Six ETN Bitcoin ou Ether proposés aux particuliers français, exposition indirecte et risque émetteur. | **A**. Nouveauté forte → offre ancienne. Risque faible. Attendre une évolution documentée de l'accès ou des coûts. |
| [Revolut, MoneyVox](https://www.moneyvox.fr/carte-bancaire/actualites/110928/panne-revolut-voici-une-solution-simple-pour-eviter-de-se-retrouver-incapable-de-payer-par-carte) 21/10 → 25/10 18 h 17, J+4 | Archive. Incident carte rapporté pour le 20 octobre. Paiement potentiellement impossible. Aucun état de service à la détection. | **C**. Urgent pendant la panne → conseil de secours seulement. Risque élevé de détection tardive. Chercher chronologie officielle, pays et rétablissement. |
| [Crédit Agricole](https://presse.credit-agricole.com/amundi-elargit-sa-gamme-detf-actifs-avec-trois-nouveaux-etf-actifs-actions) et [Amundi](https://www.amundietf.fr/fr/professionnels/a-propos/news/product/amundi-lance-trois-nouveaux-etf-actifs-sur-les-actions) 23/10 → 25/10 07 h 51, J+2 | Deux migrations, seconde à 17 h 35. Trois premiers ETF actions actifs UCITS Monde, Europe et zone euro. Nouvelles alternatives, frais et circuits de distribution à comparer. | **D**. Fort aux deux dates, mais une page professionnelle française ne prouve pas l'accès particulier ou le PEA. Risque élevé. Conserver les ISIN et requalifier sur preuve de commercialisation. |
| [Bourse Direct](https://groupe.boursedirect.fr/actualites/actualites/pret-de-titres-bourse-direct-etend-son-service-aux-pea-20261012) 12/10 → 25/10 05 h 55, J+13 | Archive. Extension du prêt de titres du CTO au PEA. Revenu potentiel sous conditions, garanties et risques à expliquer. | **C**. Très fort le jour même → tardif pour une annonce. Risque élevé de couverture. Le retard précède le filtre. L'audit voyait dix entrées RSS et une erreur d'accueil. Sans relevés intermédiaires, cadence, ajout tardif et incident ne sont pas départageables. Mesurer par flux au lot bancaire. |
| [DREES](https://drees.solidarites-sante.gouv.fr/publications-communique-de-presse/panoramas-de-la-drees/261014-les-retraites-et-les-retraites-edition-2026) 14/10 → 24/10 17 h 29, J+10 | Archive. Panorama annuel des retraites, repères pour préparer sa retraite, aucune modification individuelle établie. | **C**. Intérêt pédagogique à diffusion → chiffres encore exploitables hors urgence. Risque modéré. Vérifier millésime et comparaison annuelle. |

### Onze annonces structurelles archivées

Aucune version active associée. La date de publication est celle du document, pas forcément celle de la première cotation. Les huit reprises correspondent à une découverte tardive dans les données conservées. Les trois migrations ne permettent pas de conclure à une nouveauté lors de l'import. Aucune ligne ne prouve une modification ultérieure d'accès au détail français.

| Source et signal | Parution → détection | Décision individuelle |
|---|---|---|
| [Trading Central](https://hanetf.com/press-releases/trading-central-expand-ucits-range-with-two-more-quantamental-equally-weighted-ucits-etfs) | 13/10 → 24/10 | Archive J+11. Deux ETF quantitatifs équipondérés. Extension de gamme, vérifier accès et coût. |
| [Amundi thématique](https://www.amundietf.fr/fr/professionnels/a-propos/news/investors-notice/amundi-renforce-sa-gamme-d-etf-thematiques-lies-a-l-ia) | 14/10 → 24/10 | Archive J+10. Trois solutions thématiques. Ne pas confondre avec la série active. Vérifier les parts proposées en France. |
| [Sprott et HANetf](https://hanetf.com/press-releases/sprott-and-hanetf-launch-first-pure-play-rare-earths-ex-china-ucits-etf) | 23/09 → 24/10 | Archive J+31. Terres rares hors Chine. Nouveauté revendiquée, caractère inédit en France non établi. |
| [Covered call HANetf](https://hanetf.com/press-releases/europes-first-covered-call-etf-with-daily-options-expiries-launches-on-hanetf-platform) | 24/09 → 25/10 | Migration J+31. Options à échéances quotidiennes, nouveauté de stratégie, pas de nouveau déploiement prouvé le 25. |
| [Crédit Agricole / Amundi](https://presse.credit-agricole.com/amundi-elargit-sa-gamme-detf-actifs-avec-trois-nouveaux-etf-actifs-actions) | 23/10 → 25/10 | Migration J+2. Communiqué contenant des identifiants produits. Garder la référence pour une preuve de distribution. |
| [Invesco et gestionnaire britannique](https://www.invesco.com/content/dam/invesco/uk/en/pdf/press/2026/invesco-forges-new-highs-and-launches-new-etfs-with-support-from-uk-based-wealth-manager-1-oct-26.pdf) | 01/10 → 25/10 | Archive J+24. Lancement avec partenaire britannique. Ne pas extrapoler à la France. |
| [Infrastructure Capital](https://hanetf.com/press-releases/infrastructure-capital-expands-european-etf-range-with-launch-of-sp-500-option-income-etf) | 17/09 → 25/10 | Archive J+38. S&P 500 avec revenu optionnel. Extension européenne, distinguer du covered call quotidien. |
| [Invesco Enhanced Equity](https://www.invesco.com/content/dam/invesco/uk/en/pdf/press/2026/invesco-doubles-its-enhanced-equity-etf-range-with-launch-of-five-new-regional-exposures-30-sep-26.pdf) | 30/09 → 25/10 | Archive J+25. Cinq expositions régionales distinctes du communiqué britannique. Comparer les indices par ISIN. |
| [Amundi professionnel](https://www.amundietf.fr/fr/professionnels/a-propos/news/product/amundi-lance-trois-nouveaux-etf-actifs-sur-les-actions) | 23/10 → 25/10 | Migration J+2. Même dossier que Crédit Agricole, second document officiel, aucun fait français supplémentaire établi. |
| [WeeklyETFs](https://hanetf.com/press-releases/weeklyetfs-range-launches-europes-first-etf-paying-weekly-income) | 16/09 → 28/10 | Archive J+42. Distribution hebdomadaire annoncée. Ne démontre ni rendement supérieur ni disponibilité française. |
| [Seraphim Space](https://hanetf.com/press-releases/seraphim-space-launches-sera-etf-giving-investors-pure-play-access-to-the-new-space-economy) | 02/09 → 28/10 | Archive J+56. Lancement SERA, thématique spatiale. Aucune extension française datée dans le signal. |

### Photographie pour le lot 2

Le CSV de revue livré séparément contient les 140 identifiants, les signaux avant et après, les liens, l'acteur ou organisme repère, les dates, les pièces à demander et les rapprochements à examiner. Les annotations sont une lecture du corpus figé. Aucun de ces critères ne pilote la production.

- **Familles.** Pouvoir d'achat 105, économie 18, ETF 14, assurance, SCPI et investisseurs un chacun.
- **Types stockés.** 80 annonces consommateurs, 25 mesures classées réglementaires, 14 publications statistiques, 12 annonces génériques, 7 changements de caractéristiques, 1 annonce produit et 1 publication en veille. Une étiquette réglementaire ne garantit pas l'adoption d'une mesure.
- **Acteurs et sources.** 39 dossiers de politiques publiques françaises, 32 sans acteur unique isolé, 14 INSEE, 5 Deutsche Börse, 4 chacun Banque de France, Global X, Vie publique et Arkéa. Les autres sont ventilés dans le CSV. Sur 22 domaines, MoneyVox fournit 73 lignes, Service Public 14, INSEE 11 plus 3 BDM, Deutsche Börse 8. L'éditeur peut différer de l'acteur concerné.
- **Ancienneté à détection.** 115 dates de document connues, dont 105 le jour même, 8 à J+1 ou J+2 et 2 à J+3–7. 25 inconnues. Aucun champ original distinct renseigné dans ces 140 lignes. La date de document ne certifie pas l'origine du fait. Le 31 octobre de Crédit Logement pourrait être une période statistique.
- **Preuves.** 73 articles de presse seuls, 20 relais ou synthèses, 4 liens génériques Global X, 43 liens primaires présumés dont 34 avec empreinte. Une empreinte identifie le contenu, sans garantir sa portée. Pour 18 offres ou instruments marqués à vérifier, l'accès français exige une pièce contractuelle ou de distribution supplémentaire. Les 122 autres relèvent du contexte ou d'un contrôle d'accès sans objet. Aucun décompte d'offres certifiées ne peut en être déduit.
- **Doublons possibles.** 35 lignes dans neuf ensembles à relire, sans fusion imposée. Plafond du Livret A et SMIC sept chacun, Arkéa, gazole et fraude quatre chacun, IPC octobre trois, aide carburant, offres gaz et crédits BdF septembre deux chacun. Distinguer estimation et valeur définitive, annonce et droit applicable, périmètres et dates d'effet.
- **Hors ligne probables.** Huit titres sans conséquence financière établie sur les thèmes géothermie locale, harcèlement, voile, photographie, gaz à effet de serre, mécénat artistique, stages scolaires et santé. Examiner aussi six offres commerciales, cinq chroniques de marché, six annonces d'infrastructure et quatre distributions ordinaires. Ces constats ne déclenchent aucune exclusion nouvelle.

**Suite proposée.** Vérifier les pièces primaires, le public visé, l'étape juridique et l'impact individuel. Mesurer le retard par source. Rapprocher les preuves sans fusionner des étapes. Préserver séparément les urgences financière et éditoriale. Aucun score ou adaptateur développé.

### Validation de la revue

- Node 20.20.2. Tests Radar, migrations, reprise, arrêt, lecture, file de requalification, DWS, récupération et cinq suites navigateur bureau/mobile réussis. Vérifications synthétiques de retours de frais, taux, PEA, service, offre et contrat, absence de preuve, cache, migration, rumeur, presse, confirmation, tarif, stade, démenti et preuve française. Le test iShares exige dorénavant la conservation de la seconde ligne sous vérification silencieuse. Les contrôles financiers restent inchangés.
- Build complet en échec sur la PR et sur master f5b8c77. Sur les 21 instruments de test, seul IE00BZ048462 ne produit plus de calendrier au 12 décembre. BlackRock, portefeuille 288500, série annuelle de VL en USD avec revenus réinvestis, dernier exercice au 31/12/2025. URL et empreinte présentes dans le dossier, contrôle du 01/12/2026. La politique etf.performance autorise 550 jours de recul des données et 7 jours pour la vérification. La seconde borne est dépassée. Via qualifiedFundCalendars avec horloge injectée, présent les 1 et 8 décembre et absent les 9 et 12, sur les deux branches. Le test échoue ligne 71 de test-new-instruments.mjs. Le job [observations](https://github.com/madmax91310/shinny-potato/actions/runs/48980798837) de la révision initiale échoue au même endroit.
- Autre échec [Pages](https://github.com/madmax91310/shinny-potato/actions/runs/48980798694) reproduit localement des deux côtés dans test-amundi-reit-nav-consumers.mjs ligne 27. LU1737652823, VL hors distributions de 58,7254 EUR datée du 4 décembre, vérifiée le 8. La limite de sept jours porte ici sur la date de VL. resolveAnniversaryLevel renvoie fund-nav-price le 11 à 00 h 00 UTC, puis null à 00 h 01 et le 12. Le [contrôle Radar initial](https://github.com/madmax91310/shinny-potato/actions/runs/48980798710) passe.
- Chantier financier distinct recommandé pour vérifier les producteurs, récupérer les preuves officielles à jour et contrôler la politique des tests dépendants de la date. Aucune date déplacée, aucun seuil assoupli. Aucune nouvelle preuve financière distante recherchée par un collecteur. Vite et contrôles de taille, 4 628 certificats et manifeste de 97 fichiers réussis séparément. Cela ne valide pas le build global.

---

## Résultats initiaux de fa7d703, avant revue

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

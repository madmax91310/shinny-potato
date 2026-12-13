# Radar · qualification hors ligne du 13 décembre 2026

**Décision proposée : maintenir l’arrêt.** Les résultats sont des décisions au moment de la détection. Ils ne décrivent ni la situation d’aujourd’hui ni ce qui aurait été détecté avec des sources supplémentaires. Aucun score numérique, aucune cible de volume. La pile de vérification ne doit pas devenir une liste de notifications.

## Reproduire sur la branche du lot 2

Avec Node 20.19+ et les dépendances du dépôt installées, utiliser une copie locale du commit de données. Le script vérifie les empreintes des deux entrées. Aucun accès GitHub dans le code de simulation. Utiliser un dossier temporaire vide.

```sh
out=$(mktemp -d)
git show 08a909b518a63c45c3ac0a8af24af7574e110e03:state.json > "$out/state.json"
node scripts/radar-lot2/test.mjs
for i in 1 2
do
  node scripts/replay-radar-lot1.mjs "$out/state.json" > "$out/base-$i.json"
  node scripts/radar-lot2/replay.mjs "$out/state.json" "$out/base-$i.json" "$out/result-$i"
done
sha256sum "$out"/base-*.json
diff -qr "$out/result-1" "$out/result-2"
```

Ouvrir mobile.html sans serveur. decisions.csv couvre toutes les lignes. candidats.csv, rapprochements.csv et audit.csv isolent les ensembles de revue. Les colonnes de groupe, d’envoi ancien et de revue sont ajoutées après la dernière décision. audit-labels.json reprend les étiquettes de la revue précédente uniquement pour contrôler le périmètre. Aucune règle ne consulte ces identifiants. Le moteur ne lit ni le dernier cache ni les articles ultérieurs. Le rejeu par lots de la politique antérieure reconstruit des groupes éligibles, pas le journal des envois réels.

## Ce que montre le rejeu du 9 octobre au 6 novembre

| Mesure | Résultat |
|---|---:|
| Détections classées par instant, 243 lots | 1 007 |
| Groupes de référence de l’ancienne politique | 13 |
| Candidats distincts lot 1 | 140 |
| Groupes théoriques lot 1 | 6 |
| Archives / vérifications / veilles / interruptions, toutes les lignes | 948 / 55 / 4 / 0 |
| Même ordre sur les 140 actifs | 82 / 54 / 4 / 0 |
| Signaux techniques rapprochés archivés, dont ETF | 276 / 250 |
| Livraisons et reçus réels | 0 |

Les vérifications comptent des observations au fil du temps. L’une des 55 porte sur le retour non confirmé du tarif iShares, hors des 140 lignes actives. Une observation en vérification peut ensuite être documentée, comme le crédit Banque de France. Les résultats antérieurs ne sont pas réécrits. Les champs sans date restent vides. Les 25 dates de publication inconnues donnent 13 archives et 12 vérifications. Les 73 lignes MoneyVox donnent 34 archives et 39 vérifications. La presse n’est soumise à aucun quota. Une reprise n’est pas une confirmation.

Les quatre veilles concernent l’estimation provisoire de l’inflation d’octobre, la synthèse Service Public sur la fraude, les crédits aux particuliers de septembre et l’étude de l’endettement des ménages. Une statistique publiée en novembre peut décrire 2024. Un article pédagogique publié le 2 novembre peut commenter un arrêt du 15 octobre. Aucun de ces textes ne démontre une occasion perdue en attendant. Les huit sujets hors ligne (permis de recherche, harcèlement, voile, photographie, gaz à effet de serre, sculpture, stages scolaires, santé) sont archivés faute d’incidence financière démontrée.

### Les six groupes du lot 1

| Sujet | Décision au premier passage |
|---|---|
| Baromètre BPCE sur le harcèlement | Archive. L’identité de la banque ne démontre pas une conséquence pour ses clients. |
| Prélèvement de 17 % sur des avoirs en déshérence | Vérification. Amendements rapportés par la presse, sans preuve de promulgation ou d’application. |
| Taux immobiliers par durée | Vérification. Contrôler barème, profil et date. |
| Difficultés de paiement des factures d’énergie | Archive. Enquête reprise sans modification de tarif ni droit nouveau. |
| PER Perspective du Crédit Agricole | Vérification. Chercher la notice, les frais et la date d’ouverture effective. |
| Vigilance après l’attaque Arkéa | Vérification. Aucune instruction bancaire primaire encore valide démontrée dans l’extrait. |

### Les 35 rapprochements examinés

| Ensemble | Traitement |
|---|---|
| Salaire minimum (7), gazole (4), aide carburant (2), comparatifs d’énergie (2) | Archives. Les négociations, les aides et les prix constatés ne prouvent pas de changement dans les placements suivis. Une des deux offres concerne l’électricité et non le gaz. |
| Plafond du Livret A (7) | Dossier lié. Conserver la distinction entre piste, annonce et calculs de presse. Aucun texte exécutoire identifié. |
| Arkéa (4) | Dossier lié. Trois numéros d’article, dont deux versions du 111114 avec changement de titre et de portée. Ne pas attribuer automatiquement le sinistre à tous les clients Fortuneo. |
| Fraude (4) | Un arrêt commenté en veille, un guide courant archivé, deux commentaires à vérifier. Les droits et la médiation restent distincts. |
| Prix d’octobre (3) | Publication provisoire INSEE en veille, commentaire à vérifier, point de série archivé. |
| Crédit Banque de France (2) | URL et période communes. À 11 h 44 UTC le 5 novembre, référence sans preuve suffisante. À 13 h 38, nouvel extrait sur le même fait, passage en veille. |

### Les vingt dossiers de l’audit

Huit archives. L’AFG, le prêt PEA Bourse Direct, les ETN BNP, la panne Revolut et la DREES sont des rattrapages. Les trois ETF Amundi, les agios Banque Postale et CIC ainsi que la première reprise de la CJUE sont des migrations ou doublons. La fiche de novembre sur la fraude est examinée séparément. Ne pas déduire d’une archive que l’information était inutile le jour de sa sortie.

Onze vérifications. Les deux mouvements iShares sont examinés séparément. Le retour au tarif initial n’a pas de datation probante. Les frais Placement-direct Vie et le passage apparent de 18 % à zéro de Remake Live exigent la base tarifaire et la date d’effet. Les sept autres dossiers concernent le plafond Livret A, Arkéa, le PER Perspective, le prélèvement de 17 %, les taux du crédit, la succession et la collecte d’assurance-vie. Les articles seuls ne suffisent pas. Une seule veille dans ces vingt dossiers, l’étude INSEE sur l’endettement. Le CSV fournit les dates et liens des versions.

## Mesurer le retard indépendamment de la sélection

Heures en UTC. Les éléments du dernier état servent à ce diagnostic rétrospectif uniquement. Les tentatives ultérieures ne comptent pas comme des échecs initiaux.

- [Bourse Direct](https://groupe.boursedirect.fr/actualites/actualites/pret-de-titres-bourse-direct-etend-son-service-aux-pea-20261012). RSS daté du 12 octobre à 09 h 00. Première découverte le 25 à 05 h 55 min 01, détection 20 secondes plus tard. J+13 en jours civils. Le drapeau backfill indique une absence de succès précédent enregistré pour cette source. La capture de test prouve la disponibilité du document le 24, pas l’heure de son entrée dans le flux. Impossible de répartir les jours antérieurs entre absence de couverture, indisponibilité et retard du flux. Rien ne démontre treize jours de rejet éditorial.
- [Revolut](https://www.moneyvox.fr/carte-bancaire/actualites/110928/panne-revolut-voici-une-solution-simple-pour-eviter-de-se-retrouver-incapable-de-payer-par-carte). Incident rapporté le 20 octobre. Article le 21 à 13 h 56 UTC. Première découverte dans le rattrapage MoneyVox le 25 à 05 h 55. Première tentative à 18 h 17 min 37, détection 16 secondes après. Environ 12 h 23 dans la file après découverte. Le 403 ultérieur de la page mondiale Revolut le 6 novembre ne prouve pas une panne de source le 20. Aucune preuve que l’incident persistait.
- [BoursoBank](https://www.boursobank-group.com/fr/espace-presse/communiques-de-presse/forte-croissance-et-rentabilite-record-pour-boursobank-au-troisieme-trimestre-2026). Date extraite du 29 septembre à contrôler contre l’en-tête original, absent du relevé. Découverte le 29 octobre à 17 h 08, première tentative à 23 h 14, détection à 23 h 15. Environ six heures de file. Pas de rattrapage déclaré. Le filtre a ensuite classé le document ancien. Résultats commerciaux sans impact client établi, même si la date était inexacte. La reprise sur le nombre de clients a été détectée le jour de sa publication.
- Fortuneo. Article lié à Arkéa le 4 novembre à 15 h 57, découverte et première tentative à 16 h 22 min 16, détection 30 secondes plus tard. Pas de preuve d’incident de collecte sur cette ligne. La prime du 2 novembre a été écartée pour son caractère promotionnel. Le succès ultérieur des pages offres et tarifs ne garantit pas la couverture des incidents.

À tester ensuite hors production, par ordre de priorité. Séparer la file des nouvelles publications des reprises avec une limite par source. Conserver les horodatages du premier succès, de chaque première tentative et le motif d’absence. Comparer les dates de l’en-tête, du flux et du corps sans confondre période économique et publication. Prévoir des sources d’état de service distinctes des communiqués commerciaux et conserver les preuves d’éligibilité France. Aucun collecteur modifié.

## Règles et limites de l’expérience

- Une information bloquée au lot 1 reste silencieuse. Les incidents de validation en attente ne sont pas des corrections client. Une version structurelle ambiguë reste à vérifier.
- Le moteur distingue le fait, la version, l’étape, l’effet et les preuves. Une confirmation primaire peut suivre un article. Un nouveau lien seul ne déclenche rien. Les rapprochements thématiques n’autorisent pas une fusion juridique. Les stades rapportés par des titres restent indicatifs. Un projet ou un vote ne permet jamais d’annoncer une entrée en vigueur.
- Une interruption exige une preuve attribuée, un changement substantiel, un public français, un bénéfice concret et le coût d’une attente. Pour un ETF, exiger en plus une différence documentée. La date de collecte ne prouve jamais la nouveauté. La fenêtre expérimentale se termine à l’échéance explicite dans les 24 heures suivant la preuve ou, pour une annonce d’agrément datée au jour, à la fin de ce jour à Paris. C’est une hypothèse éditoriale à mesurer, pas un délai de validité financière.
- Les documents non structurés sont examinés par règles prudentes, avec des reconnaissances limitées. Les faits détaillés de frais, d’offres et de droit exigent une preuve structurée et une autorité identifiée. Aucun privilège de ce type n’est accordé automatiquement à la presse ou à un nouvel hôte. Aucun adaptateur bancaire général, modèle linguistique ou certification de l’ensemble des textes. Les empreintes identifient les extraits conservés et ne remplacent pas une contre-expertise.
- Sur documents figés, l’agrément français de Revolut du 10 août, lu hypothétiquement à midi à Paris, justifie de distinguer immédiatement agrément et migration. La capture date du 24 octobre. L’horaire est reconstruit et ne compte pas dans l’historique. Bourse Direct lu le jour même donne une veille. BoursoBank Wero reste un projet. Pour Fortuneo, la capture du catalogue est contrôlée par son empreinte et ne sert pas de date de lancement.
- Les exemples PEA et hausse des frais sont fictifs. Les tests traitent aussi la panne en cours puis résolue, le démenti, la correction, la contradiction, les reprises, les doublons multilingues normalisés, les dates, les étapes fiscales et une restauration JSON. Aucun texte de simulation n’est envoyé. Zéro alerte historique ne mesure ni précision ni rappel.

## Protocole proposé sur six semaines, non activé

1. Semaine 1. Figer les règles et démarrer un journal séparé des reçus sur un instantané autorisé. Marquer toute initialisation. Mesurer la couverture par source et la part des dates inconnues.
2. Semaine 2. Mesurer séparément publication → découverte, découverte → première tentative, première tentative → décision. Publier médiane et 90e percentile par source, en excluant les dates au jour des délais horaires. Distinguer erreurs d’accès et files saturées.
3. Semaine 3. Examiner toutes les propositions, les corrections et les doublons. Comparer par occurrence et par étape. Évaluer la nécessité réelle d’interrompre sans montrer la décision du moteur au premier lecteur.
4. Semaine 4. Construire indépendamment une liste datée des événements majeurs à partir des sources primaires et des sujets effectivement publiés. Examiner chaque absence et un échantillon stratifié des archives et vérifications.
5. Semaine 5. Rejouer les indisponibilités, retours de cache, corrections et redémarrages. Séparer corpus de réglage et validation. Geler toute évolution de règle pendant l’évaluation finale.
6. Semaine 6. Comparer les décisions humaines, la proportion d’alertes injustifiées, les doublons, les délais et la part des événements majeurs manqués. Rapporter les dénominateurs et l’incertitude. Si aucune proposition n’existe, la précision est indéterminée.

Décision future soumise à accord explicite. Exiger zéro livraison accidentelle, zéro archive renvoyée, zéro doublon d’une même version, zéro mesure présentée à tort comme applicable, une preuve primaire vérifiable pour chaque proposition et aucun événement majeur manqué sans analyse. Cibles à valider avant l’essai, au moins 90 % de propositions jugées utiles et 90 % des occasions majeures identifiées à temps sur une référence indépendante. En dessous de dix cas évaluables pour chaque indicateur, prolonger l’observation sans susciter artificiellement d’alerte. La surveillance reste arrêtée jusqu’à une nouvelle décision.

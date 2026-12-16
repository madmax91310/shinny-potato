# Essai indépendant AMF et DILA • 73

Prototype hors production, sans import de l’application ni de la branche #1535.
Aucun ordonnanceur installé. Le modèle reste hors de .github/workflows.
Exécuter hors ligne avec `python3 -B -m unittest discover -s scripts/veille73` (Python 3.11+, zone Europe/Paris).
Les deux clones concurrents du test partagent uniquement un dépôt temporaire local.

## Diagnostic intermédiaire du 16 décembre 2026

Base publique 8b55d0e6ddeba6433632049ed94560705448f22a. Comparaison avec #1535
(dd97876b29ca8d568a1e9512967f6b297490641e). #1607 (2c94acb3f69288c65d36f2b22e0008bf77cee3b6)
concerne la Banque de France, hors périmètre.

| Indicateur | Témoin jusqu’à H+66 | Simulation 72 h | Simulation 7 jours |
|---|---:|---:|---:|
| Créneaux exécutés | 10/12 | 10/12 | 28/28 |
| AMF | 9/12 | 10/12 | 28/28 |
| DILA | 2/3 | 2/3 | 7/7 |
| Lectures valides / prévues | 11/15 | 12/15 | 35/35 |

Les 11 requêtes envoyées ont donné une lecture valide. Sur #1535, pilot72.request
refuse un intervalle inférieur à la période diminuée de 60 s. À H+12, environ
5 h 55 min 39 s entre déclenchements. La réservation du créneau précède ce contrôle.
Le test rejoue les décalages arrondis et attend 261 s pour respecter six heures pleines.
Les absences H+48 et H+60 coïncident avec deux erreurs d’accès à l’environnement Cloud.
Aucun diagnostic plus précis de l’infrastructure. Aucune erreur fournisseur imputable
à ces absences. Le simulateur conserve ces trous, suppose des réponses valides
et ne démontre ni disponibilité GitHub ni gain réel. Le scénario hebdomadaire
alterne 350 s de retard et 40 s d’avance, puis rejoue chaque passage.

## Décisions

Dans #1535, bulletins.observe incrémente changed puis saute les thèmes non reconnus.
Ni le profil des particuliers ni les freins à l’investissement des femmes ne passent
theme. pilot72.passage appelle step sans ces candidats, aucune entrée disponible
dans le journal pour report. Le classement n’a donc pas évalué ces deux documents.
Le transport de notifications est indépendant et absent ici.

Rejeu en mémoire des métadonnées récupérables, sans copie des journaux. Référence
reconstituée de 466 titres DILA et 198 AMF, avec les dates originales conservées.
Deux titres AMF sortis du flux sont indisponibles en clair. 663 références admises,
une incohérence en quarantaine (taxe foncière, 22 septembre avant le 7 octobre).
Zéro proposition initiale. La date de la liste noire AMF passe du 8 au 14 décembre
à contenu identique. Aucune nouvelle piste. Un doublon exact injecté séparément
vérifie la déduplication intra-flux. Les deux notices du 15 décembre génèrent deux
pistes conservées séparément, aucune répétition à la relecture.

| Catégorie de lecture | Exemple | Motif |
|---|---|---|
| urgent | Alerte arnaque simulée | Vérifier immédiatement le risque, aucune urgence financière présumée |
| fort potentiel | AMF, activité selon âge et sexe | Comparaison pédagogique des profils |
| pédagogique | AMF, femmes et investissement, ou cas PEA et ETF simulés | Freins ou modalités pratiques à expliquer |
| réserve éditoriale | Retraites, cas simulé | Conséquence pour les épargnants à préciser |
| ignoré | Procuration électorale simulée | Aucun lien identifié |

Les titres, liens, dates, angles et accroches restent dans les fiches privées.
Le champ group est une suggestion de lecture commune par jour, réversible en
ignorant ce champ. Il ne fusionne aucune identité et ne prouve aucune base
statistique commune. Même URL et contenu modifié restent à vérifier.
Les articles antérieurs au départ et la première référence valide restent silencieux.
Pour DILA, l’heure inconnue impose de traiter le jour du départ comme archive.
Aucun texte intégral, aucune statistique extrapolée. Précision et rappel non mesurables
sans annotation indépendante. Le temps écoulé depuis la date affichée ne mesure
ni la disponibilité du flux ni le délai de qualification.

## Recette reproductible

Dans ce dossier, exécuter `python3 -B -m unittest discover`, puis
`python3 -B test_scenarios.py` pour afficher les mesures. Le test de référence
isole la condition de temporisation historique et reproduit les absences.
Le décalage entre les deux déclenchements est 6 h moins 260,441 secondes,
soit environ 4 min 21 s avec les heures arrondies. Une autre heure donne 72,331 s
dans le test. En service, le calcul utilise le dernier départ de requête enregistré.
Aucun changement de l’horloge système. Les deux tests d’intégration de stockage
utilisent Git local et des clones distincts, sans valider le transport GitHub.

| Cas simulé | AMF | DILA | Tentées | Valides | Non tentées | Incertaines |
|---|---:|---:|---:|---:|---:|---:|
| 72 h référence | 9/12 | 2/3 | 11 | 11 | 4 | 0 |
| 72 h corrigé | 10/12 | 2/3 | 12 | 12 | 3 | 0 |
| Semaine nominale, avance de deux minutes ou doubles lancements, séparément | 28/28 | 7/7 | 35 | 35 | 0 | 0 |
| Hors fenêtre ou expiration durant l’attente, séparément | 27/28 | 7/7 | 34 | 34 | 1 | 0 |
| Runner absent à H+48 | 27/28 | 6/7 | 33 | 33 | 2 | 0 |
| 403, 429 ou flux invalide à H+42, séparément | 27/28 | 7/7 | 35 | 34 | 0 | 0 |
| Arrêt pendant l’attente à H+42 | 7/28 | 2/7 | 9 | 9 | 26 | 0 |
| Panne après requête fictive à H+42 | 27/28 | 7/7 | 35 | 34 | 0 | 1 |

Aucun double appel ni transport de notification. Le simulateur voit le départ de
la requête avant la panne. Le registre ne peut en certifier que 34. Une
réservation sans résultat est incertaine, même si la panne a précédé le départ.
L’objectif de pilotage supérieur à 98 % exige **35/35 réellement valides**,
flux inchangés compris. Les dénominateurs restent fixes après arrêt ou panne.

## Procédure future uniquement, après clôture confirmée

Le dépôt applicatif public ne doit recevoir ni état, ni workflow actif, ni secret.
Préférer un seul dépôt privé dédié, sans autre code. Le GITHUB_TOKEN du job a
besoin de contents:write pour lire et écrire dans ce dépôt. Cette permission
s’applique au dépôt entier. Protéger main, interdire les suppressions et mises
à jour non linéaires des branches d’état, sans exception pour le robot.
Le rapport et la seconde recette n’effectuent aucune écriture Git mais héritent
du même droit du job. Aucun droit Issues, Pages, id-token ou administration.
Un dépôt d’état distinct demanderait une identité supplémentaire autorisée sur
ce second dépôt, par exemple une GitHub App limitée à son contenu. Le jeton
standard du dépôt public ne le permet pas. Cela ajouterait une rotation de
secrets, des permissions et des risques de traces publiques. Écarter cette option.

1. Après confirmation séparée, contrôler la confidentialité, les accès, la
   politique Actions et les limites de facturation. Copier les modules Python
   du pilote dans scripts/veille73 du dépôt privé. Réserver les modèles à son
   répertoire .github/workflows, avec extension .yml. Ne jamais activer le mode
   debug. Aucune mise en cache ni artefact. Ne transmettre aucun contenu du témoin.
2. Chaque état initial est un commit racine volontaire dans une **nouvelle**
   branche orpheline state-MODE contenant uniquement state.json. Depuis le
   répertoire des modules, `python3 -B prepare.py MODE T` écrit le JSON sur stdout.
   Le rediriger vers un fichier neuf, hors des logs. T est une seconde Unix UTC
   entière. Ni le chargement ni les exécutions planifiées ne créent de branche.
   Refuser toute réinitialisation. Utiliser uniquement des branches vierges.
3. Définir TEMOIN_CLOS=YES et VEILLE_STOP=NO après vérification. Pour la sonde,
   installer private.yml.example sans planification. Choisir PROBE_START,
   préparer state-probe avec ce T, régler VEILLE_ALLOW=ALLOW-probe et confirmer
   manuellement probe dans la fenêtre. Un seul GET par flux, au moins 10 s entre
   départs, 12 s et 1 Mo maximum par réponse. Aucun suivi de redirection ou
   rattrapage. Vérifier deux succès, origines, dates, XML, droits de réutilisation
   et état distant. Tout échec suspend la décision.
4. Recette fictive distincte avec persistence.yml.example, state-fixture préparée
   avec `fixture 1800000000`, VEILLE_ALLOW=ALLOW-fixture. Déclencher write puis
   verify sur deux runners neufs. Exiger deux succès fictifs et une tête Git
   identique avant et après verify. Aucun accès aux flux dans cette recette.
5. Seulement après nouvelle autorisation, attendre au moins 24 h après la sonde.
   Choisir WEEK_START=T sur une minute UTC entière. Préparer state-week et
   générer le modèle privé via `python3 -B prepare.py template T`. Vérifier
   avec actionlint, remplacer le modèle de sonde. Avec ALLOW-week, confirmer
   manuellement week entre T−5 min et T+30 min, de préférence avant T.
   Un premier commit enregistre ce départ. Les 27 passages suivants sont
   planifiés toutes les 6 h, DILA chaque quatrième passage. Le 28e réveil
   à T+168 h ne fait que le bilan. Si ce réveil manque, utiliser report après
   échéance. Aucune lecture après la fin. Les crons sans année se répètent
   annuellement, retirer le workflow dès clôture et supprimer les autorisations.
6. Arrêt prioritaire par commit de STOP à la racine de la branche d’état, puis
   bloquer VEILLE_STOP et annuler le job si nécessaire. Les variables de job
   seules ne changent pas en cours de route. La tête distante est contrôlée
   après attente et juste avant la requête. Une lecture déjà engagée peut finir.
   En fin de revue, retirer les modèles, variables et branches de test selon la
   politique de conservation approuvée. La suppression d’une branche ne garantit
   pas l’effacement immédiat de son historique.

### Récupération

Sur conflit, ne jamais répéter la lecture. Chaque écriture ajoute un descendant
direct avec contrôle atomique du parent exact. Un rejet laisse la tête concurrente
intacte. Relire dans un clone neuf avec deux commits au minimum. Un état deferred
sans autorisation compte comme manqué après fermeture, reserved comme incertain.
La réservation pose une borne haute de départ de 60 s pour le calcul suivant.
Ne reprendre que les futurs créneaux avec un état cohérent. Si la branche manque,
si le parent est incohérent ou si la continuité est douteuse, bloquer les jobs,
conserver les références Git restantes et inspecter les commits en lecture seule.
Ne pas restaurer un ancien compteur ou forcer une réécriture. Si les réservations
ne peuvent pas être prouvées, abandonner la série. Prévoir une nouvelle décision
et un nouvel état indépendant après les intervalles minimaux. La protection des
branches reste indispensable contre une suppression ou un retour forcé côté serveur.

### Ressources et limites, estimation au 16 décembre 2026

[Facturation](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[limites](https://docs.github.com/en/actions/reference/limits),
[jeton](https://docs.github.com/en/actions/concepts/security/github_token),
[planification](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
Un cron GitHub peut être retardé ou omis. Standard Linux à 0,006 USD/min selon
la documentation consultée. Coût non confirmé. Solde, droits privés et plafonds
inaccessibles. Exiger un plafond empêchant toute dépense et contrôler le solde
partagé mensuel avant tout départ.

| Hypothèse | 7 jours | 182 jours théoriques, sans autorisation |
|---|---:|---:|
| Lectures AMF + DILA | 28 + 7 | 728 + 182 |
| Jobs avec bilan unique | 29 | 729 |
| 2 min/job sans attente supplémentaire | 58 min | 1 458 min |
| Plafond configuré 39 min/job | 1 131 min | 28 431 min |
| Corps téléchargés maximum | 35 Mo | 910 Mo |
| Commits hors initialisation, au plus | 106 | 2 731 |
| Somme maximale des versions à 2 Mo, avant compression Git | 212 Mo | 5 462 Mo |

Ajouter une fois la sonde et deux recettes, 3 jobs, 2 GET et 45 minutes maximum.
Les attentes sur runner sont facturables. Cinq minutes d’attente moyenne par
passage ajouteraient 140 ou 3 640 minutes aux scénarios à 2 min. Le plafond
inclut les attentes mais exclut les relances manuelles. Les volumes sont des
bornes de snapshots, pas une mesure du stockage Git. Une version trop grosse
bloque la sauvegarde et laisse la réservation incertaine. Aucun cache ou artefact
Actions. Les opérations Git HTTPS ne sont pas des appels REST du pilote.
La limite documentée de 1 000 requêtes API par heure et dépôt pour le jeton
standard ne garantit pas la disponibilité Git. Revoir rétention et coût avant
toute autre durée. Aucun lancement distant réalisé.

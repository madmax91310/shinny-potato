# Essai indépendant AMF et DILA • 73

Prototype hors production, sans import de l’application ni de la branche #1535.
Aucun ordonnanceur installé. Le modèle reste hors de .github/workflows.
Exécuter hors ligne avec `python3 -B scripts/veille73/test_pilot.py` (Python 3.11+, zone Europe/Paris).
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

## Protocole proposé après clôture, sous décision distincte

1. Vérifier la clôture du témoin et son bilan. Ne jamais copier son état.
   Utiliser un dépôt GitHub **privé dédié**, sans autre workflow, main protégée,
   accès limité. Copier uniquement les deux modules et le modèle revu dans ce dépôt.
   Le dépôt applicatif public et ses workflows de publication ne conviennent pas
   à la conservation de pistes privées. Aucune permission Issues, Pages ou déploiement.
   contents:write est nécessaire aux commits sur la branche d’état uniquement.
   Restreindre main par règles GitHub, sans exception pour le robot.
2. Préparer hors ligne un état neuf dans une branche orpheline state-probe, puis
   séparément state-week. Seul fichier requis à la racine, state.json contenant
   le JSON de `dict(initial(T, 7), mode=M)` avec T seconde Unix UTC entière
   et M probe ou week. Une branche manquante ou corrompue doit bloquer le lancement.
   Ne jamais réinitialiser une semaine en cours, réécrire l’historique ou restaurer
   un ancien compteur. Après panne, repartir de la dernière tête distante validée.
3. Définir PROBE_START et WEEK_START séparément. VEILLE_STOP doit valoir NO
   et VEILLE_ALLOW doit correspondre exactement à ALLOW-probe ou ALLOW-week.
   Commencer uniquement par une exécution manuelle probe après clôture, créneau
   initial de 30 min, deux GET maximum. Valider HTTP, XML, dates, canal,
   autorisations de réutilisation et état distant avant décision sur la semaine.
   Aucun suivi de redirection, aucune relance 403/429. Attendre au minimum 24 h
   depuis la dernière requête du test avant la semaine, sans chevauchement.
   Le format XML réel et les en-têtes doivent encore être confirmés sur runner.
4. Si autorisé ensuite, aligner le cron UTC sur T et retirer la planification
   à la fin. AMF toutes les six heures, DILA toutes les 24 h, départ inclus,
   fin exclue. Bilan manuel week à T+168 h ou plus tard sans collecte. Pour arrêter,
   committer STOP à la racine de la branche d’état et désactiver le workflow.
   Une requête déjà en vol peut se terminer. Conserver les réservations.
5. Le rapport Actions donne uniquement des compteurs et les absences par heure UTC.
   Une lecture valide inclut un flux inchangé. Une réservation sans résultat
   n’est jamais un succès. Objectif de pilotage strictement supérieur à 98 %,
   donc 35/35, avec 28/28 AMF et 7/7 DILA. Échantillon insuffisant pour garantir
   une disponibilité à long terme. Vérifier aussi les retards, les incidents et
   les fiches par revue indépendante. Supprimer les données privées à l’issue
   de la revue selon la politique de conservation retenue.

Le calendrier attendu révèle les absences au passage suivant ou au bilan.
Un déclenchement jusqu’à cinq minutes en avance attend l’ouverture. Aucun
rattrapage hors fenêtre. Le registre conserve déclenchement, admissibilité,
autorisation et résultat, avec une seule réservation par source et créneau.
Le commit distant précède l’accès. La mise à jour exige le parent exact et son
descendant direct. En cas de conflit, abandon. Si la réservation reste seule,
on retient une borne prudente de 60 s pour le départ de la requête.
Les réponses invalides laissent la dernière référence intacte.

Les planifications GitHub peuvent être retardées ou omises. Pour 28 passages
hebdomadaires, une sonde et un bilan, plafond configuré de 30 × 39 = 1 170
minutes de jobs hors relances, généralement bien moins. Contrôler le solde de
minutes Linux privées et interdire la facturation avant activation. Vérifier les
droits du jeton et la persistance sur clones propres. Aucun test distant exécuté.

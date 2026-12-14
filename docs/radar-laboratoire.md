# Radar local · lots 3 à 5

Pour la chaîne intégrée et les conditions actualisées, lire [la recette et le plan de mesure](radar-evaluation.md). La sélection locale accepte désormais un export de rejeu en plus de la démo.

Le producteur reste interdit. Ce brouillon n’ajoute aucun workflow. Les contrôles de sources du 13 décembre 2026 sont des lectures ponctuelles. Les adaptateurs prennent du texte en mémoire et ne disposent d’aucun client réseau. Les écrans, entrées et points de reprise sont expérimentaux. La sélection ne part ni sur X ni vers GitHub.

## Ce que les retards permettent de conclure

Les heures suivantes sont en UTC. Les mentions entre guillemets décrivent la lecture du signal au moment de la détection. Aucune des quatre histoires n’aurait occupé la sélection principale à cette date avec ces seules preuves.

| Dossier | Lecture historique | Apport possible du laboratoire |
|---|---|---|
| [Bourse Direct](https://groupe.boursedirect.fr/actualites/actualites/pret-de-titres-bourse-direct-etend-son-service-aux-pea-20261012) | « Archive · Prêt de titres étendu aux PEA · Rattrapage initial. » Publication le 12/10 à 09 h, découverte le 25 à 05:55:01, signal à 05:55:21. | La page et le RSS concordent aujourd’hui. Sur découverte fraîche, « Bourse Direct étend le prêt de titres aux PEA, PEA-PME et PEA Jeunes. Que risquez-vous en prêtant vos titres ? » L’heure d’apparition dans le flux reste inconnue. La pagination ne démontre aucun gain de 13 jours. |
| [Revolut](https://www.moneyvox.fr/carte-bancaire/actualites/110928/panne-revolut-voici-une-solution-simple-pour-eviter-de-se-retrouver-incapable-de-payer-par-carte) | « Archive · Paiements par carte perturbés selon la presse · Situation actuelle inconnue. » Incident rapporté le 20/10, article le 21 à 13:56:47, découverte le 25 à 05:55:01, premier essai à 18:17:38, signal à 18:17:53. | La priorité agit sur les 12 h 23 d’attente, sans réparer les quatre jours calendaires de retard. Le statut consulté montre un incident carte incluant FR identifié le 28/10 à 15:12:05 et résolu. Ni le début ni le rétablissement exacts ne sont fournis. Ne pas le rattacher au 20. |
| [BoursoBank](https://www.boursobank-group.com/fr/espace-presse/communiques-de-presse/forte-croissance-et-rentabilite-record-pour-boursobank-au-troisieme-trimestre-2026) | « Archive · Résultats trimestriels · Document classé ancien. » Découverte le 29/10 à 17:08:57, premier essai à 23:14:43, signal à 23:15. | L’attente précède l’extraction. Sans date de liste prouvée, la file historique ne réserve pas de place récente. Charge exacte inconnue. L’en-tête public indique le 29 octobre, le signal le 29 septembre. Conserver le conflit et une date inconnue. Le chiffre de clientèle ne change aucun droit. |
| [Arkéa et Fortuneo](https://www.moneyvox.fr/banque-en-ligne/actualites/111114/credit-mutuel-arkea-ce-que-on-sait-sur-attaque-qui-a-touche-la-banque-en-ligne-fortuneo) | « À vérifier · Incident signalé chez Arkéa · Périmètre Fortuneo non confirmé. » Article le 04/11 à 15:57:09, découverte et essai à 16:22:16, signal à 16:22:46. Autre titre à 18:09:51. | Même article 111114, deux titres. Regrouper les preuves par document, garder les versions de périmètre et de conséquence. Rechercher un avis client avant toute consigne. |

## Registre complémentaire

Les 40 sources de publications du relevé final incluent déjà les tarifs, la presse, l’AMF, la Banque de France, l’Insee, la DREES et plusieurs émetteurs. État de fin de période, six erreurs et une couverture partielle. Aucune date de succès n’est substituée à une date de publication. Les lectures suivantes ont répondu HTTP 200 le 13/12. Cadences hypothétiques, à valider contre les conditions de chaque fournisseur avant toute tâche. Respecter les restrictions, les caches et Retry-After.

| URL vérifiée | Public et fait | Lecture et preuve | Intervalle cible et recoupements |
|---|---|---|---|
| https://groupe.boursedirect.fr/feed et https://groupe.boursedirect.fr/feed?paged=2 | Clients français, accès aux services | RSS pubDate, 10 + 10 liens distincts, article datePublished | 60 min pour la tête. Page 2 en reprise si aucune URL connue, sinon inutile. Vérifier la [page d’accueil](https://groupe.boursedirect.fr/) et la presse. Au-delà, couverture partielle. |
| https://www.revolut.com/fr-FR/system-status/ | Clients France, incidents par service | JSON public de la page, affectedCountries FR, identifiedAt, RESOLVED. Autres statuts à vérifier. | 30 min seulement après autorisation. Recouper avec le service et la presse. Une identification ne date pas la publication. |
| https://www.revolut.com/fr-FR/news/ | Clients français, ouvertures et agréments | Liens locaux puis datePublished de l’article. [Agrément](https://www.revolut.com/fr-FR/news/revolut_receives_french_banking_licence/) au 10/08 à 08 h | 60 min. Même annonce possible sur page mondiale et dans la presse. Exiger une portée française explicite. |
| https://www.ecb.europa.eu/rss/press.html | Emprunteurs et épargnants français, décisions de taux | RSS pubDate, 15 items lors du contrôle | 4 h, 60 min les jours de décision. Recouper Banque de France. Discours et entretiens exclus sans conséquence prouvée. |

Le flux AMF existant https://www.amf-france.org/fr/flux-rss/display/28 répond mais son premier item est daté du 22/10. Ne pas déduire une couverture complète. https://drees.solidarites-sante.gouv.fr/ et https://www.banque-france.fr/fr/actualites répondent sans démontrer l’extraction des documents. Priorités suivantes hors activation : contrôler la profondeur des avis aux porteurs Amundi et WisdomTree, les registres ACPR, les brochures BNP et BPCE, les dates de l’Insee et des administrations françaises. Ne pas ajouter de flux spéculatif ni réintroduire les débats parlementaires exclus.

La file expérimentale limite à 500 les documents en attente, 12 extractions par tour, 3 en reprise et une par hôte. Un créneau sur trois revient en priorité au fond de file. Réinjecter les refus sans avancer le curseur. Utiliser une révision sémantique pour une même URL et conserver les preuves brutes hors dépôt. La simulation de 60 documents sur 12 hôtes avec six places toutes les 15 minutes compare FIFO et priorité, pas deux exécutions réelles. En minutes, médiane / p95 / maximum des 12 sensibles, 120 / 135 / 135 puis 15 / 30 / 30. Pour les 48 autres, 45 / 105 / 105 puis 75 / 135 / 135. Les données réelles disponibles ne permettent pas de mesurer un après en production.

## Sélection et recette

Avec les dépendances du dépôt installées, exécuter depuis la racine dans un environnement sans identifiant de livraison.

```sh
node scripts/radar-lab/discovery.test.mjs
node scripts/radar-lab/simulation.test.mjs
node scripts/test-radar-safety.mjs
node scripts/radar-lab/browser.mjs /tmp/galerie.html
npm run dev -- --host 127.0.0.1
```

Ouvrir /shinny-potato/radar-editorial?simulation=locale sur le port Vite affiché. Aperçu réservé au développement. Les quatre exemples sont fictifs, les URL .invalid ne constituent aucune source. preview.mjs produit le JSON de démonstration via le lot 2, comparé en test. Les actions utilisent uniquement radar-local-v1. Vider cette seule clé efface les essais. L’écran ne se synchronise pas avec les données privées de simulation.

Une majeure requiert la décision théorique du lot 2 encore à temps. L’idée du jour peut venir d’une veille confirmée avec angle, nouveauté et justification du jour indépendants de l’urgence. Les champs éditoriaux doivent être documentés par l’adaptateur. Aucun chiffre n’est calculé par l’écran. Le tri privilégie ensuite portée et conséquence. Cinq cartes avant expansion. Un démenti documenté remplace le dossier et une nouvelle occurrence contractuelle doit être datée. Les rumeurs, projets et incidents résolus restent silencieux.

## Six semaines sans livraison

1. Sur une machine isolée, réserver un dossier privé hors dépôt. Le programme ne fait qu’un passage, refuse GitHub Actions et ne programme rien. Exemple synthétique uniquement.

```sh
lab=$(mktemp -d)
echo '{"kind":"synthetic","command":"continue","now":"2026-10-12T08:30:00Z","health":{"exemple":true},"claims":[]}' > "$lab/entree.json"
node scripts/radar-lab/local.mjs "$lab" "$lab/entree.json"
```

2. Chaque passage fournit une horloge ISO, toutes les sources attendues dans health (false pour une panne ou une absence), et les faits du lot 2 avec preuve, empreinte SHA-256, source, discovered, queued, started, finished et effective. Null si inconnu. Ne jamais fabriquer une signature, une portée ou une date. L’empreinte assure l’intégrité du texte, pas l’autorité du site. Contrôler manuellement la provenance avant admission. Séparer synthetic, historical et future. Les observations futures nécessitent une autorisation distincte et des adaptateurs qualifiés. Aucun accès automatique au Web.
3. Interrompre avec Ctrl-C. Le dernier checkpoint complet est conservé. Après vérification que plus aucun processus n’écrit, retirer uniquement le répertoire vide writing éventuellement laissé par une interruption. Passer command à stop pour figer, puis reprendre explicitement par continue dans le même dossier. Le 43e jour civil de Paris refuse tout traitement. Aucun envoi, même à la fin.
4. Chaque semaine, avant consultation des sorties, relever les faits officiels et les non-événements sur les sites témoins dans references au format de references.json. Les délais de deux heures sont des objectifs de test. Vérifier les faits absents même si la source n’est jamais entrée dans la file. Puis fournir reviews par clé de version avec retained, urgent et relevant booléens. Compter une absence de jugement comme inconnue. Contrôler les délais par source, les versions contestées et les causes (source manquante, retard, extraction, preuve, interprétation ou choix éditorial). Prévoir 20 à 30 minutes par semaine.
5. Pour envisager une étape supplémentaire, exiger au moins 40 jours complets sur 42, 98 % de contrôles source réussis, aucune livraison ni réapparition indue, revue de toutes les propositions, au moins 9 majeures sur 10 justifiées et 9 faits majeurs témoins sur 10 repérés en deux heures. Moins de dix cas dans un des deux sens laisse la performance incertaine. Sans fait majeur, capacité non démontrée. Tolérer deux journées incomplètes permet un incident ponctuel sans accepter une semaine aveugle. Aucun seuil ne déclenche une activation.

Coût actuel de la simulation planifiée nul. À titre de dimensionnement, un futur passage toutes les heures pendant 42 jours ferait 1 008 passages, soit environ 1 008 à 2 016 minutes si chacun consomme une à deux minutes facturées. Doubler pour une demi-heure, hors reprises et CI. Mesurer un pilote avant de choisir une cadence. Les horaires GitHub ne sont pas garantis.

Retour arrière avant fusion en fermant le brouillon. Après intégration éventuelle, inverser les commits du laboratoire du plus récent au plus ancien et conserver les dossiers privés. Aucun changement de schéma de production.

# Comparatif courtiers — texte pour X

Le générateur et la copie utilisent la même décision de publication dans duelText.js. Le premier courtier est repéré en vert et le second en bleu. Le texte édité est remplacé au changement de duel. L’historique reste dans DUELS. Le bouton PNG reste disponible indépendamment du statut éditorial, y compris pour un brouillon. Les anciennes simulations sont hors parcours.

## Portée et renouvellement

Le registre partagé `src/data/automated-broker-tariffs.json` est lu via `BROKER_TARIFFS`. La comparaison utilise les observations officielles directement. Les fiches historiques ou les recoupements manuels d’autres vues ne renouvellent aucun tarif ici.

| Périmètre | Contrôles indispensables à la copie | Rubriques conditionnelles |
| --- | --- | --- |
| Tous | Grille de l’offre, accès PEA, plafond AMF et condition d’exécution | PEA-PME, Jeune, IFU, frais de change et garde quand établis |
| Fortuneo Starter | Premier ordre mensuel, seuil inclus, taux au-delà | US minimum et courtier étranger, change J+1, tenue de compte |
| Saxo Classic | Taux et minimum avant plafond | US en USD, exception non-coté, PEPS hors PEA, achats entiers et vente payante |
| BoursoBank Découverte | Montant fixe, seuil, taux et minimums d’achat par enveloppe | US, achat minimal, change en points à J+1 |
| CA IDF Invest Store Intégral | Tranches PEA, abonnement annuel, activité et dispense par âge | Exonération de garde de la formule |
| XTB France | OMI, cumul mensuel, minimum exclu sur PEA, inactivité et ses exceptions | Garde sur valeur moyenne, change, état des plans PEA |
| IBKR Fixe SmartRouting | France, taux et minimum de la colonne Fixe | US par action, plafond, taxes, change auto/manuel, IFU PEA, fractions et récurrence |
| Trade Republic France | Ordre ponctuel et Direct Price avec frais de place | IFU après migration, garde CTO, copropriété, plans ETF PEA |
| Bourse Direct | Euronext, tranches, deux colonnes, plafond des petits ordres | Plans sur sélection, IFU et enveloppes |

Les montants des grilles viennent de `values`, les frais annexes de `fields` et les services de `profile`. Les preuves complémentaires sont dans `duel`. Chaque règle de `scripts/broker_tariff_duels.py` donne le marché, les conditions, la valeur et les limites exactes des passages relus. Le registre conserve l’URL finale, la date d’effet connue, le jour de contrôle UTC, l’empreinte du texte extrait et celle des passages normalisés. Le plafond est un fait réglementaire commun. Une modification de cette règle concerne tous les PEA. Le périmètre hors promotions et taxes, les introductions, pastilles et questions relèvent de la rédaction. La déclaration d’affiliation XTB relève de l’auteur et doit être corrigée si sa situation change.

### Cycle de contrôle

1. Chaque jour à 08 h 45 UTC et à la fusion des changements du collecteur, `update-regulatory-data.yml` lance le collecteur. Le téléchargeur tente au plus trois fois une requête en erreur transitoire. Aucun renouvellement au build. Pour reproduire sans écriture dans le registre, lancer `python scripts/collect_broker_tariffs.py --output /tmp/broker-observation.json`.
2. Les documents téléchargés sont partagés pendant une exécution. Une grille doit être qualifiée avant les clauses qui en dépendent. Les passages sont réextraits même si la brochure semble inchangée. Seuls les passages uniques qui correspondent à la référence relue valident les valeurs attendues. Une simple réponse HTTP, une date récente sur un autre champ ou un extrait manquant ne suffisent jamais.
3. En cas d’échec, consulter les annotations de la tâche brokers, `observations.duelFailures`, `sourceResolution` et le rapport des tweets dans l’artefact regulatory-observations. Une alerte signale les contrôles âgés de cinq jours ou plus. Une contradiction qualifiée suspend la clause immédiatement et garde la preuve précédente pour diagnostic. Une indisponibilité réseau laisse courir le délai initial. Réessai le lendemain ou via le déclenchement manuel du même workflow. En cas de changement, relire la section et ses notes, vérifier le marché et l’offre, adapter règle, empreinte, libellé et tests puis relancer la collecte. Ne jamais modifier checkedAt à la main.
4. Le workflow applique les observations, exécute les contrôles des consommateurs et le build, puis sur master enregistre les données validées et appelle la publication Pages. Vérifier le commit de données, la version publiée et les statuts à l’écran. Un échec partiel peut déclencher une alerte après publication.
5. Contrôle du 13 décembre 2026 valable jusqu’au 20 inclus, expiration le 21 à minuit à Paris, selon le jour du dernier succès de chaque preuve. Une donnée essentielle périmée bloque même un texte édité. Les rubriques secondaires exigent deux observations comparables, sauf pour les minimums d’achat, les offres ETF et la garde ou l’inactivité. Ces conditions restent rattachées au seul établissement documenté. Le change est requis pour comparer les tarifs US. Les dates et preuves de l’image restent indépendantes.

Les ordres sur actions françaises sont présentés sur PEA. Le CTO et les places supplémentaires ne figurent que dans le périmètre des barèmes concernés. Le plafond PEA reste dans cette rubrique. Pour les États-Unis, seules les formules dotées d’une clause contrôlée sont rendues. Le change en points de cours ne devient pas un pourcentage.

Les offres Amundi utilisent les bornes de validité de chaque campagne. Le seuil promotionnel de Fortuneo ne fixe aucun minimum d’achat général. Le minimum ETF de BoursoBank provient de minimumOrder, séparément des actions. Le Plan d’Épargne porte sur des fonds. Une absence de confirmation documentaire chez Fortuneo ne prouve pas l’impossibilité de programmer un achat. Les tarifs de transfert sortant sont distincts des remboursements à l’entrée.

L’aperçu et le bouton de copie utilisent le même texte brut, y compris après modification. Les dates de contrôle et les alertes restent internes. La question suit directement l’IFU quand celui-ci est établi des deux côtés.

## Pièces complémentaires consultées le 13 décembre

- [Fortuneo, Arkéa Direct Bank](https://www.fortuneo.fr/files/tarifs_fortuneo.pdf), effet au 06/08/2026, p. 10 et 13. Starter, premier ordre du mois inclus jusqu’à 500 €, colonne Starter du tableau US et taux J+1. Les ordres intelligents ne certifient pas un plan ETF.
- [Saxo France](https://www.home.saxo/-/media/documents/regional/fr-fr/manuals/brochure-tarifaire-generale-2026.pdf?revision=2996f32d-c87a-4efc-9596-658f98c61848), 05/05/2026, p. 3, 5, 6, 16. Classic sur les deux marchés. [PEPS](https://www.help.saxo/hc/fr-fr/articles/7392487859357-Le-Plan-Epargne-Programm%C3%A9-de-Saxo), sélection mensuelle, parts entières, hors PEA.
- [BoursoBank](https://www.boursobank.com/content/brochure_tarifaire/boursorama_bt.pdf), 18/11/2026, p. 35, 37, 47–48. Découverte hors BoursoMarkets, achats minimaux PEA et CTO, US et change.
- [Crédit Agricole Île-de-France](https://ca-paris.credit-agricole.fr/Reglementaire/Tarifs/2026/CADIF_tarif2026_PART/conditions_tarifaires_particuliers_caidf_04_2026.pdf), 01/04/2026, p. 27–29. Invest Store Intégral, colonne PEA, activité annuelle, âge et exonération de garde. Frais additionnels étrangers incomplets.
- [XTB France](https://xas-new-cdn.xtb.com/file/0104/60/9eed09f6-8ad0-4895-bb8f-93dc9d02029f/table-des-frais-et-commissions-052026.pdf), 30/09/2026, p. 1–2, 4 et 6. Titres au comptant, quota global, exemption du minimum sur PEA, inactivité et garde. Affiliation rappelée dans les sept textes concernés.
- Interactive Brokers, clientèle française en direct. [France, Fixed SmartRouting](https://www.interactivebrokers.ie/en/pricing/commissions-stocks.php), [US Fixed et plafond](https://www.interactivebrokers.ie/en/pricing/commissions-stocks.php?re=amer), [fractions](https://www.interactivebrokers.ie/en/trading/fractional-trading.php) et [PEA, IFU](https://www.interactivebrokers.ie/fr/accounts/plan-depargne-en-action-accounts.php). Pages sans date d’effet retenue.
- [Trade Republic France](https://assets.traderepublic.com/assets/files/CA_FR-en-fr.pdf), contrat p. 63, section X sur les fractions en copropriété. [Garde CTO](https://support.traderepublic.com/fr-fr/719-How-expensive-is-it-to-open-a-securities-account?web_view=true) distincte du PEA. IFU après migration française. Direct Price et règlement externe ont chacun leur observation.
- [Bourse Direct](https://www.boursedirect.fr/pdf/tarifs_bd.pdf), barème du 06/01/2026 p. 2, contrôle du 29/11. Brochure, page tarifaire et variantes officielles testées le 13/12 en erreur 503. Le communiqué du groupe sur les plans ne valide pas les ordres ponctuels. Le 13/12, réponses 503 locales sur [tarifs](https://www.boursedirect.fr/fr/bourse/tarifs), [catalogue](https://www.boursedirect.fr/fr/formulaires-en-ligne), PDF .fr, [PDF .com](https://www.boursedirect.com/pdf/tarifs_bd.pdf) et [conditions générales](https://www.boursedirect.fr/pdf/CGBDMARS24.pdf), puis 404 sur les PDF lors des collectes locales. Le catalogue est prioritaire. En cas d’indisponibilité, le collecteur essaie la dernière URL officielle, le PDF .fr puis son équivalent .com. Si le catalogue désigne une nouvelle brochure inaccessible, aucun retour à une grille antérieure. [Actions](https://github.com/madmax91310/shinny-potato/actions/runs/49125660564) a récupéré et qualifié les huit grilles après correction du repérage des cinq paliers. Le minimum d’achat PEA est ajouté uniquement si la note distingue explicitement les comptes ordinaires et le PEA. Les sept textes restent bloqués jusqu’à publication de la grille contrôlée.
- [AMF, exécution intégralement dématérialisée](https://www.amf-france.org/fr/le-mediateur/journal-de-bord-du-mediateur/dossiers-du-mois/plafonnement-des-frais-de-transaction-sur-un-pea-le-canal-de-transmission-dun-ordre-ne-suffit-pas). Plafond de 0,5 % pour les actions cotées à Paris retenues sur PEA. Aucun plafond PEA appliqué au CTO.

## Recette

Exécuter `python -m unittest discover -s scripts -p "test_broker_tariff*.py"`, puis npm run audit:broker-evidence, puis node scripts/test-broker-duels.mjs, node scripts/test-broker-automation.mjs, node scripts/test-broker-tweet-data.mjs, node scripts/test-regulatory-consumers.mjs, npm run build et node scripts/playwright-tools.mjs --broker.

Les 28 paires ont été contrôlées dans les deux ordres par test unitaire. Sous Chromium 160.0.8195.19 à 390 et 1 366 px, 21 copies conformes et 7 blocages sur chaque largeur. Les 28 PNG de 1 600 × 900 ont les mêmes empreintes SHA-256 que ceux de l’audit sur d4e349a9967a9c87ae796546757877344fbb2e8d. Le dernier déploiement Pages réussi identifié avant intervention est d29fe1bdcfdb610098ad96a8b5e2cab3407d31ae. Le comparateur, les logos et le module de téléchargement sont identiques entre ces deux bases.

## Collecte complémentaire et matrice X (16 décembre 2026)

Le registre consommé par l’application est produit par `collect_broker_tariffs.py --apply`. Le workflow `update-regulatory-data.yml` lance la collecte tous les jours à 08 h 45 UTC (09 h 45 à Paris en hiver, 10 h 45 en été), à la fusion des changements du collecteur sur master et sur demande. Les horaires GitHub sont indicatifs. La PR applique les résultats dans son checkout éphémère. Le commit des données et la publication Pages sont réservés à master. Les artefacts de chaque passage restent accessibles 35 jours.

Pour rejouer dans un checkout isolé, avec Poppler et les dépendances Python et Node du workflow, depuis la racine :

```sh
python3 -m unittest discover -s scripts -p 'test_broker_tariff*.py'
python3 scripts/collect_broker_tariffs.py --output /tmp/broker-observation.json
node scripts/broker-matrix.mjs /tmp/broker-observation.json /tmp/broker-matrix.json
node scripts/test-broker-pipeline.mjs
node scripts/test-broker-duels.mjs
npm run audit:broker-evidence
npm run build
node scripts/playwright-tools.mjs --broker
```

La commande sans `--apply` est une observation. Pour tester dans le navigateur les données de ce passage, ajouter `--apply` à la commande Python avant le build, uniquement dans le checkout isolé. Le code de sortie 1 du collecteur peut accompagner des résultats partiels. Examiner les erreurs même si le build passe. Sur la branche par défaut, relancer le workflow depuis Actions après avoir vérifié le dernier artefact. Ce déclenchement relance également le volet fiscal.

`broker-matrix.json` est distinct des 88 cellules historiques de la carte. Pour chaque rubrique X, `details` référence les enregistrements de `proofs` et garde les sous-champs sans source. Le numérateur compte les faits étayés et les cas justifiés sans objet sur PEA. Un statut négatif n’est pas une donnée manquante. Les incidents se superposent à l’état de la dernière preuve. Les tableaux ne donnent ni score ni classement. La couverture d’une rubrique ne certifie pas les autres produits d’un établissement. Les 56 textes, les blocages et les absences de données sont dans `duels`. Le résumé GitHub et les avertissements par source signalent les reprises. À partir du cinquième jour, contrôler la source avant la fin du septième jour inclus. Les échéances des campagnes restent indépendantes, selon le jour civil à Paris.

Les clauses supplémentaires de `broker_tariff_facts.py` utilisent les mêmes téléchargements que les grilles, sauf pages produit indépendantes. Les colonnes de Fortuneo et la concordance entre sa fiche Starter et la brochure sont contrôlées. La liste Amundi est relue séparément. Le montant indiqué sur la page générale du CTO n’établit aucun minimum spécifique aux ETF sur Euronext. Les frais du Plan d’Épargne sont rapprochés entre la FAQ et la page du produit, sans les ajouter au coût d’un ETF détenu en direct. Les DIC individuels ne sont pas collectés. Le document XTB retenu porte sur sa propre offre en France. Le plafond légal du PEA Jeune ne vaut pas preuve de commercialisation. Pour Bourse Direct, la règle Service-Public concerne uniquement les espèces du PEA. Le CTO reste une recherche indépendante. Une erreur de téléchargement ne renouvelle aucune preuve.

En cas d’alerte, distinguer la panne de transport, la disparition d’une clause et la contradiction. Lire le passage et ses notes dans le document en vigueur, comparer la date d’effet, le territoire, la formule et les colonnes. Pour une évolution structurelle, ajouter un extrait daté, une variante contradictoire et adapter la règle après relecture. Ne pas modifier les dates ou les empreintes pour lever une alerte. Après reprise, vérifier la nouvelle preuve dans l’artefact, le SHA de données et la version réellement publiée. Les clauses complémentaires suspendues ne sont plus rendues. Les clauses historiquement verrouillées par empreinte restent soumises à relecture en cas de changement.

## Contrôle des 56 sens

La rubrique « Contrôle du texte » indique les titres effectivement rendus et les côtés manquants. Les preuves peuvent avoir des périmètres différents, indiqués dans le texte. Une absence d’information ne produit jamais une croix. Une section autonome demeure visible si elle ne concerne qu’un établissement. Les 11 entrées de `coverage` portent le titre, les absences et leurs motifs. `displayed` compte les titres présents, `bilateral` ceux renseignés des deux côtés. Un texte copiable peut rester partiel. Les 704 sous-champs documentaires sont dénombrés indépendamment des titres.

Les entrées de `scripts/broker_tariff_clauses.json` sont des extraits de publications du 16 décembre 2026. La collecte vérifie à nouveau chaque extrait et son nombre d’occurrences, le document parent et ses dates si applicables. Une formulation différente impose une relecture. Le champ `covers` ne peut référencer que des sous-champs de l’inventaire existant. Les conditions de versement et les ordres manuels restent distincts de la programmation automatique. Le programme de remboursement NTF ne démontre pas l’éligibilité d’un compte ou d’un ISIN particulier.

Pour rejouer la référence historique, lancer `node scripts/test-broker-duels.mjs`. La projection de l’artefact 17001340270 conserve les observations utilisées avec un seul exemple d’ISIN pour le contrôle de liste non vide. La liste complète est testée séparément. La recette `node scripts/playwright-tools.mjs --broker` après compilation couvre les 56 sens à 390 et 1 366 px, avant et après édition. Le test d’expiration avance seulement l’horloge de la page.

Les requêtes conditionnelles utilisent en mémoire jusqu’à 16 réponses publiques de 2 Mo maximum, avec ETag ou Last-Modified, limitées au processus et au jour de collecte. Un nouveau runner repart sans cache. Une réponse 304 de la même URL impose de repasser les contrôles de contenu. Une panne ne permet aucune prolongation.

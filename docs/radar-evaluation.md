# Plan figé avant comparaison · 13 décembre 2026

Réglage uniquement sur les quatre dossiers connus, les documents de démonstration et les tests synthétiques. Réserver les décisions monétaires BCE 2024–2026 et des avis officiels de BoursoBank et de la Banque de France distincts de ces dossiers à une comparaison rétrospective. Sélection thématique raisonnée, sans valeur d’échantillon aléatoire. Aucun titre attendu, lien cible ou verdict fourni au détecteur. Les listes ne sont pas des instantanés au jour de publication. Les pages isolées servent seulement à évaluer la qualification, jamais la vitesse ou la découverte.

- Majeure en deux heures pour une modification effective des taux directeurs de la zone euro, une modification officielle des livrets réglementés, une ouverture effective du PEA à un usage nouveau grand public ou la suppression générale de frais bancaires. Un incident actif confirmé en France touchant les paiements a une fenêtre de trente minutes. Les annonces concernant un autre marché, promotions, titres réédités et revalorisations techniques ne justifient aucune interruption.
- Idée du jour pour les accès spécialisés et les offres limitées, à exploiter avant minuit à Paris. Maintien de taux sans changement en veille. Correction matérielle documentée distincte de la version initiale. Un jour sans heure permet une qualification de fond, aucun délai en minutes.
- Rapprocher par institution, produit ou décision, date économique ou occurrence documentée, nature et sens du changement. Une ligne par fait, plusieurs preuves possibles. Toute évaluation après modification des règles exige un nouveau lot réservé.
- Rappel de qualification sur majeures documentées fournies au classifieur. Rappel bout en bout sur majeures indépendantes dans une fenêtre de couverture observée, y compris les absentes. Rappel dans le délai sur celles dont publication et fenêtre sont horodatées. Précision sur majeures proposées et effectivement arbitrées, avec examen séparé des hors-corpus. Un dénominateur nul donne une mesure indisponible.

## Reproduction du laboratoire

Depuis la racine du dépôt avec les dépendances installées et Node 22. Utiliser un dossier privé neuf hors dépôt. Les deux commandes intégrées ne consultent aucun serveur. Le serveur de recette Chromium écoute uniquement sur 127.0.0.1. Les tests navigateur acceptent PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH pour un Chromium installé localement.

```sh
lab=$(mktemp -d)
node scripts/radar-lab/integrated.mjs "$lab" replay
node scripts/radar-lab/integrated.mjs "$lab" accelerate
node scripts/radar-lab/integrated.mjs "$lab" resume
node scripts/radar-lab/integrated.test.mjs
node scripts/radar-lab/discovery.test.mjs
node scripts/radar-lab/simulation.test.mjs
node scripts/radar-lab/evaluate.mjs > "$lab/qualification.json"
node scripts/radar-lab/browser.mjs "$lab/galerie.html" "$lab" "$lab/reconstruction/mobile.json"
```

Le rejeu reconstruit les quatre dossiers à partir de métadonnées et fragments réduits. Les horloges de découverte, file, traitement et mise à disposition du modèle mobile sont imposées pour la recette. Aucun de ces horaires ne mesure une performance terrain. Les deux pages RSS réelles figées sont contrôlées séparément. Ne pas injecter le flux de décembre dans une décision d’octobre. Le statut synthétique actif ne valide aucun code de panne réel. Les deux documents du 4 novembre sont reconstitués d’après les communiqués du groupe mentionnant 13 h et 17 h 30 à Brest. L’heure de leur publication web est inconnue. Les sites officiels et leurs conditions devront être vérifiés avant tout accès récurrent.

Le script navigateur compare le modèle lu sur disque à une seconde exécution, puis ouvre ce fichier en mémoire par le sélecteur de fichiers. Pour une inspection interactive, utiliser npm run dev -- --host 127.0.0.1 puis /shinny-potato/radar-editorial?simulation=locale et choisir le fichier mobile.json. Démo restaure les exemples fictifs. L’export ne contient pas les corps des pages. Conserver les checkpoints hors de tout répertoire servi. Les décisions utilisateur de prévisualisation restent locales. Aucun connecteur de collecte réseau récurrent n’est armé.

Le programme accelerate ne traite qu’un statut synthétique par jour civil de Paris, avec deux pannes injectées. Il n’évalue ni la couverture réelle, ni le rappel. Arrêt immédiat par Ctrl-C. Si nécessaire après vérification qu’aucun processus n’écrit, retirer le répertoire vide writing de l’essai interrompu. Pour le jeu accéléré, stop conserve la sauvegarde, resume la reprend. Un état terminé ne redémarre jamais. Pour le rejeu, réexécuter replay sur le même dossier reprend le dernier passage enregistré. En cas d'incident, seule la dernière sauvegarde renommée atomiquement fait foi.

## Limites de mesure

La série archive.json contient des fragments factuels minimaux et les références de 23 décisions BCE, 6 documents bancaires et 3 avis de la Banque de France. Les empreintes identifient les pages HTML consultées, non reproduites. La sélection des fragments et les règles de lecture ont été élaborées avec connaissance des textes. C’est une mesure de qualification assistée, indépendante de la sortie du Radar mais non aveugle. Elle ne contient pas dix familles indépendantes. Les cas sont désormais connus. Réserver de nouvelles publications pour la validation prospective. Le classifieur ne reçoit pas les verdicts ni le chemin d’article pour interpréter le contenu. Aucun de ces documents fournis n’entre dans les mesures de découverte ou de vitesse.

Avant tout essai, figer le registre et les créneaux par source. Un contrôle attendu vaut succès si une réponse valide du bon périmètre a été lue dans son créneau, sans ambiguïté de format, avec preuve de fraîcheur et état de file connu. Une absence de changement avec réponse vérifiée compte comme succès. Une panne, un créneau omis, une donnée périmée ou une source non vérifiée reste au dénominateur. Disponibilité par source = succès / créneaux attendus. Une journée Europe/Paris est couverte si chaque créneau de toutes les sources critiques attendues est valide et les files sensibles sont traitées dans leur délai, avec export mobile lisible. Programmer les attentes en UTC à partir de la date locale, y compris les changements d’heure. Le calcul actuel sur passages fournis ne peut pas mesurer les créneaux entièrement omis sans calendrier externe. Les seuils de 40 jours sur 42, 98 % et 10 événements majeurs témoins ne concernent que l’essai futur.

Aucune collecte à démarrer ici. Pour un éventuel essai autorisé séparément, vérifier droits et quotas, isoler les lectures dans un environnement sans identifiant de livraison et figer les témoins indépendamment avant rapprochement hebdomadaire. Envisager 60 minutes entre deux contrôles et 30 minutes pour les statuts si permis. En continu, 1 008 à 2 016 passages sur 42 jours, soit 1 008 à 4 032 minutes à une ou deux minutes par passage sans reprise. Aucune garantie de cadence ou de gratuité sur GitHub Actions. Arrêt immédiat à la première tentative de livraison. Aucun redémarrage automatique au terme de la période.

### Instantané privé et créneaux totalement manquants

Pour tester un autre ensemble figé hors ligne, utiliser la commande suivante avec un fichier local de confiance. La première commande génère un exemple sans accès réseau, la seconde le traite.

```sh
node --input-type=module -e "import {cases} from './scripts/radar-lab/scenario.mjs'; console.log(JSON.stringify({schema:'offline/1',passes:cases,plan:cases.map(p=>({source:p.roster[0],now:p.now,until:new Date(Date.parse(p.now)+900000).toISOString()}))}))" > "$lab/entree.json"
node scripts/radar-lab/integrated.mjs "$lab" snapshot "$lab/entree.json"
```

Le modèle se trouve dans instantane/mobile.json. Les exemples de scenario.mjs précisent les champs de passes. Seuls les formats couverts par documents.mjs sont acceptés. Chaque créneau du plan contient source, now (identifiant du créneau UTC), until (borne exclusive) et éventuellement critical à false. Le premier ouvre la période. Dans un essai prospectif, le plan doit être fixé séparément et avant les résultats. Ne jamais le déduire des passages reçus comme dans l’exemple pédagogique. L’empreinte du fichier interdit une reprise avec des entrées différentes. Les passages absents, invalides ou tardifs figurent dans planned, y compris sans aucune trace du collecteur. Le registre weeks décrit les passages observés uniquement. Un test retire délibérément un passage et maintient sept contrôles attendus. La disponibilité suppose que le fichier est lisible. Vérifier séparément l’ouverture par le navigateur et la pertinence des preuves.

Les six fichiers robots.txt consultés ne constituent pas une autorisation de collecte régulière. La BCE indique Crawl-delay 5. Conserver au moins cinq secondes entre requêtes, vérifier les règles spécifiques et obtenir les fréquences permises avant tout pilote. Les lectures exploratoires antérieures à ce contrôle n’étaient pas cadencées à cinq secondes. Ne pas les reproduire automatiquement.

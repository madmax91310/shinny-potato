# Radar local · essai de 72 heures en attente

**Ne pas démarrer.** Brouillon #1535. La couverture bancaire critique reste insuffisante. Le seul périmètre que la commande future sait joindre est le flux Particuliers de la DILA et les articles de ce même hôte. Aucun transport de notification. Aucun démarrage par Vite, Pages, cron ou CI. Le répertoire de simulation 42 jours est distinct.

## Protocole gelé le 13 décembre 2026

Le fichier scripts/radar-lab/scope72.json fixe les règles avant observation. La commande check donne l’empreinte SHA-256 combinée des règles, de la commande et des modules de décision. Enregistrer aussi le SHA Git et l’empreinte de review72.mjs. Ne jamais ajuster la grille sur un jeu de validation puis le recompter.

Sources critiques pour juger le projet complet : incident FR et annonces Revolut, courtage et PEA Bourse Direct, épargne Service Public. Seul le dernier canal peut faire l’objet d’un test technique restreint. Le RSS Bourse Direct est réservé aux données artificielles ou aux tests antérieurs, sa récupération automatique est interdite par ses mentions légales. Les autres adaptateurs ne disposent d’aucune route réseau. Définir de nouvelles sources autorisées et réexaminer la grille avant toute extension.

Un incident confirmé en France doit donner une carte en 30 min, une annonce bancaire en 60 min, un changement de placement ou de tarification en 120 min, une idée en 720 min. Les cibles partent du premier instant public prouvé. Un jour sans heure est exclu du calcul temporel. Un document du stock ne compte jamais comme découverte prospective. Une preuve nouvelle doit établir le changement et sa chronologie. La proposition automatique reste à relire. Le classement autonome par règles de texte est expérimental et ne démontre ni l’accès français d’un ETF ni l’effet d’un contrat.

## Recette sans réseau de collecte

Depuis la racine, Node 22 ou 24, dépendances du dépôt déjà installées. Utiliser un répertoire temporaire local hors du dépôt. Les fichiers de démonstration sont fictifs.

```sh
P=scripts/radar-lab
node "$P/run72.mjs" check
sha256sum "$P/review72.mjs"
OUT=$(mktemp -d)
node "$P/pilot72.test.mjs" "$OUT"
node "$P/browser72.mjs" "$OUT"
node "$P/integrated.test.mjs"
npm run test:radar
npm run build
```

Le test injecte de faux transports avant import, y compris dans les processus enfants. Les appels sans autorisation échouent sans créer de fichier. La validation de la PR en brouillon remplace les diagnostics connectés du workflow Radar par les tests sur fixtures et le rejeu figé. Les contrôles en ligne ne sont donc pas certifiés.

## Commandes futures sous autorisation séparée

Sur une seule machine Linux de confiance, horloge synchronisée, compte local dédié sans jetons ni proxy, dossier personnel hors dépôt et hors synchronisation. Confirmer préalablement la permission de lecture, les conditions, robots.txt, le TTL, le plafond de trafic et l’empreinte. Une autorisation pour DILA seule ne vaut pas pour les banques. L’accord humain est organisationnel, la chaîne APPROUVE n’est pas une signature. Aucune commande ci-dessous n’est installée.

```sh
P=scripts/radar-lab
D="$HOME/.epargnant-72-v1"
node "$P/run72.mjs" check
# Seulement après accord, remplacer le texte par l’empreinte examinée.
A=APPROUVE-EMPREINTE_VALIDEE
mkdir -m 700 "$D"
env -i HOME="$HOME" PATH="$PATH" node "$P/run72.mjs" start "$D" "$A"
```

Start traite le premier créneau. Refaire uniquement tick à H+1…H+71, à minutes constantes en UTC sur la même machine. Une éventuelle minuterie locale devra être autorisée séparément, bornée à 71 appels et supprimée à H+72. Aucun processus d’attente de trois jours. Reprendre les variables dans chaque shell.

```sh
env -i HOME="$HOME" PATH="$PATH" node "$P/run72.mjs" tick "$D" "$A"
node "$P/run72.mjs" status "$D"
node "$P/run72.mjs" stop "$D"
env -i HOME="$HOME" PATH="$PATH" node "$P/run72.mjs" resume "$D" "$A"
node "$P/run72.mjs" mobile "$D"
node "$P/run72.mjs" summary "$D"
```

Stop pose un témoin même sous verrou. Le processus vérifie la fenêtre avant lecture et surveille l’arrêt toutes les 100 ms. Aucun rattrapage. Une réservation survit à un crash même sans résultat. La reprise ne rejoue pas le créneau. Après arrêt brutal, vérifier l’absence de processus et conserver une copie privée avant de déplacer le verrou lock et le fichier temporaire tmp éventuels hors du dossier. Ne jamais effacer ledger, state ou STOP pour redémarrer. En cas de divergence ou de perte de l’état, abandonner. Une échéance passée bloque toute lecture. Le budget inclut les échecs. Au plafond, interrompre et examiner le rapport. Conserver le répertoire comme témoin contre un second start.

Importer mobile.json localement dans le sélecteur Passage de la page de développement /shinny-potato/radar-editorial?simulation=locale. Sur téléphone, utiliser uniquement un transfert local privé et un environnement de développement de confiance. Aucun partage Pages. Regénérer avec mobile avant lecture si aucun passage récent. Le fichier est un instantané, il ne vieillit pas automatiquement. Les clics humains ne sont pas mesurés.

## Observation indépendante

Un observateur relève à part la liste officielle, les preuves directes et leurs dates sans consulter le Radar. Sceller le relevé par SHA-256 avant comparaison. Après clôture, rapprocher une occurrence par acteur, produit, action et période, sans compter une correction comme un nouveau sujet. Étapes juridiques distinctes. Examiner les absents et les cartes orphelines. Ajouter une ligne par observation distincte et par carte, y compris sans correspondance. Noter la première disponibilité privée, puis séparément l’ouverture réelle si constatée. Ne jamais copier le corrigé dans le dossier du moteur.

Exemple inventé de revue JSON hors du dossier moteur :

```json
{"reference":[{"id":"a","expected":true,"major":true,"published":"2026-01-02T10:00:00Z","deadline":"2026-01-02T11:00:00Z"}],"review":[{"id":"a","discovered":true,"card":"2026-01-02T10:40:00Z","relevant":true,"correction":false}]}
```

Exécuter séparément `node scripts/radar-lab/review72.mjs /chemin/prive/revue.json`. Ne pas renseigner card sans proposition, ni relevant sans jugement. La précision porte sur les propositions distinctes jugées. Le rappel porte sur les attendus y compris manqués. Le rappel utile exclut seulement les références sans instant ou échéance vérifiable. Archiver les références externes avec les raisons des désaccords. Les mesures de la simulation sont disjointes.

## Décision arrêtée avant lancement

Lire summary à H+6, 24, 48, 72 ou après coup. Le plan est calculé depuis le début enregistré, même si le dernier tick manque. Les réservations interrompues ne sont pas des succès. Comparer les compteurs cumulés aux passages terminés. Les percentiles sont en millisecondes et portent uniquement sur les délais observables.

* Arrêt immédiat dès une fuite, livraison, requête interdite, perte de contrôle des coûts ou de l’horloge. Une anomalie suffit.
* Corriger si moins de 70 passages sur 72, moins de 68 contrôles utilisables sur 72 pour DILA, plus de deux créneaux inutilisables consécutifs après inventaire ou file non vidée à la fin. Deux pertes isolées tolérées, jusqu’à quatre créneaux pour lire le stock de dix fiches à deux par passage. Une interruption de trois heures dépasse déjà la cible placement.
* Poursuite **technique seulement** si les seuils précédents sont tenus et les journaux reproductibles. Ne pas élargir sans accès autorisés.
* Qualité indéterminée si aucun majeur indépendant, références lacunaires, horaires absents ou cartes non relues. Tout majeur manqué, tardif ou faux nécessite une analyse avant extension. Même un cas réussi ne suffit pas à estimer une performance durable.

Les 40 jours sur 42, les 98 % et les dix majeurs indépendants appartiennent au protocole long. Aucune transition automatique.

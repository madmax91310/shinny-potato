# Accueil, Budget et centre de suivi

La comparaison GitHub entre 5d87758 et 0d83077 compte neuf commits, dont la fusion des visuels nº 1583. Le planning nº 1581 et sa recette nº 1584 sont intégrés. Le retrait nº 1585 reste indépendant. Les scénarios suivent TOOLS, donc un outil retiré du registre disparaît aussi du relevé. Les 30 budgets du fichier scripts/route-budgets.json sont inchangés. Le parcours de décembre et ses 32 URL exactes ne sont pas fournis dans le dépôt. On reconstruit 29 outils, le lien historique Tweet Midi, les vues catalogue et recherche, et la vraie racine du planning.

## Reproduction

Avec Node 24.22.3, npm ci, Playwright 1.63.0 et ses moteurs Chromium et WebKit installés, exécuter sur chaque build, dans un répertoire de résultats neuf hors dist, avec les mêmes entrées générées.

```sh
npm run build
node scripts/measure-navigation.mjs /tmp/phase.jsonl
node scripts/summarize-navigation.mjs /tmp/phase.jsonl > /tmp/phase.csv
PERSISTENT=1 LIMIT=2 node scripts/measure-navigation.mjs /tmp/phase-wk.jsonl
node scripts/summarize-navigation.mjs /tmp/phase-wk.jsonl > /tmp/phase-wk.csv
node scripts/test-navigation-resources.mjs
```

Pour la référence, utiliser les scripts de mesure et le serveur de cette branche sur le dist du master sans appliquer les changements applicatifs. Le dernier test concerne le build corrigé. Les JSONL sont en ajout. Compter cinq observations par ligne agrégée. Quatre processus de mesure navigateur en parallèle sur quatre CPU partagés, sans ralentissement, HTTP local gzip avec ETag et max-age=600, 1440 × 900 et 390 × 844 CSS, horloge applicative du 15 décembre à midi UTC. Aucun profil personnel. Les fetch externes sont remplacés par des 503, donc le radar et les contrôles GitHub indépendants sont hors volumes. La recette fonctionnelle utilise aussi un moniteur fictif valide puis périmé.

Chaque série commence en contexte neuf, puis recharge normalement. Après rechargement du planning, navigation SPA par historique vers Budget, retour, puis trois ouvertures du suivi entrecoupées de retours. Le test CI passe aussi par les vrais liens. WebKit sans stockage persistant peut retransférer même les fichiers ordinaires. La série complémentaire conserve le cache disque pendant une série, avec un profil temporaire distinct par série.

Les tableaux resources donnent chemin, type d’initiateur, départ en ms, octets décodés, encodés et transferSize. Les tableaux requests donnent chemin, statut HTTP et corps réellement envoyé par le serveur, sans en-têtes, document inclus. Les tailles brutes et les lectures du cache (taille encodée si transferSize nul) proviennent de Resource Timing hors document. Vérifier les 304 dans requests, certains moteurs omettent les tailles. Les CSV donnent médianes et écarts interquartiles. readyMs est un indicateur de montage de la vue, pas une mesure d’INP. stableMs attend les polices, la fin du bilan provisoire et 180 ms depuis la dernière ressource terminée. Une requête longue ou un import tardif peut échapper à la fenêtre. La charge partagée rend les temps diagnostiques.

## Décisions et retour arrière

Home → workspace → lib → data entraînait un fichier de 2 808 937 octets. Les mêmes prédicats sont désormais partagés directement avec workspace. Le calendrier conserve la lecture validée des dates, sans nouveau stockage. Budget paie le coût du catalogue à sa première ouverture. Le contrôle de build suit les modules dans le graphe statique, même après renommage des fichiers produits.

À version constante, Chromium retransférait 421 590 octets gzip locaux pour quatre lectures no-store. Le détail financier demandait en plus la même ressource au premier montage. Les lectures simultanées partagent uniquement la promesse en cours. Chaque lecture suivante revalide auprès du serveur, y compris pour la projection générée absente du manifeste. L’ETag est celui des octets servis. Aucune durée métier ne change. Une erreur remonte aux composants, sans substitution par le dernier succès. Les contrôles distants du moniteur restent indépendants. Pages a répondu 304 aux quatre ETag sur la version publique préalable, avec max-age=600. Une propagation CDN différée reste possible.

Pour revenir en arrière par PR, inverser b73bbf9 pour les lectures ou 8b03d75 pour la séparation Budget, avec les seuls tests spécifiques correspondants du lot de recette. En cas de fusion par écrasement, appliquer le diff inverse des fichiers concernés depuis la branche. Rejouer build, contrôles et parcours, puis vérifier Pages. Aucun changement de format à migrer.

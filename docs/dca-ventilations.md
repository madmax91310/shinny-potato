# Lire et contrôler les ventilations DCA

Les pourcentages du sous-titre donnent le poids des actifs concernés dans le portefeuille. Les angles mesurent des parts de ce périmètre, données manquantes incluses. Une catégorie peut être présente dans un agrégat opaque d'un autre support. Les pays nommés ne mesurent alors que les contributions explicites.

## Du registre à l’image

Les collecteurs qualifient les parts par ISIN dans le registre commun. `portfolio-exposure-data.js` distingue fonds et indices. `build-dca-exposures.mjs` applique les règles de pays de risque, de poches et de réplication. `records.js` réunit les quatre projections par clé d’actif. Le moteur vérifie l’ISIN, la date (93 jours), l’écart maximal (45 jours) et les doublons après traduction. Seule la synthèse indicative regroupe des méthodes différentes. Les comparaisons strictes restent séparées.

Dans le détail JSON, les observations donnent le total de source en pourcentage, le facteur appliqué et les déficits et excédents en points de portefeuille. Les contributions conservent le poids source et le poids ajusté. Le plafond historique de 100,5 % reste un contrôle de recevabilité. Au-dessus de 100 % et dans cette limite, la projection ajuste uniquement le support excédentaire, au prorata. Ce seuil ne prouve pas l’origine d’un écart. Aucune compensation avec les déficits. Le seuil numérique de 10⁻⁹ point représente un millième de la dernière décimale d’une ventilation à six décimales. Le seuil graphique de 1 % correspond à la précision des légendes entières.

La clé `components` sépare les petites lignes nommées, les agrégats fournisseur, les poids sans données et les classifications explicitement absentes. Une lacune inférieure à un point du graphique rejoint les autres expositions quand elles existent. Sinon le pourcentage accompagne la légende extérieure. Les composantes restent consultables dans « Tous les pays et secteurs ».

## Contrôles hors ligne

Avec les dépendances installées, exécuter dans une copie de travail isolée

```sh
node scripts/test-dca-breakdown.mjs
node scripts/build-dca-exposures.mjs
sha256sum src/pages/dca-profiles/exposures*.json > /tmp/ventilations.sha256
node scripts/build-dca-exposures.mjs
sha256sum -c /tmp/ventilations.sha256
npm run test:dca
CHROMIUM_PATH=/usr/bin/chromium node scripts/test-simple-exposure.mjs
npm run build
```

Le test figé simule panne, répétition et reprise. Le générateur compare au dernier état des projections disponible dans la copie de travail. À identité et méthode constantes il conserve une table encore recevable si la nouvelle est invalide, plus ancienne ou perd plus d’un point de couverture. Une perte de détail supérieure à un point avec diminution du nombre de catégories déclenche aussi ce contrôle. Un point couvre deux tolérances historiques de 0,5. Les poches composites gardent leurs propres contrôles de dépendances. Aucun emprunt entre ISIN. L’état conservé porte la date initiale et le motif. La déduplication des alertes repose sur la présence de cette projection au passage suivant. Les collecteurs qui rejettent une observation en amont gardent leurs propres journaux et contrôles de publication.

## Exécution

Le dépôt public utilise les runners Linux standard de GitHub. Les tâches existantes de collecte ETF, d’extension et de qualification sont planifiées à 07 h 10, 07 h 45 et 07 h 50 UTC. Le contrôle est intégré à la reconstruction et à la suite DCA existante, sans déclencheur, tâche, cache distant, artefact ni appel réseau supplémentaire. Les rétentions existantes restent inchangées (35 jours pour les observations). Le temps CPU supplémentaire dépend du runner. Les [runners standard des dépôts publics sont gratuits](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Réévaluer le coût avant tout passage en privé ou à un runner facturé. Le contrôle local fonctionne sans Actions.

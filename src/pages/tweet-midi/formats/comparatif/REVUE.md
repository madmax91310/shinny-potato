# Comparatif ETF • direction B

La route /comparatif-etf propose les thèmes et le choix libre. Les paramètres subject, a et b portent un identifiant de thème ou deux ISIN. Le montage est indépendant de l’ancienne épreuve de développement. Les favoris et la devise passent par les préférences communes. Le passage par Tweet Midi ouvre le même atelier avant toute action publique.

## Contrat

- catalogue.js lit les fichages de parts, preuves, cotations et données émetteur du dépôt. Le libellé de la sélection géographique est corrigé localement. Le doublon Nasdaq équipondéré garde son lien. Une sélection à un seul instrument reste visible et bloquée. Passer en duel libre conserve la première part sans en inventer une autre.
- comparison contrôle identité, doublons et exigences PEA avant de qualifier les calendriers. La devise automatique conserve USD si tous les historiques sont en USD et privilégie EUR sinon. Une série non qualifiée, un trou, une méthode différente ou un change incomplet ne peuvent pas alimenter un classement. Aucune soustraction de frais aux valeurs liquidatives. Aucune série indicielle suppléante. Ne pas comparer les rendements des indices quand leurs variantes ne sont pas établies.
- Les conversions réutilisent calendar-fx.js. Le cours exprime le nombre d’unités par euro. Pour passer de S à T, le facteur annuel est multiplié par S début / S fin puis T fin / T début. Les dates suivent le dernier jour de référence BCE, avec calendrier TARGET. Les cumuls sont géométriques. La conversion ne crée pas de couverture.
- publication dérive des mêmes valeurs les lignes, la conclusion et les deux textes. draw mesure les libellés, attend la police puis refuse un débordement. La copie et le téléchargement dépendent de la même instance du modèle. Après une erreur, relancer Générer. Les anciens helpers papier subsistent pour leurs consommateurs historiques hors de ce parcours.
- La part FR0011871128 n’affiche plus de frais. La fiche de juin et le TER de décembre ne prouvent pas le même périmètre à date identique. Rétablir seulement après rapprochement des documents. Les annuelles manquantes ne doivent jamais être remplacées par une performance de l’indice.

## Recette

Après npm ci, exécuter npm run build puis démarrer le serveur de prévisualisation Vite sur le port 4173. Lancer les commandes suivantes à la racine.

```sh
node scripts/test-comparatif-mobile.mjs
node scripts/playwright-comparatif-mobile.mjs chromium
node scripts/playwright-comparatif-mobile.mjs chromium --all
node scripts/playwright-comparatif-mobile.mjs firefox
node scripts/playwright-comparatif-mobile.mjs webkit
```

SHARDS et SHARD répartissent les thèmes. OUT fixe le dossier de preuves. BASE est l’URL complète de la route. Utiliser un profil isolé. Pour le parcours complet, la commande teste la dernière année avec le réglage automatique, les autres années et les fenêtres glissantes d’années civiles, puis l’angle descriptif. Le choix de devise est inactif en l’absence de calendrier commun. La lecture automatisée du presse-papiers est faite sous Chromium. Chaque navigateur contrôle les octets du vrai téléchargement face au PNG aperçu.

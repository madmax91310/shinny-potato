# Recette des exports

Après `npm ci && npm run build`, lancer `node scripts/visual-audit/browser.mjs` (Chromium Playwright, ou CHROMIUM_PATH). La liste des contrôles navigateur des PR exécute ce test. Il utilise dist sans réseau externe. Les contrats financiers seuls se lancent avec `node scripts/visual-audit/finance.mjs`. Tester également `node scripts/test-tweet-bank-validity.mjs` et `node scripts/playwright-tweet-bank-storage.mjs`.

## Comparaison étendue

Sur Linux avec Python 3, Playwright, Pillow et /usr/bin/chromium, compiler les deux arbres avec les mêmes données puis lancer vite preview sur les ports 8804 (avant) et 8803 (après). Le fichier matrix.json associe le nom historique du scénario au modèle puis aux arguments du parcours. Les suffixes git et prod identifient les scénarios historiques, le serveur effectif est BASE. Les données du portefeuille et du flux de test sont fictives. Les scripts exécutent les actions JS locales du fichier versionné. Utiliser des dossiers vides, distincts et hors dépôt. Les parcours existants sont ignorés à la reprise. Ne diffuser ni captures d'interface ni traces brutes.

```sh
S="$PWD/scripts/visual-audit"
for pair in avant-8804 apres-8803; do
  (mkdir "/tmp/$pair" && cd "/tmp/$pair" || exit 1
   export BASE="http://localhost:${pair#*-}/shinny-potato/"
   python3 "$S/run.py"
   python3 "$S/run.py" special)
done
python3 "$S/compare.py" /tmp/avant-8804 /tmp/apres-8803 > /tmp/ecarts.csv
```

Le comparateur exige les 276 exports et quatre compléments à 360 px, les dimensions initiales, les 11 modèles modifiés et zéro pixel modifié sur les 63 témoins. Examiner les rectangles de différence et chaque variante avant validation. Horloge et tirage locaux dans check.py. Conserver le même navigateur et les mêmes polices pour les deux séries. Une actualisation de données requiert une nouvelle paire isolée. Les 28 taux du registre frais.csv sont ceux des images historiques. Une concordance ponctuelle ne prouve aucune date d’effet.

## Contrôles complémentaires

- Dans chaque répertoire de résultats, relancer `python3 "$S/run.py"` pour les téléchargements interrompus avant le décompte final. Une absence bloque le comparateur.
- Utiliser `python3 "$S/duotest.py"` avec le même BASE pour exercer la paire iShares Physical Gold ETC et Colgate-Palmolive aux trois largeurs. Ce parcours choisit les deux actifs dans les sélecteurs.
- Sur le serveur Vite de développement de la branche, `DEV_URL=http://127.0.0.1:8805/shinny-potato/ python3 "$S/dates.py"` teste six rendus fictifs et six refus. Le lancer dans un répertoire vide.
- Pour la recette après déploiement, vérifier build-info.json puis exécuter `BASE=https://madmax91310.github.io/shinny-potato/ python3 "$S/recette.py"` dans un autre dossier vide. Compter 33 comptes rendus JSON. Si le récapitulatif ETFIQ change de format ou de dates, vérifier la source avant de reprendre les trois valeurs. Le presse-papiers est intercepté dans une session vierge. Aucune publication.
- Le lexique appelle aussi le tirage pendant certaines mises à jour de la page. Pour le comparer, la valeur du tirage est constante sur ce parcours seulement. Sur les exports à plusieurs images, associer la page au canvas de même rang. Ne jamais substituer un aperçu différent pour expliquer un écart de pixels.

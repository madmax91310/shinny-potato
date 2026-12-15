# Tweet Midi et Budget • recette du 15 décembre 2026

Référence de production locale 0d83077, neuf commits après 5d87758 (dont performanceImage.js). Accueil #1581 et visuels #1583 intégrés, #1585 et #1402 hors périmètre. Aucun changement de données, de texte ni de seuil. Le script measure-audit-performance.mjs mesure trois téléchargements sur il-y-a-x-ans. Le scénario exact des 511 Mo manque.

## Chromium • mémoire en millions d’octets

Médianes de trois navigateurs vierges indépendants par largeur, hauteur 950, sans limitation CPU. Navigation SPA de fiche-lexique à tweet-midi, tirage fixé à 0,81 (comparaison Performance depuis), Générer, Aperçu sur mobile, Image décodée, téléchargement PNG terminé, fermeture par retour SPA à fiche-lexique. Même document pour vingt cycles. Les pics sont les maxima échantillonnés par intervalle après génération, aperçu, export et retour. Stabilisation courte de deux frames. Ni RSS ni mémoire GPU. Diagnostic distinct avec collecte CDP forcée et instantanés de compteurs et objets par prototype, sans enregistrer le contenu du tas.

| Largeur et série | 0 | 1 | 5 | 10 | 20 |
|---|---:|---:|---:|---:|---:|
| 390 stable avant | 6,3 | 554,9 | 573,0 | 626,0 | 363,9 |
| 390 stable après | 6,7 | 70,7 | 44,3 | 87,9 | 67,1 |
| 390 pic avant | 6,9 | 554,9 | 602,6 | 655,6 | 710,0 |
| 390 pic après | 6,7 | 70,7 | 92,5 | 87,9 | 87,5 |
| 1440 stable avant | 6,7 | 551,2 | 569,5 | 622,4 | 400,6 |
| 1440 stable après | 6,7 | 80,7 | 46,2 | 75,3 | 74,4 |
| 1440 pic avant | 6,7 | 551,2 | 599,0 | 651,9 | 724,2 |
| 1440 pic après | 6,7 | 80,7 | 93,3 | 86,9 | 87,1 |
| 390 et 1440 après GC, candidat | 5,4 | 41,8 | 42,2 | 42,3 | 42,4 |

Le premier tirage conservait tous les objets et identifiants paire × année admissible (311 Mo après GC mobile dès le premier retour). Le tirage indexe désormais les calendriers communs, conserve l’ordre et la fenêtre d’exclusion et construit uniquement le résultat. Les inventaires exhaustifs explicites restent coûteux. Aucune fuite croissante démontrée. Après GC du candidat, 409 écouteurs et 34 Map après chargement, aucun arbre détaché, canvas, image ou Blob JS aux points contrôlés. Les URL restent actives pendant les 60 secondes de transfert prévues puis reviennent à zéro. Le dernier relevé « released » (21 dans les premières traces) correspond à cette libération, sans cycle supplémentaire.

## Budget • captures par moteur

Profil fictif en euros avec décimales, accents, espaces insécables et versement prévu. Dix téléchargements par largeur et moteur, vérification des octets contre l’aperçu décodé, des dimensions 1080 × 1350, des textes, montants, limites et collisions. PNG identiques octet pour octet avant/après dans chaque moteur, également pour la première page du profil dense de 24 dépenses. Les moteurs ont des rasterisations différentes. Couverture limitée à ces profils. Cache froid, interception et latence simulée de 450 ms par police à 390 px, puis exports successifs. Un onzième clic en moins d’une seconde sous Chromium peut ne déclencher aucun téléchargement. Le clic immédiat est inclus dans les dix exports. Il est demandé dès l’ouverture et attend que le bouton soit actif. Relance vérifiée après injection d’un HTTP 503. Pas de reproduction spontanée de l’erreur intermittente, cause inconnue.

| Octets des corps de polices | Avant | Après | Gain |
|---|---:|---:|---:|
| Cas courant Chromium et WebKit bureau | 1 003 928 | 366 296 | 63,5 % |
| Cas courant WebKit 390 sans cache | 1 492 512 | 366 296 | 75,5 % |
| Dense sans doublon | 1 003 928 | 535 872 | 46,6 % |

L’écran affiche l’aperçu du PNG. La typographie de l’interface reste inchangée. Inter Latin variable (143 728 octets, titres, totaux et marque) reste inchangée. Roboto variable (488 584 → 222 568, corps, libellés, montants, largeurs 86 et 98) partage ses octets même sans cache. Roboto Condensed (371 616 → 169 576) est attendue uniquement si la mise en page essaie la variante étroite. Graisses déclarées 100–900, dont 465/710 pour les lignes, 770 pour le titre. OFL 1.1 fournie dans asset-art/budget-fonts et investor-type. Conversion intégrale des TTF sources sans sous-ensemble ni instance statique, tables Unicode identiques (927 et 922 points de code). Reproduction avec fontTools 4.61.1 et Brotli 1.2.1.

```python
from pathlib import Path
from fontTools.ttLib import TTFont
for path in Path('src/pages/budget-profiles/visual/fonts').glob('*.ttf'):
    font = TTFont(path)
    font.flavor = 'woff2'
    font.save(path.with_suffix('.woff2'))
    assert font.getBestCmap() == TTFont(path.with_suffix('.woff2')).getBestCmap()
```

## Rejouer

Après npm ci, installation Playwright Chromium et WebKit, npm run build et npx vite preview --port 4173. BASE permet de viser une autre prévisualisation avec suffixe /shinny-potato/. Rejouer les mêmes scripts contre les deux builds avec des préfixes distincts hors dist.

```sh
node scripts/test-midi-sampling.mjs
node scripts/test-midi-release.mjs
for width in 390 1440; do
  for i in 1 2 3; do node scripts/measure-midi.mjs /tmp/apres "$width" "$i" normal; done
  node scripts/measure-midi.mjs /tmp/apres "$width" 1 gc
done
node scripts/measure-budget-png.mjs /tmp/apres
DENSE=1 node scripts/measure-budget-png.mjs /tmp/dense
RETRY=1 node scripts/measure-budget-png.mjs /tmp/relance
```

Retour ciblé par PR depuis master en rétablissant depuis le parent de la fusion uniquement engine.js et en retirant comparisonPool.js pour Midi, ou en rétablissant draw.js, layout.js et fonts.js et retirant les deux WOFF2 et la copie OFL Budget pour le lot E. Conserver les changements ultérieurs éventuels, rejouer les contrôles et les deux parcours avant fusion.
